import type {
  CostBarItem,
  PetCost,
  PetExtra,
  PetMaterial,
  PetPending,
  PetRedline,
  PetTouchpoint,
  RadarPoint,
  RecommendationItem,
  RuleAlert,
  StandardCalcResult,
} from '@baybridge/shared';
import type { RuleBook } from './policy/loader.js';
import { getPendingRules } from './policy/loader.js';
import { buildPolicyRefs } from './policy/引用.js';
import type { PetInput } from './input.js';
import { ROUTE_LABEL, destinationOf, isOutbound } from './input.js';
import { clamp } from './solver/date.js';
import type { TimelineSolution } from './solver/timeline.js';
import type { VerdictOutput } from './solver/verdict.js';

const HOTLINE_BY_PREFIX: Array<{ prefix: string; hotline: string }> = [
  { prefix: 'mo-', hotline: '853-8598 6816（澳门市政署）' },
  { prefix: 'hk-', hotline: '852-2868 0000（渔护署）' },
];

function hotlineFor(policyId: string): string {
  return HOTLINE_BY_PREFIX.find((h) => policyId.startsWith(h.prefix))?.hotline ?? '12360（海关热线）';
}

export function buildPending(input: PetInput, rules: RuleBook): PetPending[] {
  return getPendingRules(input.route).map((rule) => ({
    topic: rule.title,
    hotline: hotlineFor(rule.id),
    policyIds: [rule.id],
  }));
}

export function buildExtra(args: {
  input: PetInput;
  rules: RuleBook;
  timeline: TimelineSolution;
  materials: PetMaterial[];
  redlines: PetRedline[];
  pending: PetPending[];
  cost: PetCost;
  touchpoints: PetTouchpoint[];
}): PetExtra {
  const { input, rules, timeline, materials, redlines, pending, cost, touchpoints } = args;
  const outbound = isOutbound(input.route);

  return {
    route: input.route,
    asOf: rules.asOf as `${number}-${number}-${number}`,
    feasibility: {
      status: redlines.some((r) => r.severity === 'danger')
        ? 'blocked'
        : timeline.gapDays < 0 ||
            materials.some((m) => m.status !== 'have') || pending.length > 0 ||
            redlines.length > 0
          ? 'conditional'
          : 'feasible',
      earliestDate: timeline.earliestDate as `${number}-${number}-${number}`,
      gapDays: timeline.gapDays,
      anchor: timeline.anchor,
      reasons: timeline.reasons,
    },
    touchpoints,
    materials,
    redlines,
    pending,
    policyRefs: buildPolicyRefs(
      input.route,
      [...timeline.reasons, ...touchpoints, ...redlines, ...pending].flatMap((item) => item.policyIds)
    ),
    cost,
    assumptions: [
      '抗体报告出报告周期按 21 天规划（实际 2–4 周，C 级），不构成官方承诺',
      '工作日判断只排除周末；公众假期未纳入，需人工顺延',
      '澳门短期访客准照、6 个月 1 次限制仍待官方复核',
      '费用只含许可证、检疫与加签等确定性项目，机票、寄养与检测未计价',
      '澳门入境证书窗口按入港 7 天口径规划，官方未逐条公布；准照与检疫费未计入总额',
      '深圳烈性犬名录未接入，当前只校验香港禁运品种',
      outbound ? '回程按原路返回计算；经第三地中转需人工确认' : '本方向为单程入境，不含返程',
    ],
  };
}

function buildAlerts(redlines: PetRedline[], pending: PetPending[]): RuleAlert[] {
  const alerts: RuleAlert[] = redlines.map((r) => ({
    id: r.code,
    severity: r.severity,
    title: r.title,
    detail: r.detail,
    citationLabel: r.policyIds.join(' / '),
  }));
  for (const item of pending) {
    alerts.push({
      id: `pending-${item.policyIds[0]}`,
      severity: 'warning',
      title: `待核：${item.topic}`,
      detail: `官方口径未完全明确，请致电 ${item.hotline} 复核后再下结论。`,
      citationLabel: item.policyIds.join(' / '),
    });
  }
  return alerts;
}

function buildCostItems(cost: PetCost): CostBarItem[] {
  return cost.items.map((item) => ({
    label: item.label,
    baselineHkd: 0,
    crossBorderHkd: item.hkd,
  }));
}

function buildRadar(
  input: PetInput,
  timeline: TimelineSolution,
  materials: PetMaterial[],
  redlines: PetRedline[],
  cost: PetCost
): RadarPoint[] {
  const blocked = redlines.some((r) => r.severity === 'danger');
  const have = materials.filter((m) => m.status === 'have').length;
  const total = materials.length || 1;
  const timeScore = blocked ? 12 : timeline.gapDays < 0 ? clamp(58 + timeline.gapDays / 2, 10, 70) : 92;
  const returnScore =
    input.route === 'mainland-hk' ? 35 : input.route === 'mainland-macau' ? 62 : 86;
  const costScore = clamp(100 - cost.totalHkd / 200, 20, 95);

  return [
    { axis: '时间可行', baseline: clamp(timeScore - 10, 5, 90), crossBorder: Math.round(timeScore) },
    { axis: '材料完备', baseline: 48, crossBorder: Math.round((have / total) * 100) },
    { axis: '交通可控', baseline: 60, crossBorder: input.transport === 'land_self_drive' ? 82 : 58 },
    { axis: '回程确定', baseline: 55, crossBorder: returnScore },
    { axis: '成本可控', baseline: clamp(costScore - 12, 10, 90), crossBorder: Math.round(costScore) },
  ];
}

function buildRecommendations(
  input: PetInput,
  timeline: TimelineSolution,
  redlines: PetRedline[]
): RecommendationItem[] {
  const danger = redlines.filter((r) => r.severity === 'danger');
  if (danger.length > 0) {
    const items: RecommendationItem[] = [
      {
        id: 'alt-macau',
        name: '改去澳门',
        city: '深圳 / 珠海 ⇄ 澳门',
        tags: ['免 30 天隔离', '需抗体等待期'],
        highlight: input.route === 'mainland-hk' ? '同一天数、不同结局' : '换目的地重算',
        detail: '澳门 2026-06-12 起对内地猫狗免隔离，但抗体采血仍需满 90 天，口岸仅工作日 15:00–19:00。',
        meta: { action: 'switch-route' },
      },
      {
        id: 'alt-postpone',
        name: '改期',
        city: '原地',
        tags: [`最早 ${timeline.earliestDate}`],
        highlight: '不动方案，只动日期',
        detail: `按当前材料，最早可行日是 ${timeline.earliestDate}；把出发日挪到之后即可继续。`,
        meta: { action: 'postpone' },
      },
      {
        id: 'alt-board',
        name: '寄养 / 托付',
        city: '出发地',
        tags: ['本次不带', '合规'],
        highlight: '不冒险的默认选项',
        detail: '短途行程不带宠物，避免检疫与遣返成本；回程限制与禁养名单都不再适用。',
        meta: { action: 'board' },
      },
    ];
    return items;
  }

  return [
    {
      id: 'step-titer',
      name: timeline.anchor === 'titerSampledOn' ? '按采血日倒推' : '先完成抗体采血',
      city: '内地',
      tags: [`最早 ${timeline.earliestDate}`],
      highlight: '决定所有后续节点',
      detail: '采血须在狂犬首针 30 天后，且距出发 90–365 天；报告到手后立刻申请许可证或口岸预约。',
      meta: { action: 'plan' },
    },
    {
      id: 'step-booking',
      name: destinationOf(input.route) === 'macau' ? '约口岸检疫时段' : '订检疫位',
      city: destinationOf(input.route) === 'macau' ? '澳门' : '香港',
      tags: [destinationOf(input.route) === 'macau' ? '工作日 15:00–19:00' : '排队 3–5 个月'],
      highlight: '最容易撞窗口的一步',
      detail:
        destinationOf(input.route) === 'macau'
          ? '须提前至少 1 个工作日预约，公众假期不办理；周五到、周日回是唯一稳妥的两日叙事。'
          : '报告到手即递件排队，出发日要按检疫位而不是按机票来定。',
      meta: { action: 'book' },
    },
    {
      id: 'step-docs',
      name: '核对正本与一致性',
      city: '出发地',
      tags: ['芯片号 / 出生日期 / 品种'],
      highlight: '涂改即无效',
      detail: '证书、疫苗记录、抗体报告上的芯片号与出生日期必须完全一致；带一套复印件但只交正本。',
      meta: { action: 'check' },
    },
  ];
}

export function toCalcResult(args: {
  input: PetInput;
  rules: RuleBook;
  fxRateHkdToRmb: number;
  timeline: TimelineSolution;
  materials: PetMaterial[];
  redlines: PetRedline[];
  pending: PetPending[];
  cost: PetCost;
  verdict: VerdictOutput;
  extra: PetExtra;
}): StandardCalcResult {
  const { input, rules, fxRateHkdToRmb, timeline, materials, redlines, pending, cost, verdict, extra } = args;
  const have = materials.filter((m) => m.status === 'have').length;

  return {
    scenario: 'pet',
    computedAt: new Date().toISOString(),
    dataAsOf: rules.asOf,
    fxRateHkdToRmb,
    verdict: {
      level: verdict.level,
      headline: verdict.headline,
      summary: verdict.summary,
      score: verdict.score,
    },
    metrics: [
      {
        id: 'earliest-date',
        label: '最早可行日',
        value: timeline.earliestDate,
        subtext: `路线：${ROUTE_LABEL[input.route]}`,
        tone: 'neutral',
      },
      {
        id: 'gap-days',
        label: input.travelDate ? '距计划日' : '等待期',
        value: input.travelDate
          ? timeline.reasons.some((r) => r.code === 'PLAN_DATE_PAST')
            ? '日期已过'
            : timeline.gapDays >= 0
              ? `可出发（+${timeline.gapDays} 天）`
              : `还差 ${-timeline.gapDays} 天`
          : '未填计划日',
        subtext: input.travelDate ? `计划 ${input.travelDate}` : '填日期后可算窗口冲突',
        tone: timeline.gapDays < 0 ? 'danger' : timeline.gapDays > 0 ? 'positive' : 'neutral',
      },
      {
        id: 'materials',
        label: '材料齐全度',
        value: `${have}/${materials.length}`,
        subtext: `缺 ${materials.filter((m) => m.status === 'missing').length} 项、待核 ${materials.filter((m) => m.status === 'pending').length} 项`,
        tone: have === materials.length ? 'positive' : 'warning',
      },
      {
        id: 'party',
        label: '同行配置',
        value: `${input.petCount} 宠 / ${input.partySize} 人`,
        subtext: '回内地每人每次限 1 只',
        tone: input.partySize >= input.petCount ? 'positive' : 'danger',
      },
    ],
    costComparison: {
      unitLabel: '单次行程确定性费用 (HKD)',
      baselineLabel: '改期 / 寄养（未计价）',
      crossBorderLabel: '证件与检疫',
      baselineTotalHkd: 0,
      crossBorderTotalHkd: cost.totalHkd,
      netSavingHkd: 0,
      items: buildCostItems(cost),
    },
    radar: buildRadar(input, timeline, materials, redlines, cost),
    alerts: buildAlerts(redlines, pending),
    recommendations: buildRecommendations(input, timeline, redlines),
    extra: { pet: extra },
  };
}
