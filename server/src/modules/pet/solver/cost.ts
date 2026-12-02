import type { PetCost } from '@baybridge/shared';
import type { RuleBook } from '../policy/loader.js';
import type { PetInput } from '../input.js';

export function estimateCost(input: PetInput, rules: RuleBook): PetCost {
  const items: Array<{ label: string; hkd: number }> = [];

  if (input.route === 'mainland-hk') {
    const first = rules.num('hk-permit-fee', 'firstHkd') ?? 432;
    const additional = rules.num('hk-permit-fee', 'additionalHkd') ?? 102;
    items.push({ label: 'AF301 许可证', hkd: first + additional * (input.petCount - 1) });

    const perDay =
      input.species === 'dog'
        ? rules.num('hk-quarantine-fee', 'dogPerDay') ?? 90
        : rules.num('hk-quarantine-fee', 'catPerDay') ?? 46;
    const quarantineDays = rules.num('hk-quarantine-days', 'days') ?? 30;
    items.push({ label: `政府检疫 ${quarantineDays} 天（${input.petCount} 只）`, hkd: perDay * quarantineDays * input.petCount });
  }

  if (input.route === 'mainland-hk' || input.route === 'hk-mainland') {
    items.push({ label: '渔护署加签', hkd: rules.num('hk-endorsement', 'feeHkd') ?? 155 });
  }

  const totalHkd = items.reduce((sum, item) => sum + item.hkd, 0);
  return { totalHkd, items };
}
