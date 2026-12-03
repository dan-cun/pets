import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { serve } from '@hono/node-server';
process.env.SQLITE_PATH = ':memory:';
const { createApp } = await import('../src/app.js');
const { appConfig } = await import('../src/core/config.js');
const { PetReadinessResponseSchema, readinessQuestions, PetInputSchema, API_ROUTES } = await import('@baybridge/shared');
const server = serve({ fetch: createApp().fetch, hostname: '127.0.0.1', port: 0 });
if (!server.listening) await new Promise<void>((done) => server.once('listening', done));
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const input = PetInputSchema.parse({ route: 'hk-mainland', species: 'cat', travelDate: today, petCount: 1, partySize: 1,
  chip: { id: '156100000000001', standard: 'iso11784_11785', implantedOn: '2025-01-01', readOk: true },
  rabies: { firstShotOn: '2025-02-01', latestShotOn: '2026-10-01' }, ageDays: 700, pregnantWeeks: 0 });
const checks: Array<{ name: string; passed: boolean; detail?: unknown }> = [];
const calls: Array<{ source: string; model?: string; status?: number; failure?: string }> = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = new URL(typeof url === 'string' ? url : url instanceof URL ? url.href : url.url);
  if (u.hostname === '127.0.0.1') return realFetch(url, init);
  const entry: (typeof calls)[number] = { source: u.origin + u.pathname };
  if (typeof init?.body === 'string') { try { entry.model = JSON.parse(init.body).model; } catch {} }
  calls.push(entry);
  try { const r = await realFetch(url, init); entry.status = r.status; return r; }
  catch (err) { entry.failure = err instanceof Error ? err.name : 'unknown'; throw err; }
};
async function check(name: string, work: () => Promise<unknown>) {
  try { checks.push({ name, passed: true, detail: await work() }); }
  catch (err) { checks.push({ name, passed: false, detail: err instanceof Error ? err.message : 'unknown' }); }
}
async function post(body: unknown) {
  const r = await fetch(base + API_ROUTES.PET_READINESS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(r.status, 200); return PetReadinessResponseSchema.parse(await r.json());
}
try {
  await check('空问卷不出分', async () => { const r = await post({ input, answers: {} }); assert.equal(r.readinessScore, null); assert.equal(r.completionPercent, 0); assert.equal(r.assessmentStatus, 'not_assessed'); return r.summary; });
  await check('全部未完成：填写100%，准备0%', async () => { const r = await post({ input, answers: Object.fromEntries(readinessQuestions(input).map((q) => [q.id, 'no'])) }); assert.equal(r.completionPercent, 100); assert.equal(r.readinessScore, 0); return r.summary; });
  await check('全部不清楚：填写100%，仍不出分', async () => { const r = await post({ input, answers: Object.fromEntries(readinessQuestions(input).map((q) => [q.id, 'unknown'])) }); assert.equal(r.completionPercent, 100); assert.equal(r.readinessScore, null); return r.summary; });
  const answers = Object.fromEntries(readinessQuestions(input).map((q) => [q.id, 'yes']));
  await check('内地入境问卷不包含抗体、准照、返程重复证书', async () => { const r = await post({ input, answers, documentDates: { healthCert: today, vaccines: '2026-10-01' } }); assert.ok(!r.items.some((i) => ['titer', 'permit', 'exitCert'].includes(i.id))); assert.equal(r.readinessScore, 100); return r.items.map((i) => i.id); });
  await check('芯片不可读不能标已准备且存在阻断', async () => { const r = await post({ input: { ...input, chip: { ...input.chip, readOk: false } }, answers, documentDates: { healthCert: today } }); assert.equal(r.passageStatus, 'blocked'); assert.equal(r.items.find((i) => i.id === 'chip')?.status, 'missing'); return r.blockers; });
  await check('证书按出发日过期，不按今天算已准备', async () => { const r = await post({ input: { ...input, travelDate: '2027-06-01' }, answers, documentDates: { healthCert: today } }); assert.equal(r.items.find((i) => i.id === 'healthCert')?.status, 'missing'); return r.readinessScore; });
  await check('改口径或补充默认值不能覆盖未确认信息', async () => { const r = await post({ input, answers: { trip: 'unknown', chip: 'yes' } }); assert.equal(r.readinessScore, null); return r.assessmentStatus; });
  await check('澳门仅陆路计口岸预约', async () => { const mo = { ...input, route: 'mainland-macau', transport: 'air_cargo' }; const r = await post({ input: mo, answers: {} }); assert.ok(!r.items.some((i) => i.id === 'booking')); return r.items.map((i) => i.id); });
  await check('出境单程不套用回内地人数限制', async () => { const r = await post({ input: { ...input, route: 'mainland-macau', petCount: 2, partySize: 1 }, answers: { trip: 'yes' } }); assert.ok(!r.blockers.some((b) => b.code === 'PARTY_TOO_SMALL')); return r.passageStatus; });
  await check('负抗体值拒绝', async () => { const r = await fetch(base + API_ROUTES.PET_READINESS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ input: { ...input, titer: { valueIuMl: -1 } }, answers: {} }) }); assert.equal(r.status, 400); return r.status; });
  await check('猫不继承旧犬品种禁运', async () => { const r = await post({ input: { ...input, route: 'mainland-hk', breed: '比特犬' }, answers: { trip: 'yes', health: 'yes' } }); assert.ok(!r.blockers.some((b) => b.code === 'BANNED_BREED')); assert.equal(r.items.find((i) => i.id === 'health')?.status, 'ready'); return r.blockers.map((b) => b.code); });
  await check('多宠单份材料不出总分', async () => { const r = await post({ input: { ...input, petCount: 2, partySize: 2 }, answers, documentDates: { healthCert: today, vaccines: '2026-10-01' } }); assert.equal(r.readinessScore, null); assert.equal(r.passageStatus, 'needs_review'); assert.ok(r.nextSteps.some((s) => s.includes('逐只核对'))); return r.assessmentStatus; });
  await check('非法日历日期拒绝', async () => { const r = await fetch(base + API_ROUTES.PET_READINESS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ input: { ...input, travelDate: '2026-02-31' }, answers: {} }) }); assert.equal(r.status, 400); return r.status; });
  await check('实际官方来源可达（非政策内容重新核准）', async () => { const r = await fetch('https://www.gov.mo/zh-hans/services/ps-1092/ps-1092a/', { signal: AbortSignal.timeout(15000) }); assert.ok(r.ok); await r.body?.cancel(); return r.status; });
  await check('辅助攻略真实模型零主张不满分', async () => {
    assert.ok(appConfig.flags.hasFastLlm, '模型未配置，联网模型验收阻塞');
    const r = await fetch(base + API_ROUTES.GUIDE_CHECK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ route: 'mainland-hk', species: 'cat', text: '我的猫喜欢晒太阳和睡觉。' }), signal: AbortSignal.timeout(45000) });
    const body = await r.json(); assert.equal(r.status, 200); assert.equal(body.meta.degraded, false); assert.equal(body.meta.modelCalls, 1); assert.equal(body.summary.total, 0); assert.equal(body.summary.score, null); return { summary: body.summary, meta: body.meta };
  });
} finally {
  globalThis.fetch = realFetch;
  await new Promise<void>((done) => server.close(() => done()));
  const out = resolve(import.meta.dirname, '../../验收记录/准备度-20261203'); mkdirSync(out, { recursive: true });
  const report = { at: new Date().toISOString(), source: '实际HTTP服务 + 原始fetch联网；示例输入为人工构造，非真实用户资料；临时内存库', model: appConfig.FAST_LLM_MODEL, checks, calls, modelCalls: calls.filter((c) => c.model).length };
  writeFileSync(resolve(out, '接口与联网记录.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report));
  if (checks.some((c) => !c.passed)) process.exitCode = 1;
}
