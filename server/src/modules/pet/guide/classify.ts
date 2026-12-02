import type { RouteId } from '@baybridge/shared';
import { lookupPolicy } from './lookup.js';
import type { Claim, ClaimVerdict, ClassifyContext, PolicyHit, Verdict } from './types.js';

const WEEKEND = /周六|周日|周末|星期六|星期日|礼拜六|礼拜日/;

function daysOf(claim: Claim): number | undefined {
  if (claim.value === undefined) return undefined;
  if (claim.unit === 'months') return claim.value * 30;
  if (claim.unit === 'years') return claim.value * 365;
  if (claim.unit === 'weeks') return claim.value * 7;
  return claim.value;
}

interface Outcome {
  verdict: Verdict;
  actual: string;
}

function compare(claim: Claim, hit: PolicyHit, route: RouteId): Outcome | null {
  const v = hit.value;

  if (claim.topic === 'quarantine_days') {
    const actual = typeof v['days'] === 'number' ? v['days'] : typeof v['quarantineDays'] === 'number' ? v['quarantineDays'] : undefined;
    const claimed = daysOf(claim);
    if (actual === undefined || claimed === undefined) return null;
    return { verdict: claimed === actual ? 'consistent' : 'contradicted', actual: `${actual} 天` };
  }

  if (claim.topic === 'prep_lead_time') {
    const required = typeof v['minDaysBefore'] === 'number' ? v['minDaysBefore'] : undefined;
    const claimed = daysOf(claim);
    if (required === undefined || claimed === undefined) return null;
    const actual = `采血距出境至少 ${required} 天`;
    if (claimed < required) return { verdict: 'contradicted', actual };
    if (claimed > required * 1.5) return { verdict: 'overgeneralized', actual };
    return { verdict: 'consistent', actual };
  }

  if (claim.topic === 'cert_window') {
    const required = typeof v['days'] === 'number' ? v['days'] : undefined;
    const claimed = daysOf(claim);
    if (required === undefined || claimed === undefined) return null;
    const actual = `证书须在 ${required} 天内签发`;
    if (claimed > required) return { verdict: 'contradicted', actual };
    return { verdict: 'consistent', actual };
  }

  if (claim.topic === 'chip_spec') {
    const digits = typeof v['digits'] === 'number' ? v['digits'] : undefined;
    if (digits === undefined || claim.value === undefined) return null;
    return {
      verdict: claim.value === digits ? 'consistent' : 'contradicted',
      actual: `${digits} 位纯数字、ISO 11784/11785`,
    };
  }

  if (claim.topic === 'titer_threshold') {
    const min = typeof v['minIuMl'] === 'number' ? v['minIuMl'] : undefined;
    if (min === undefined || claim.value === undefined) return null;
    return {
      verdict: claim.value >= min ? 'consistent' : 'contradicted',
      actual: `≥ ${min} IU/ml`,
    };
  }

  if (claim.topic === 'pet_limit') {
    const perPerson = typeof v['perPerson'] === 'number' ? v['perPerson'] : undefined;
    if (perPerson === undefined || claim.value === undefined) return null;
    return {
      verdict: claim.value <= perPerson ? 'consistent' : 'contradicted',
      actual: `每人每次 ${perPerson} 只`,
    };
  }

  if (claim.topic === 'port_hours') {
    if (route === 'mainland-macau' && WEEKEND.test(claim.asserted || claim.quote)) {
      return { verdict: 'contradicted', actual: '周一至周五 15:00–19:00，公众假期除外' };
    }
    const from = typeof v['from'] === 'string' ? v['from'] : undefined;
    const to = typeof v['to'] === 'string' ? v['to'] : undefined;
    if (from && to && claim.asserted.includes(from) && claim.asserted.includes(to)) {
      return { verdict: 'consistent', actual: `${from}–${to}` };
    }
    return null;
  }

  if (claim.topic === 'agency') {
    return { verdict: 'contradicted', actual: '不存在代带宠物过关的合法通道' };
  }

  return null;
}

function pending(claim: Claim, evidence: PolicyHit[], reason: string): ClaimVerdict {
  return {
    claim,
    verdict: 'pending',
    advice: `${reason}，请以官方最新公布为准`,
    evidence,
    confidence: 0.3,
  };
}

export function classifyClaim(
  claim: Claim,
  ctx: ClassifyContext,
  hitsOverride?: PolicyHit[]
): ClaimVerdict {
  const hits = hitsOverride ?? lookupPolicy(ctx.route, { topic: claim.topic, limit: 5 });
  const confirmed = hits.filter((h) => h.status === 'confirmed');
  const hit = confirmed[0];

  if (!hit) {
    return pending(claim, hits, hits.length > 0 ? '该主题暂无已确认结论' : '政策包未收录该主题');
  }

  const outcome = compare(claim, hit, ctx.route);
  if (!outcome) return pending(claim, [hit], '缺少可比对的数值');

  if (
    (outcome.verdict === 'contradicted' || outcome.verdict === 'overgeneralized') &&
    hit.effectiveFrom &&
    ctx.articleDate &&
    ctx.articleDate < hit.effectiveFrom
  ) {
    return {
      claim,
      verdict: 'outdated',
      actual: outcome.actual,
      advice: `该说法写于 ${hit.effectiveFrom} 之前；现行口径：${outcome.actual}`,
      evidence: [hit],
      confidence: 0.9,
    };
  }

  const confidence = hit.authorityLevel === 'A' ? 0.95 : hit.authorityLevel === 'B' ? 0.8 : 0.5;

  if (outcome.verdict === 'consistent') {
    return { claim, verdict: 'consistent', actual: outcome.actual, advice: `与政策一致：${outcome.actual}`, evidence: [hit], confidence };
  }
  if (outcome.verdict === 'overgeneralized') {
    return {
      claim,
      verdict: 'overgeneralized',
      actual: outcome.actual,
      advice: `这是更保守的要求，但政策口径是：${outcome.actual}`,
      evidence: [hit],
      confidence,
    };
  }
  return {
    claim,
    verdict: 'contradicted',
    actual: outcome.actual,
    advice: `正确说法：${outcome.actual}`,
    evidence: [hit],
    confidence,
  };
}

export const VERDICT_ORDER: Record<Verdict, number> = {
  contradicted: 0,
  outdated: 1,
  overgeneralized: 2,
  pending: 3,
  consistent: 4,
};

export function sortVerdicts(list: ClaimVerdict[]): ClaimVerdict[] {
  return [...list].sort((a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict]);
}
