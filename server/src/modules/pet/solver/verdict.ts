import type { PetCost, PetMaterial, PetRedline, StandardCalcResult } from '@baybridge/shared';
import type { RuleBook } from '../policy/loader.js';
import type { PetInput } from '../input.js';
import { ROUTE_LABEL, destinationOf, isOutbound } from '../input.js';
import { clamp } from './date.js';
import type { TimelineSolution } from './timeline.js';

export interface VerdictOutput {
  level: StandardCalcResult['verdict']['level'];
  headline: string;
  summary: string;
  score: number;
}

function alternatives(input: PetInput, danger: PetRedline[]): string {
  const codes = new Set(danger.map((r) => r.code));
  if (codes.has('HK_TRIP_BLOCKED')) return '改去澳门 / 改期 / 寄养';
  if (codes.has('MO_WEEKEND_ARRIVAL')) return '改到周五或周一 / 寄养 / 改期';
  if (codes.has('PARTY_TOO_SMALL')) return '增加同行人数 / 分批走 / 寄养';
  if (codes.has('BANNED_BREED')) return '改走商业进口 / 寄养 / 换目的地';
  if (isOutbound(input.route)) return '改期 / 寄养 / 改去澳门';
  return '改期 / 寄养 / 商业进口';
}

export function buildVerdict(
  input: PetInput,
  rules: RuleBook,
  timeline: TimelineSolution,
  redlines: PetRedline[],
  materials: PetMaterial[],
  cost: PetCost
): VerdictOutput {
  const danger = redlines.filter((r) => r.severity === 'danger');
  const warnings = redlines.filter((r) => r.severity === 'warning');
  const blockingMaterials = materials.filter((m) => m.status === 'missing' || m.status === 'expired');
  const haveCount = materials.filter((m) => m.status === 'have').length;
  const pendingCount = materials.filter((m) => m.status === 'pending').length;

  let score = 100 - danger.length * 30 - warnings.length * 8 - blockingMaterials.length * 5 - pendingCount * 3;
  if (timeline.gapDays < 0) score -= Math.min(20, Math.ceil(-timeline.gapDays / 7) * 2);
  score = clamp(Math.round(score), 0, 100);

  let level: VerdictOutput['level'];
  let headline: string;
  const planDatePast = timeline.reasons.some((r) => r.code === 'PLAN_DATE_PAST');
  if (danger.length > 0) {
    level = 'not_recommended';
    headline = `${danger[0]!.title} · 替代：${alternatives(input, danger)}`;
  } else if (planDatePast) {
    level = 'caution';
    headline = '计划出发日已过 · 请重新选择日期';
  } else if (timeline.gapDays < 0) {
    level = 'caution';
    headline = `还差 ${-timeline.gapDays} 天 · ${timeline.earliestDate} 之后才能走`;
  } else if (blockingMaterials.length > 0) {
    level = 'caution';
    headline = `条件可行 · 材料还缺 ${blockingMaterials.length} 项`;
  } else if (pendingCount > 0) {
    level = 'caution';
    headline = `时间条件满足 · ${pendingCount} 项材料仍待核实`;
  } else if (warnings.length > 0) {
    level = 'caution';
    headline = `条件可行 · 有 ${warnings.length} 项需复核`;
  } else {
    level = 'recommended';
    headline = `条件可行 · 最早 ${timeline.earliestDate} 出发`;
  }

  const dest = destinationOf(input.route);
  const routeNote =
    dest === 'macau'
      ? '澳门口岸检疫仅周一至周五 15:00–19:00。'
      : dest === 'hk'
        ? `香港入境后须 ${rules.num('hk-quarantine-days', 'days') ?? 30} 天检疫。`
        : '港澳属指定地区，芯片与现场检疫合格即免隔离，每人限 1 只。';

  const summary =
    `${ROUTE_LABEL[input.route]}：${input.petCount} 只${input.species === 'dog' ? '犬' : '猫'}、` +
    `${input.partySize} 人同行；最早可行日 ${timeline.earliestDate}；` +
    `材料 ${haveCount}/${materials.length} 项已具备；确定性费用约 HK$${cost.totalHkd.toLocaleString()}。${routeNote}`;

  return { level, headline, summary, score };
}
