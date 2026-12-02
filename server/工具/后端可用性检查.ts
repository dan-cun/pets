import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { serve } from '@hono/node-server';

// 使用真实项目配置和真实外部请求，只把数据库放在内存中。
process.env.SQLITE_PATH = ':memory:';
const root = resolve(import.meta.dirname, '../..');
const out = resolve(root, '../.research/后端可用性');
mkdirSync(out, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const calls: Record<string, unknown>[] = [];
const checks: Record<string, unknown>[] = [];
const context = new AsyncLocalStorage<string>();
const originalFetch = globalThis.fetch;
let seq = 0;
let activeStage = 'startup';
const { appConfig } = await import('../src/core/config.js');
const sensitive = [appConfig.FAST_LLM_API_KEY, appConfig.DEEP_LLM_API_KEY, appConfig.ZHIHU_ACCESS_SECRET, appConfig.ZHIHU_OAUTH_APP_KEY].filter(Boolean);
function safe(value: unknown): string {
  let s = String(value ?? '');
  for (const secret of sensitive) s = s.split(secret).join('[REDACTED]');
  return s.replace(/Bearer\s+[^\s"']+/gi, 'Bearer [REDACTED]').slice(0, 500);
}
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  if (['localhost', '127.0.0.1'].includes(url.hostname)) return originalFetch(input, init);
  const row: Record<string, unknown> = { id: ++seq, stage: activeStage, source: `${url.origin}${url.pathname}`, method: init?.method ?? 'GET' };
  if (typeof init?.body === 'string') {
    try { row.model = JSON.parse(init.body).model; } catch {}
  }
  calls.push(row);
  const start = Date.now();
  try {
    const response = await originalFetch(input, init);
    row.status = response.status;
    row.msToHeaders = Date.now() - start;
    if (!response.ok) {
      const body = await response.clone().text();
      try {
        const parsed = JSON.parse(body);
        row.reason = safe(parsed.error?.message ?? parsed.message ?? parsed.Message ?? `HTTP ${response.status}`);
      } catch { row.reason = `HTTP ${response.status}`; }
    } else if (url.pathname.includes('search')) {
      const body = await response.clone().json() as any;
      row.businessCode = body.Code;
      row.items = body.Data?.Items?.length ?? 0;
      row.reason = body.Code ? safe(body.Message) : undefined;
      row.sampleUrls = body.Data?.Items?.slice(0, 2).map((x: any) => x.Url);
    } else if (url.pathname.includes('chat/completions') && typeof init?.body === 'string' && !JSON.parse(init.body).stream) {
      const body = await response.clone().json() as any;
      row.finishReason = body.choices?.[0]?.finish_reason;
      const content = body.choices?.[0]?.message?.content ?? '';
      row.contentLength = content.length;
      try { row.structuredFields = Object.keys(JSON.parse(content)); } catch { row.invalidJson = true; }
    }
    return response;
  } catch (err) {
    row.msToHeaders = Date.now() - start;
    row.reason = safe(err instanceof Error ? `${err.name}: ${err.message}` : err);
    row.cause = safe((err as any)?.cause?.code ?? (err as any)?.cause?.message);
    throw err;
  }
};

const { createApp } = await import('../src/app.js');
const schemas = await import('@baybridge/shared');
const app = createApp();
const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 0 });
if (!server.listening) await new Promise<void>((done) => server.once('listening', done));
const port = (server.address() as { port: number }).port;
const baseUrl = `http://127.0.0.1:${port}`;
let sessionToken = '';
const config = {
  flags: appConfig.flags, fastModel: appConfig.FAST_LLM_MODEL, deepModel: appConfig.DEEP_LLM_MODEL,
  fastHost: new URL(appConfig.FAST_LLM_BASE_URL).origin,
  deepHost: new URL(appConfig.DEEP_LLM_BASE_URL).origin,
  guideTransport: appConfig.GUIDE_TRANSPORT, database: ':memory:', node: process.version,
};

async function request(stage: string, path: string, body?: unknown, authenticated = false, redirect: RequestRedirect = 'follow') {
  activeStage = stage;
  return context.run(stage, async () => {
    const start = Date.now();
    const response = await fetch(`${baseUrl}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(authenticated ? { Authorization: `Bearer ${sessionToken}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect, signal: AbortSignal.timeout(65000),
    });
    const text = await response.text();
    let data: any;
    try { data = JSON.parse(text); } catch { data = null; }
    return { status: response.status, ms: Date.now() - start, data, text, headers: response.headers };
  });
}
async function check(name: string, work: () => Promise<Record<string, unknown>>) {
  const onlyIndex = process.argv.indexOf('--only');
  if (onlyIndex >= 0 && name !== '健康与模块元数据' && !process.argv[onlyIndex + 1]?.split(',').includes(name)) return;
  if (process.argv.includes('--models') && !['健康与模块元数据', '测算 mainland-macau', '行动卡真实模型', '攻略体检真实模型'].includes(name)) return;
  if (process.argv.includes('--optimization') && ![
    '健康与模块元数据', '输入校验', '日期与采血规则边界', '证书窗口与待核判决',
    '行动卡真实模型', '攻略体检真实模型', '流式追问 fast', '会话与方案库', '客户端计算结果防篡改', '香港多宠检疫费用',
  ].includes(name) && !name.startsWith('测算 ')) return;
  if (process.argv.includes('--focus-integrity') && !['健康与模块元数据', '客户端计算结果防篡改', '日期与采血规则边界'].includes(name) && !name.startsWith('测算 ')) return;
  try {
    const row = { name, ...await work() };
    checks.push(row);
    console.log(JSON.stringify(row));
  } catch (err) {
    const row = { name, passed: false, reason: safe(err instanceof Error ? `${err.name}: ${err.message}` : err) };
    checks.push(row); console.log(JSON.stringify(row));
  }
}

const results: Record<string, any> = {};
try {
  console.log(JSON.stringify({ configuration: config }));
  await check('健康与模块元数据', async () => {
    const health = await request('health', '/api/health');
    const modules = await request('modules', '/api/modules');
    results.presets = modules.data.modules[0].presets;
    return { passed: health.status === 200 && health.data.ok && modules.data.modules.length === 1, flags: health.data.flags, presetCount: results.presets.length, presets: results.presets.map((p: any) => ({ title: p.title, petCount: p.input.petCount })) };
  });
  await check('实时汇率天气口岸', async () => {
    const r = await request('live-status', '/api/live-status');
    return { passed: r.status === 200 && (!r.data.sourceStatus || r.data.sourceStatus.border !== 'unavailable' || r.data.borderSummary.every((x: any) => x.status === 'unknown')), ms: r.ms, sourceStatus: r.data.sourceStatus, fxSource: r.data.fxSource, weatherWarnings: r.data.hkoWarnings.length, borders: r.data.borderSummary.map((x: any) => ({ name: x.name, status: x.status, detail: x.detail })) };
  });
  for (const route of ['mainland-macau', 'mainland-hk', 'hk-mainland', 'macau-mainland']) {
    await check(`测算 ${route}`, async () => {
      const input = { ...results.presets[0].input, route };
      const r = await request(`calculate:${route}`, '/api/calculate', { scenario: 'pet', input });
      const parsed = schemas.StandardCalcResultSchema.safeParse(r.data);
      const pet = r.data?.extra?.pet;
      results[route] = r.data;
      return { passed: r.status === 200 && parsed.success, ms: r.ms, verdict: r.data.verdict, feasibility: pet.feasibility, touchpoints: pet.touchpoints.length, materials: pet.materials.map((x: any) => ({ id: x.id, status: x.status, note: x.note })), pending: pet.pending.length };
    });
  }
  await check('输入校验', async () => {
    const cases = [
      { label: '未知场景', path: '/api/calculate', body: { scenario: 'unknown', input: {} }, expected: 400 },
      { label: '异宠', path: '/api/calculate', body: { scenario: 'pet', input: { ...results.presets[0].input, species: 'other' } }, expected: 400 },
      { label: '不存在的日历日期', path: '/api/calculate', body: { scenario: 'pet', input: { ...results.presets[0].input, travelDate: '2026-13-40' } }, expected: 400 },
      { label: '空输入测算', path: '/api/calculate', body: { scenario: 'pet', input: {} }, expected: 400 },
      { label: '空攻略', path: '/api/guide/check', body: { route: 'mainland-hk', species: 'dog', text: '' }, expected: 400 },
      { label: '空聊天', path: '/api/chat/stream', body: { scenario: 'pet', messages: [] }, expected: 400 },
    ];
    const rows = [];
    for (const c of cases) {
      const r = await request('validation', c.path, c.body);
      rows.push({ label: c.label, status: r.status, expected: c.expected, error: r.data?.error, passed: r.status === c.expected });
    }
    return { passed: rows.every((x) => x.passed), cases: rows };
  });
  await check('日期与采血规则边界', async () => {
    const rows = [];
    for (const [label, input] of [
      ['不存在的2月31日', { ...results.presets[0].input, travelDate: '2026-02-31' }],
      ['采血早于狂犬首针', { ...results.presets[0].input, rabies: { firstShotOn: '2026-09-15', latestShotOn: '2026-09-15' } }],
      ['芯片晚于采血', { ...results.presets[0].input, chip: { ...results.presets[0].input.chip, implantedOn: '2026-09-05' }, rabies: { firstShotOn: '2026-09-15', latestShotOn: '2026-09-15' } }],
    ] as const) {
      const r = await request('rule-boundary', '/api/calculate', { scenario: 'pet', input });
      const p = r.data?.extra?.pet;
      const rejected = r.status === 400 || p?.feasibility?.status === 'blocked' || p?.materials?.find((x: any) => x.id === 'titer-report')?.status === 'missing';
      rows.push({ label, status: r.status, input: { travelDate: input.travelDate, chip: input.chip.implantedOn, rabies: input.rabies, sampledOn: input.titer.sampledOn }, feasibility: p?.feasibility?.status, titer: p?.materials?.find((x: any) => x.id === 'titer-report'), redlines: p?.redlines?.map((x: any) => x.code), passed: rejected });
    }
    return { passed: rows.every((x) => x.passed), cases: rows };
  });
  await check('证书窗口与待核判决', async () => {
    const mo = results['mainland-macau'];
    const pet = mo.extra.pet;
    const hkIds = results['hk-mainland'].extra.pet.materials.map((x: any) => x.id);
    const moIds = results['macau-mainland'].extra.pet.materials.map((x: any) => x.id);
    const note = pet.materials.find((x: any) => x.id === 'health-cert').note;
    return { passed: mo.verdict.level === 'caution' && pet.feasibility.status === 'conditional' && mo.verdict.score < 100 && note.includes('7 天') && pet.touchpoints[0].policyIds.includes('mo-entry-cert-window') && hkIds.includes('hk-exit-cert') && hkIds.includes('hk-endorsement') && moIds.includes('mo-exit-cert'), verdict: mo.verdict.level, status: pet.feasibility.status, score: mo.verdict.score, note, hkIds, moIds };
  });
  await check('香港多宠检疫费用', async () => {
    const response = await request('multi-pet-cost', '/api/calculate', { scenario: 'pet', input: { ...results.presets[1].input, petCount: 2, partySize: 2 } });
    const cost = response.data.extra.pet.cost;
    const quarantine = cost.items.find((x: any) => x.label.startsWith('政府检疫'));
    return { passed: quarantine.hkd === 90 * 30 * 2 && cost.totalHkd === 432 + 102 + 90 * 30 * 2 + 155, quarantine, totalHkd: cost.totalHkd, inputType: '仓库示例，2只狗' };
  });
  await check('实时双源情报', async () => {
    const r = await request('intel', '/api/compare-intel', { scenario: 'pet', input: results.presets[0].input, forceRefresh: true });
    const schema = schemas.IntelCompareResponseSchema.safeParse(r.data);
    results.intel = r.data;
    return { passed: r.status === 200 && schema.success && !r.data.meta.degraded, ms: r.ms, meta: r.data.meta, officialCount: r.data.officialFacts.length, communityCount: r.data.communityVoices.length, officialUrls: r.data.officialFacts.slice(0, 3).map((x: any) => x.url), communityUrls: r.data.communityVoices.slice(0, 3).map((x: any) => x.url) };
  });
  await check('双源缓存', async () => {
    const r = await request('intel-cache', '/api/compare-intel', { scenario: 'pet', input: results.presets[0].input });
    return { passed: r.status === 200 && r.data.meta.cached === true, ms: r.ms, meta: r.data.meta };
  });
  await check('行动卡真实模型', async () => {
    const r = await request('action-card', '/api/action-card', { scenario: 'pet', input: results.presets[0].input, calcResult: results['mainland-macau'], style: 'sc_standard', seniorFriendly: false });
    return { passed: r.status === 200 && schemas.ActionCardResponseSchema.safeParse(r.data).success && r.data.generatedBy === appConfig.DEEP_LLM_MODEL, ms: r.ms, generatedBy: r.data.generatedBy, modelAcceptance: appConfig.flags.hasDeepLlm ? '需要真实deep调用通过' : 'deep未配置，模板返回单独验收，不计为模型通过', templateAvailable: r.status === 200 && schemas.ActionCardResponseSchema.safeParse(r.data).success, title: r.data.title, sections: r.data.sections.length, disclaimer: r.data.disclaimer, content: r.data.sections };
  });
  await check('攻略体检真实模型', async () => {
    const text = '内地带狗去香港旅游，只要隔离120天就行。抗体达到0.5 IU/ml即可，芯片需要15位数字。找代办保证包过。';
    const r = await request('guide', '/api/guide/check', { route: 'mainland-hk', species: 'dog', text, articleDate: '2024-01-01' });
    return { passed: r.status === 200 && schemas.GuideCheckResponseSchema.safeParse(r.data).success && !r.data.meta.degraded && r.data.meta.modelCalls > 0 && !r.data.meta.generatedBy.startsWith('regex'), ms: r.ms, meta: r.data.meta, summary: r.data.summary, claims: r.data.claims };
  });
  await check('攻略模型抽取独立诊断', async () => {
    activeStage = 'guide-extract-diagnostic';
    const { extractClaims } = await import('../src/modules/pet/guide/extract.js');
    const start = Date.now();
    const r = await extractClaims('内地带狗去香港需要隔离120天，芯片需要15位数字。', { useLlm: true });
    return { passed: !r.degraded && r.modelCalls > 0 && !r.generatedBy.startsWith('regex'), ms: Date.now() - start, generatedBy: r.generatedBy, modelCalls: r.modelCalls, degraded: r.degraded, claims: r.claims, note: '直接运行项目抽取器，诊断API的8秒截断；不能代替HTTP接口通过' };
  });
  for (const modelTier of ['fast', 'deep', 'zhida']) {
    await check(`流式追问 ${modelTier}`, async () => {
      const r = await request(`chat:${modelTier}`, '/api/chat/stream', { scenario: 'pet', modelTier, messages: [{ role: 'user', content: '请用一句话告诉我下一步该核对什么，不超过40字。' }], contextSummary: '内地到澳门，猫，材料尚有待核项，出发前需确认口岸预约和证书。' });
      const events = [...r.text.matchAll(/^event: (.+)$/gm)].map((x) => x[1].trim());
      const dataLines = [...r.text.matchAll(/^data: (.+)$/gm)].map((x) => x[1]);
      const chunks: any[] = [];
      for (const line of dataLines) { try { chunks.push(JSON.parse(line)); } catch {} }
      const models = [...new Set(chunks.map((x) => x.model).filter(Boolean))];
      const text = chunks.map((x) => x.delta ?? '').join('');
      return { passed: r.status === 200 && events.includes('done') && !events.includes('error') && text.length > 0 && models.length > 0 && !models.some((x) => String(x).includes('fallback')), ms: r.ms, events, models, text, errors: chunks.filter((x) => x.message).map((x) => safe(x.message)) };
    });
  }
  await check('真实OAuth配置与跳转', async () => {
    const r = await request('oauth', '/api/auth/zhihu/login', undefined, false, 'manual');
    const location = r.headers.get('location') ?? '';
    const u = new URL(location);
    return { passed: appConfig.flags.hasZhihuOAuth && u.hostname === 'openapi.zhihu.com', status: r.status, configured: appConfig.flags.hasZhihuOAuth, redirectHost: u.hostname, authError: u.searchParams.get('auth_error'), endToEnd: '未执行真人授权与回调，不等同OAuth登录通过' };
  });
  await check('会话与方案库', async () => {
    const anonymous = await request('plans-anonymous', '/api/plans');
    const login = await request('mock-login', '/api/auth/mock-login', { fullname: '后端验收临时用户' });
    if (login.status !== 200) return { passed: false, reason: '演示登录被配置禁用', status: login.status };
    sessionToken = login.data.token;
    const me = await request('me', '/api/auth/me', undefined, true);
    const ids: string[] = [];
    for (const route of ['mainland-macau', 'mainland-hk']) {
      const input = { ...results.presets[0].input, route };
      const r = await request('save-plan', '/api/plans', { scenario: 'pet', title: `临时验收 ${route}`, input, calcResult: results[route] }, true);
      if (r.status !== 201) throw new Error(`保存失败 ${r.status}`);
      ids.push(r.data.plan.id);
    }
    const list = await request('list-plans', '/api/plans', undefined, true);
    const compare = await request('compare-plans', '/api/plans/compare', { planIds: ids }, true);
    const firstToken = sessionToken;
    const login2 = await request('mock-login-2', '/api/auth/mock-login', { fullname: '后端验收隔离用户' });
    sessionToken = login2.data.token;
    const isolated = await request('isolation-list', '/api/plans', undefined, true);
    const denied = await request('isolation-compare', '/api/plans/compare', { planIds: ids }, true);
    sessionToken = firstToken;
    const deleted = await context.run('delete-plan', async () => {
      const r = await fetch(`${baseUrl}/api/plans/${ids[0]}`, { method: 'DELETE', headers: { Authorization: `Bearer ${sessionToken}` } });
      return r.status;
    });
    await request('logout', '/api/auth/logout', {}, true);
    const after = await request('after-logout', '/api/plans', undefined, true);
    return { passed: anonymous.status === 401 && me.data.user.provider === 'mock' && list.data.plans.length === 2 && compare.status === 200 && isolated.data.plans.length === 0 && denied.status === 404 && deleted === 200 && after.status === 401, storage: '临时内存库，未触及原用户数据', loginProvider: me.data.user.provider, planCount: list.data.plans.length, compareModel: compare.data.generatedBy, compareDimensions: compare.data.dimensions?.length, crossUserListCount: isolated.data.plans.length, crossUserCompareStatus: denied.status, afterLogoutStatus: after.status };
  });
  await check('MCP真实工具连接', async () => {
    const { getPetToolClient, closePetToolClient } = await import('../src/mcp/client.js');
    try {
      const client = await getPetToolClient();
      const hits = await client.call<any[]>('lookup_policy', { route: 'mainland-hk', topic: 'quarantine_days', limit: 3 });
      return { passed: Array.isArray(hits) && hits.length > 0, tool: 'lookup_policy', hitCount: hits.length };
    } finally { await closePetToolClient(); }
  });
  await check('客户端计算结果防篡改', async () => {
    const altered = structuredClone(results['mainland-macau']);
    altered.verdict.headline = '验收伪造结论：无需任何材料';
    altered.verdict.score = 100;
    altered.verdict.summary = '验收伪造摘要';
    const card = await request('tampered-card', '/api/action-card', { scenario: 'pet', input: results.presets[0].input, calcResult: altered, style: 'sc_standard' });
    const login = await request('tamper-login', '/api/auth/mock-login', { fullname: '临时完整性检查' });
    if (login.status !== 200) return { passed: false, reason: '演示登录禁用', cardStatus: card.status };
    sessionToken = login.data.token;
    const saved = await request('tampered-save', '/api/plans', { scenario: 'pet', title: '验收伪造分数', input: results.presets[0].input, calcResult: altered }, true);
    const cardAccepted = card.text.includes('验收伪造结论');
    const savedAccepted = saved.data?.plan?.calcResult?.verdict?.headline === altered.verdict.headline;
    await request('tamper-logout', '/api/auth/logout', {}, true);
    return { passed: !cardAccepted && !savedAccepted, fabricatedInput: '测试输入：合法范围score=100、伪造无需材料结论，非真实业务结果', cardStatus: card.status, fabricatedCardAccepted: cardAccepted, saveStatus: saved.status, fabricatedConclusionSaved: savedAccepted };
  });
} finally {
  const { closePetToolClient } = await import('../src/mcp/client.js');
  await closePetToolClient();
  await new Promise<void>((done, reject) => server.close((err) => err ? reject(err) : done()));
  globalThis.fetch = originalFetch;
  const hashes = ['pnpm-lock.yaml', 'shared/src/pet.ts', 'server/src/routes/scenario.ts', 'server/src/modules/pet/solver/materials.ts'].map((p) => ({ file: p, sha256: createHash('sha256').update(readFileSync(resolve(root, p))).digest('hex') }));
  const report = { timestamp: new Date().toISOString(), config, checks, externalCalls: calls, hashes, limitations: ['只验证本地源码启动实例；未验证远程部署版本', '外部事实真实性不由接口200证明；政策仍沿用本地包', 'OAuth未执行真人授权', '确定性结果为预设示例输入，不是用户真实出行记录'] };
  const reportPath = resolve(out, `${stamp}-联网检查.json`);
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ reportPath, totalChecks: checks.length, passedChecks: checks.filter((x) => x.passed).length, externalAttempts: calls.length }));
}
