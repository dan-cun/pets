import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyClaim, sortVerdicts } from './classify.js';
import { checkMaterials, lookupPolicy, policyIndex, policyUrls, solveTrip } from './lookup.js';
import { extractWithRegex } from './extract.js';
import { guardVerdicts } from './guard.js';
import { runGuideCheck } from '../../../agent/guide-agent.js';
import { closePetToolClient } from '../../../mcp/client.js';
import type { Claim, ClaimVerdict } from './types.js';

const TODAY = '2026-12-01';

function claim(topic: string, asserted: string, value?: number, unit?: Claim['unit']): Claim {
  return { id: `${topic}-1`, quote: asserted, topic, asserted, value, unit };
}

function verdictOf(topic: string, asserted: string, opts: { route?: 'mainland-hk' | 'mainland-macau'; value?: number; unit?: Claim['unit']; articleDate?: string } = {}) {
  const route = opts.route ?? 'mainland-hk';
  return classifyClaim(claim(topic, asserted, opts.value, opts.unit), { route, today: TODAY, articleDate: opts.articleDate });
}

test('香港隔离 120 天、文章早于 2025-06-03 → outdated', () => {
  const r = verdictOf('quarantine_days', '隔离120天左右', { value: 120, unit: 'days', articleDate: '2025-01-10' });
  assert.equal(r.verdict, 'outdated');
  assert.match(r.actual ?? '', /30 天/);
  assert.equal(r.evidence[0]?.policyId, 'hk-quarantine-days');
});

test('香港隔离 120 天、文章在生效日之后 → contradicted', () => {
  const r = verdictOf('quarantine_days', '隔离120天', { value: 120, unit: 'days', articleDate: '2025-07-01' });
  assert.equal(r.verdict, 'contradicted');
});

test('香港隔离 30 天 → consistent', () => {
  const r = verdictOf('quarantine_days', '隔离30天', { value: 30, unit: 'days' });
  assert.equal(r.verdict, 'consistent');
});

test('抗体 0.3 IU/ml → contradicted，证据为 A 级', () => {
  const r = verdictOf('titer_threshold', '抗体0.3就够了', { value: 0.3, unit: 'iu' });
  assert.equal(r.verdict, 'contradicted');
  assert.equal(r.evidence[0]?.authorityLevel, 'A');
  assert.match(r.actual ?? '', /0\.5/);
});

test('芯片 10 位 → contradicted', () => {
  const r = verdictOf('chip_spec', '芯片10位也行', { value: 10, unit: 'digit' });
  assert.equal(r.verdict, 'contradicted');
});

test('每人带两只回内地 → contradicted', () => {
  const r = verdictOf('pet_limit', '一个人带两只', { value: 2, unit: 'count' });
  assert.equal(r.verdict, 'contradicted');
  assert.match(r.actual ?? '', /1 只/);
});

test('证书提前一个月办（香港） → contradicted', () => {
  const r = verdictOf('cert_window', '证书提前一个月办', { value: 1, unit: 'months' });
  assert.equal(r.verdict, 'contradicted');
  assert.match(r.actual ?? '', /7 天/);
});

test('提前半年准备 → overgeneralized，不判死', () => {
  const r = verdictOf('prep_lead_time', '提前半年准备', { value: 6, unit: 'months' });
  assert.equal(r.verdict, 'overgeneralized');
});

test('周六到澳门 → contradicted，引澳门口岸时段', () => {
  const r = verdictOf('port_hours', '周六到澳门，周日回', { route: 'mainland-macau' });
  assert.equal(r.verdict, 'contradicted');
  assert.match(r.actual ?? '', /15:00–19:00/);
});

test('找代办：香港路线 contradicted，澳门路线 pending', () => {
  const hk = verdictOf('agency', '找代办100%包过');
  assert.equal(hk.verdict, 'contradicted');
  assert.equal(hk.evidence[0]?.policyId, 'hk-agency-prohibited');

  const mo = verdictOf('agency', '找代办包过', { route: 'mainland-macau' });
  assert.equal(mo.verdict, 'pending');
});

test('未收录 topic → pending，不猜测', () => {
  const r = verdictOf('boarding_food', '带点冻干粮没问题');
  assert.equal(r.verdict, 'pending');
  assert.equal(r.evidence.length, 0);
});

test('lookupPolicy 按 topic 命中路线规则，澳门证书窗口暂无已确认规则', () => {
  const hk = lookupPolicy('mainland-hk', { topic: 'cert_window' });
  assert.equal(hk[0]?.policyId, 'hk-entry-cert-window');

  const mo = lookupPolicy('mainland-macau', { topic: 'cert_window' });
  assert.equal(mo.length, 0);
});

test('sortVerdicts 按 contradicted → consistent 排序', () => {
  const list = [
    verdictOf('quarantine_days', '隔离30天', { value: 30, unit: 'days' }),
    verdictOf('quarantine_days', '隔离120天', { value: 120, unit: 'days' }),
  ];
  const sorted = sortVerdicts(list);
  assert.equal(sorted[0]?.verdict, 'contradicted');
  assert.equal(sorted[1]?.verdict, 'consistent');
});

test('solveTrip：周六到澳门 → blocked 且给出原因', () => {
  const r = solveTrip({ route: 'mainland-macau', species: 'dog', travelDate: '2026-12-05', today: TODAY });
  assert.equal(r.status, 'blocked');
  assert.ok(r.blockers.some((b) => b.code === 'MO_WEEKEND_ARRIVAL'));
});

test('solveTrip：工作日出发、时间充足 → feasible', () => {
  const r = solveTrip({ route: 'mainland-macau', species: 'cat', travelDate: '2027-06-04', today: TODAY });
  assert.equal(r.status, 'feasible');
});

test('checkMaterials：香港路线包含证书与许可证，且挂政策 id', () => {
  const r = checkMaterials(
    {
      route: 'mainland-hk',
      species: 'dog',
      petCount: 1,
      partySize: 1,
      transport: 'land_self_drive',
      purpose: 'trip',
      chip: {},
      rabies: {},
      titer: {},
    } as never,
    TODAY
  );
  const cert = r.find((m) => m.id === 'health-cert');
  assert.ok(cert?.policyIds.includes('hk-entry-cert-window'));
  assert.ok(r.some((m) => m.id === 'entry-permit'));
});

test('正则抽取：演示文本抽出隔离/提前/代办三条', () => {
  const text = '必须提前半年准备，隔离 120 天，找代办最快';
  const claims = extractWithRegex(text);
  assert.deepEqual(
    claims.map((c) => c.topic).sort(),
    ['agency', 'prep_lead_time', 'quarantine_days'].sort()
  );
  assert.ok(claims.every((c) => text.includes(c.quote)));
});

test('护栏：引文对不上丢弃，C 级证据的 contradicted 降级', () => {
  const text = '隔离 120 天';
  const good: ClaimVerdict = {
    claim: { id: 'a', quote: '不存在', topic: 'agency', asserted: '不存在' },
    verdict: 'contradicted',
    advice: '答案',
    evidence: [],
    confidence: 0.9,
  };
  const cLevel: ClaimVerdict = {
    claim: { id: 'b', quote: '120 天', topic: 'quarantine_days', asserted: '120 天' },
    verdict: 'contradicted',
    actual: '30 天',
    advice: '应为 30 天',
    evidence: [{ policyId: 'hk-quarantine-days', title: '隔离 30 天', kind: 'timing', status: 'confirmed', authorityLevel: 'C', excerpt: '', value: { days: 30 } }],
    confidence: 0.9,
  };
  const r = guardVerdicts([good, cLevel], {
    text,
    index: policyIndex('mainland-hk'),
    urls: policyUrls('mainland-hk'),
  });
  assert.equal(r.claims.length, 1);
  assert.equal(r.claims[0]?.claim.id, 'b');
  assert.equal(r.claims[0]?.verdict, 'pending');
  assert.ok(r.violations.some((v) => v.code === 'G2_QUOTE'));
  assert.ok(r.violations.some((v) => v.code === 'G4_AUTHORITY'));
});

test('runGuideCheck（离线正则）：演示文本得到 1 outdated/contradicted + 代办 contradicted', async () => {
  const r = await runGuideCheck(
    {
      route: 'mainland-hk',
      species: 'dog',
      text: '必须提前半年准备，隔离 120 天，找代办最快',
    },
    { useLlm: false, today: TODAY }
  );
  assert.equal(r.summary.total, 3);
  assert.ok(r.claims.every((c) => c.start >= 0 && c.start < c.end));
  assert.ok(r.claims.some((c) => c.topic === 'prep_lead_time' && c.verdict === 'overgeneralized'));
  assert.ok(r.claims.some((c) => c.topic === 'agency' && c.verdict === 'contradicted'));
  assert.ok(r.meta.toolCalls >= 3);
  assert.equal(r.meta.modelCalls, 0);
});

test('runGuideCheck 经 MCP stdio 工具，与 direct 结果一致', async () => {
  try {
    const text = '隔离 120 天';
    const viaMcp = await runGuideCheck(
      { route: 'mainland-hk', species: 'dog', text, articleDate: '2025-07-01' },
      { useLlm: false, transport: 'mcp', today: TODAY }
    );
    const viaDirect = await runGuideCheck(
      { route: 'mainland-hk', species: 'dog', text, articleDate: '2025-07-01' },
      { useLlm: false, transport: 'direct', today: TODAY }
    );
    assert.equal(viaMcp.claims[0]?.verdict, viaDirect.claims[0]?.verdict);
    assert.match(viaMcp.meta.generatedBy, /\+mcp$/);
    assert.ok(viaMcp.meta.toolCalls >= 1);
  } finally {
    await closePetToolClient();
  }
});
