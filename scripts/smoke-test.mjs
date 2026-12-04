const BASE_URL = process.env.SMOKE_BASE_URL ?? 'http://localhost:3001';

let cookie = '';
let passed = 0;
let failed = 0;

function log(ok, name, extra = '') {
  console.log(`${ok ? '[OK]  ' : '[FAIL]'} ${name}${extra ? ` — ${extra}` : ''}`);
  if (ok) passed += 1;
  else failed += 1;
}

async function call(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookies = res.headers.getSetCookie?.() ?? [];
  for (const sc of setCookies) {
    const pair = sc.split(';')[0];
    if (pair.startsWith('bb_session=')) cookie = pair;
  }
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

function assertCalc(mod, res) {
  const j = res.json;
  const costOk =
    mod === 'pet' ? Array.isArray(j.costComparison?.items) : (j.costComparison?.items?.length ?? 0) >= 2;
  return (
    res.status === 200 &&
    j.scenario === mod &&
    typeof j.verdict?.headline === 'string' &&
    Array.isArray(j.metrics) &&
    j.metrics.length >= 3 &&
    Array.isArray(j.radar) &&
    j.radar.length === 5 &&
    Array.isArray(j.alerts) &&
    costOk
  );
}

const results = {};
let hasFastLlm = false;
const modelStages = [];

try {
  const health = await call('GET', '/api/health');
  hasFastLlm = health.json.flags?.hasFastLlm === true;
  log(health.status === 200 && health.json.ok === true, 'GET /api/health', JSON.stringify(health.json.modules ?? health.json));

  const modulesRes = await call('GET', '/api/modules');
  const modules = modulesRes.json.modules ?? [];
  log(modules.length === 1, 'GET /api/modules', modules.map((m) => m.id).join(', '));

  const live = await call('GET', '/api/live-status');
  log(live.status === 200 && typeof live.json.fxRateHkdToRmb === 'number', 'GET /api/live-status', `FX ${live.json.fxRateHkdToRmb}`);

  for (const mod of modules) {
    const input = mod.presets?.[0]?.input ?? {};
    const calc = await call('POST', '/api/calculate', { scenario: mod.id, input });
    results[mod.id] = calc.json;
    log(assertCalc(mod.id, calc), `POST /api/calculate [${mod.id}]`, calc.json?.verdict?.level ?? calc.status);

    const intel = await call('POST', '/api/compare-intel', { scenario: mod.id, input });
    log(
      intel.status === 200 &&
        Array.isArray(intel.json.officialFacts) &&
        Array.isArray(intel.json.communityVoices) &&
        Array.isArray(intel.json.gapAlerts) &&
        intel.json.officialFacts.length > 0,
      `POST /api/compare-intel [${mod.id}]`,
      `degraded=${intel.json?.meta?.degraded}`
    );

    const card = await call('POST', '/api/action-card', {
      scenario: mod.id,
      input,
      style: 'tc_cantonese_friendly',
      seniorFriendly: true,
    });
    log(
      card.status === 200 && typeof card.json.title === 'string' && card.json.sections?.length > 0,
      `POST /api/action-card [${mod.id}]`,
      card.json?.generatedBy
    );
  }

  const guide = await call('POST', '/api/guide/check', {
    route: 'mainland-hk',
    species: 'dog',
    text: '必须提前半年准备，隔离120天，找代办最快',
  });
  log(
    guide.status === 200 &&
      Array.isArray(guide.json.claims) &&
      guide.json.claims.length >= 2 &&
      guide.json.claims.some((c) => c.verdict === 'contradicted') &&
      hasFastLlm && guide.json.meta?.modelCalls > 0 && !guide.json.meta?.degraded && !String(guide.json.meta?.generatedBy).startsWith('regex'),
    'POST /api/guide/check [pet]',
    `claims=${guide.json?.claims?.length} generatedBy=${guide.json?.meta?.generatedBy}`
  );
  modelStages.push({ stage: 'guide', model: guide.json.meta?.generatedBy, calls: guide.json.meta?.modelCalls ?? 0, degraded: guide.json.meta?.degraded, configured: hasFastLlm });

  const login = await call('POST', '/api/auth/mock-login', { fullname: '烟雾测试用户' });
  log(login.status === 200 && login.json.user?.provider === 'mock', 'POST /api/auth/mock-login', login.json.user?.id);

  const me = await call('GET', '/api/auth/me');
  log(me.status === 200 && me.json.user?.provider === 'mock', 'GET /api/auth/me');

  const petPresets = modules.find((m) => m.id === 'pet')?.presets ?? [];
  const planA = await call('POST', '/api/plans', {
    scenario: 'pet',
    title: '深圳两只猫去澳门',
    input: petPresets[0]?.input ?? {},
    calcResult: results.pet,
  });
  const planB = await call('POST', '/api/plans', {
    scenario: 'pet',
    title: '深圳带狗去香港',
    input: petPresets[1]?.input ?? {},
    calcResult: results.pet,
  });
  log(planA.status === 201 && planB.status === 201, 'POST /api/plans ×2');

  const list = await call('GET', '/api/plans');
  log(list.status === 200 && list.json.plans?.length >= 2, 'GET /api/plans', `${list.json.plans?.length} 条`);
  const compare = await call('POST', '/api/plans/compare', {
    planIds: [planA.json.plan.id, planB.json.plan.id],
  });
  log(
    compare.status === 200 && compare.json.dimensions?.length >= 3 && typeof compare.json.verdictTitle === 'string',
    'POST /api/plans/compare',
    compare.json.generatedBy
  );

  const del = await call('DELETE', `/api/plans/${planA.json.plan.id}`);
  log(del.status === 200 && del.json.ok === true, 'DELETE /api/plans/:id');

  const chatRes = await fetch(`${BASE_URL}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scenario: 'pet',
      modelTier: 'fast',
      messages: [{ role: 'user', content: '带猫从深圳去澳门，最少要提前多久？' }],
      contextSummary: '内地→澳门，短途旅行，芯片与抗体已备',
    }),
  });
  const chatText = await chatRes.text();
  const chatModels = [...new Set([...chatText.matchAll(/"model":"([^"]+)"/g)].map(match => match[1]))];
  log(chatRes.status === 200 && chatText.includes('event: done') && !chatText.includes('event: error') && hasFastLlm && chatModels.length > 0 && !chatModels.some(model => model.includes('fallback')), 'POST /api/chat/stream (SSE)', chatModels.join(', ') || '模型未配置或未返回真实流');
  modelStages.push({ stage: 'chat', models: chatModels, calls: hasFastLlm ? 1 : 0, configured: hasFastLlm });

  const logout = await call('POST', '/api/auth/logout');
  log(logout.status === 200 && logout.json.ok === true, 'POST /api/auth/logout');
} catch (err) {
  log(false, 'unexpected error', err instanceof Error ? err.message : String(err));
}

console.log(`\n${passed} passed, ${failed} failed`);
console.log(JSON.stringify({ source: '实际HTTP、项目真实模型；演示登录仅用于临时内存库', modelStages, limitations: ['情报或行动卡fallback仅验证响应契约，不表示缺配置的知乎/深度模型联网通过', '官方来源可达不等于政策事实已重新核准'] }));
process.exit(failed === 0 ? 0 : 1);
