import { Hono } from 'hono';
import { z } from 'zod';
import {
  API_ROUTES,
  PlanCompareRequestSchema,
  SavePlanRequestSchema,
  type PlanCompareResponse,
  type SavedPlan,
} from '@baybridge/shared';
import { appConfig } from '../core/config.js';
import { planStore } from '../core/db.js';
import { completeStructuredJson } from '../core/llm-router.js';
import { readSession } from './auth.js';
import { getModule } from '../core/registry.js';
import { currentFxRate } from '../core/hkgov-client.js';

export const plansRoutes = new Hono();

function unauthorized(c: Parameters<typeof readSession>[0]) {
  return c.json({ error: 'UNAUTHORIZED', message: '请先登录知乎账号或使用本地演示登录' }, 401);
}

plansRoutes.get(API_ROUTES.PLANS, (c) => {
  const session = readSession(c);
  if (!session) return unauthorized(c);
  return c.json({ plans: planStore.list(session.user.id) });
});

plansRoutes.post(API_ROUTES.PLANS, async (c) => {
  const session = readSession(c);
  if (!session) return unauthorized(c);
  const parsed = SavePlanRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'INVALID_REQUEST', issues: parsed.error.flatten() }, 400);
  }
  let calcResult;
  try {
    calcResult = getModule(parsed.data.scenario).calculate(parsed.data.input, { fxRateHkdToRmb: currentFxRate() });
  } catch {
    return c.json({ error: 'INVALID_INPUT', message: '请核对方案的路线、日期与宠物资料' }, 400);
  }
  const plan = planStore.create(session.user.id, { ...parsed.data, calcResult });
  return c.json({ plan }, 201);
});

plansRoutes.delete(`${API_ROUTES.PLANS}/:id`, (c) => {
  const session = readSession(c);
  if (!session) return unauthorized(c);
  const deleted = planStore.delete(session.user.id, c.req.param('id'));
  if (!deleted) return c.json({ error: 'NOT_FOUND' }, 404);
  return c.json({ ok: true });
});

const CompareVerdictSchema = z.object({
  verdictTitle: z.string(),
  verdictSummary: z.string(),
});

function compareDimension(name: string, a: string, b: string, aNum: number, bNum: number, higherIsBetter = true) {
  const advantage: 'A' | 'B' | 'tie' = aNum === bNum ? 'tie' : (aNum > bNum) === higherIsBetter ? 'A' : 'B';
  return { dimension: name, planA: a, planB: b, advantage };
}

function deterministicCompare(a: SavedPlan, b: SavedPlan): PlanCompareResponse['dimensions'] {
  const costA = a.calcResult.costComparison.crossBorderTotalHkd;
  const costB = b.calcResult.costComparison.crossBorderTotalHkd;
  const dangerA = a.calcResult.alerts.filter((x) => x.severity === 'danger').length;
  const dangerB = b.calcResult.alerts.filter((x) => x.severity === 'danger').length;
  return [
    compareDimension(
      '综合评分',
      `${a.calcResult.verdict.score}/100`,
      `${b.calcResult.verdict.score}/100`,
      a.calcResult.verdict.score,
      b.calcResult.verdict.score
    ),
    compareDimension(
      '月/次总支出',
      `HK$${costA.toLocaleString()}`,
      `HK$${costB.toLocaleString()}`,
      costA,
      costB,
      false
    ),
    compareDimension(
      '净结余',
      `HK$${a.calcResult.costComparison.netSavingHkd.toLocaleString()}`,
      `HK$${b.calcResult.costComparison.netSavingHkd.toLocaleString()}`,
      a.calcResult.costComparison.netSavingHkd,
      b.calcResult.costComparison.netSavingHkd
    ),
    compareDimension('高危预警数', `${dangerA} 条`, `${dangerB} 条`, dangerA, dangerB, false),
    compareDimension('数据口径', a.calcResult.dataAsOf, b.calcResult.dataAsOf, 0, 0),
  ];
}

plansRoutes.post(`${API_ROUTES.PLANS}/compare`, async (c) => {
  const session = readSession(c);
  if (!session) return unauthorized(c);
  const parsed = PlanCompareRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'INVALID_REQUEST', issues: parsed.error.flatten() }, 400);
  }
  const [idA, idB] = parsed.data.planIds;
  let planA = planStore.get(session.user.id, idA);
  let planB = planStore.get(session.user.id, idB);
  if (!planA || !planB) {
    return c.json({ error: 'PLAN_NOT_FOUND', message: '方案不存在或不属于当前用户' }, 404);
  }

  // 旧存档保持原状，本次对比统一使用当前规则和同一汇率。
  try {
    const fxRateHkdToRmb = currentFxRate();
    planA = { ...planA, calcResult: getModule(planA.scenario).calculate(planA.input, { fxRateHkdToRmb }) };
    planB = { ...planB, calcResult: getModule(planB.scenario).calculate(planB.input, { fxRateHkdToRmb }) };
  } catch {
    return c.json({ error: 'PLAN_INPUT_OUTDATED', message: '旧方案资料不完整，请重新测算后再对比' }, 400);
  }

  const scoreA = planA.calcResult.verdict.score;
  const scoreB = planB.calcResult.verdict.score;
  const winnerPlanId = scoreA === scoreB ? null : scoreA > scoreB ? planA.id : planB.id;

  let verdictTitle = winnerPlanId ? `「${winnerPlanId === planA.id ? planA.title : planB.title}」综合更优` : '两个方案势均力敌';
  let verdictSummary = `A 方案综合 ${scoreA} 分、B 方案 ${scoreB} 分；请结合自身对路线、材料与折腾成本的权重做最终选择。`;
  let generatedBy = 'deterministic-compare';

  if (appConfig.flags.hasDeepLlm) {
    try {
      const llm = await completeStructuredJson('deep', CompareVerdictSchema, [
        {
          role: 'system',
          content:
            '你是粤港澳大湾区双城决策顾问。请对比两个方案的测算结果，给出一句话裁决标题与 60–120 字裁决摘要。' +
            '必须尊重给出的数字，不要编造新数据。只输出 JSON：{ "verdictTitle": string, "verdictSummary": string }。',
        },
        {
          role: 'user',
          content: JSON.stringify({
            planA: { title: planA.title, scenario: planA.scenario, verdict: planA.calcResult.verdict, cost: planA.calcResult.costComparison },
            planB: { title: planB.title, scenario: planB.scenario, verdict: planB.calcResult.verdict, cost: planB.calcResult.costComparison },
          }),
        },
      ]);
      if (llm) {
        verdictTitle = llm.data.verdictTitle;
        verdictSummary = llm.data.verdictSummary;
        generatedBy = llm.model;
      }
    } catch {
      // keep deterministic verdict
    }
  }

  const response: PlanCompareResponse = {
    plans: [planA, planB],
    winnerPlanId,
    verdictTitle,
    verdictSummary,
    dimensions: deterministicCompare(planA, planB),
    generatedBy,
  };
  return c.json(response);
});
