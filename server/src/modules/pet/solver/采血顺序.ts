import type { PetInput } from '../input.js';
import type { RuleBook } from '../policy/loader.js';
import { diffDays } from './date.js';

/** 同一规则供红线、材料与时间线使用，避免三处判断不同。 */
export function titerOrderIssue(input: PetInput, rules: RuleBook): string | null {
  const sampled = input.titer.sampledOn;
  if (!sampled) return null;
  if (input.chip.implantedOn && input.chip.implantedOn > sampled) {
    return '抗体采血早于芯片植入，需核对记录并在有效芯片、疫苗条件下重新采血';
  }
  const firstShot = input.rabies.firstShotOn;
  if (input.chip.implantedOn && firstShot && input.chip.implantedOn > firstShot) {
    return '狂犬首针早于芯片植入，现有抗体记录与芯片无法按要求串联，请核对并重新安排接种和采血';
  }
  const minDays = rules.num('titer-window', 'minDaysAfterShot') ?? 30;
  if (firstShot && diffDays(sampled, firstShot) < minDays) {
    return `抗体采血须在狂犬首针满 ${minDays} 天后；当前采血记录不满足顺序，需核对或重新采血`;
  }
  return null;
}
