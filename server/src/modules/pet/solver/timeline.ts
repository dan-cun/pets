import type { PetFeasibility, PetReason } from '@baybridge/shared';
import type { RuleBook } from '../policy/loader.js';
import type { PetInput } from '../input.js';
import { isOutbound } from '../input.js';
import { addDays, diffDays, maxIso } from './date.js';
import { titerOrderIssue } from './采血顺序.js';

export interface TimelineSolution {
  earliestDate: string;
  anchor: PetFeasibility['anchor'];
  gapDays: number;
  reasons: PetReason[];
}

/** 抗体报告出报告的规划缓冲：官方未承诺，按 2–4 周取中值。 */
export const REPORT_BUFFER_DAYS = 21;

export function solveTimeline(input: PetInput, rules: RuleBook, today: string): TimelineSolution {
  const reasons: PetReason[] = [];
  const candidates: string[] = [today];
  let anchor: PetFeasibility['anchor'] = 'none';

  if (isOutbound(input.route)) {
    const waitDays = rules.num('titer-window', 'minDaysBefore') ?? 90;
    const minAfterShot = rules.num('titer-window', 'minDaysAfterShot') ?? 30;
    const maxDays = rules.num('titer-window', 'maxDaysBefore') ?? 365;

    const titerThreshold = rules.num('titer-threshold', 'minIuMl') ?? 0.5;
    const titerInvalid =
      input.titer.sampledOn !== undefined &&
      input.titer.valueIuMl !== undefined &&
      input.titer.valueIuMl < titerThreshold;

    const orderIssue = titerOrderIssue(input, rules);
    if (input.titer.sampledOn && (titerInvalid || orderIssue)) {
      const readyForSample = maxIso([
        today,
        input.rabies.firstShotOn ? addDays(input.rabies.firstShotOn, minAfterShot) : addDays(today, minAfterShot),
        input.chip.implantedOn && input.rabies.firstShotOn && input.chip.implantedOn > input.rabies.firstShotOn
          ? addDays(maxIso([today, input.chip.implantedOn]), minAfterShot)
          : input.chip.implantedOn,
      ]);
      candidates.push(addDays(readyForSample, waitDays));
      reasons.push({
        code: 'TITER_INVALID',
        text: orderIssue ?? `抗体 ${input.titer.valueIuMl} IU/ml 低于 ${titerThreshold}，需补打加强针后重新采血并等待 ${waitDays} 天`,
        policyIds: orderIssue ? ['chip-before-vaccine', 'titer-window'] : ['titer-threshold', 'titer-window'],
      });
      if (titerInvalid) candidates.push(addDays(today, minAfterShot + waitDays));
    } else if (input.titer.sampledOn) {
      const sampled = input.titer.sampledOn;
      anchor = 'titerSampledOn';
      candidates.push(addDays(sampled, waitDays));
      reasons.push({
        code: 'ANCHOR_TITER',
        text: `以采血日 ${sampled} + ${waitDays} 天作为等待期主锚点`,
        policyIds: ['titer-window'],
      });

      if (input.route === 'mainland-hk') {
        const slotMonths =
          input.species === 'dog'
            ? rules.num('hk-quarantine-slot', 'dogMonths') ?? 3
            : rules.num('hk-quarantine-slot', 'catMonths') ?? 5;
        candidates.push(addDays(sampled, REPORT_BUFFER_DAYS + slotMonths * 30));
        reasons.push({
          code: 'HK_SLOT_QUEUE',
          text: `香港检疫位平均等 ${slotMonths} 个月，需在报告到手后立即排队`,
          policyIds: ['hk-quarantine-slot', 'titer-window'],
        });
      }

      if (input.travelDate) {
        const age = diffDays(input.travelDate, sampled);
        if (age > maxDays) {
          reasons.push({
            code: 'TITER_EXPIRED_HINT',
            text: `采血日距计划出发 ${age} 天，超过 ${maxDays} 天有效期，需重新采血`,
            policyIds: ['titer-window'],
          });
        }
      }
    } else {
      candidates.push(addDays(today, 120));
      reasons.push({
        code: 'NEED_TITER',
        text: '尚无抗体采血日：按「疫苗后 30 天 + 等待 90 天」的最短路径估算',
        policyIds: ['titer-window'],
      });
    }

    if (input.rabies.firstShotOn) {
      candidates.push(addDays(input.rabies.firstShotOn, minAfterShot));
    }
    if (input.rabies.latestShotOn) {
      const minDays = rules.num('rabies-validity', 'minDaysBefore') ?? 30;
      candidates.push(addDays(input.rabies.latestShotOn, minDays));
      const validUntil = addDays(input.rabies.latestShotOn, maxDays);
      if (validUntil < today) {
        candidates.push(addDays(today, minDays));
        reasons.push({
          code: 'VACCINE_BOOSTER',
          text: `疫苗已于 ${validUntil} 过期，需补打后再等 ${minDays} 天`,
          policyIds: ['rabies-validity'],
        });
      }
    }
  } else {
    reasons.push({
      code: 'INBOUND_NO_TITER',
      text: '回内地方向不要求抗体等待期，只看芯片、证书与现场检疫',
      policyIds: ['cn-entry-cert-window', 'cn-designated-no-quarantine'],
    });
  }

  let earliestDate = maxIso(candidates);
  if (earliestDate < today) earliestDate = today;

  if (input.travelDate && input.travelDate < today) {
    reasons.push({
      code: 'PLAN_DATE_PAST',
      text: `计划出发日 ${input.travelDate} 早于今天 ${today}，等待期结论不适用`,
      policyIds: [],
    });
  }

  const gapDays = input.travelDate ? diffDays(input.travelDate, earliestDate) : 0;

  return { earliestDate, anchor, gapDays, reasons };
}
