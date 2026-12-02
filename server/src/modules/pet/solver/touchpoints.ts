import type { PetTouchpoint } from '@baybridge/shared';
import type { RuleBook } from '../policy/loader.js';
import type { PetInput } from '../input.js';
import { destinationOf } from '../input.js';
import { addDays } from './date.js';
import type { TimelineSolution } from './timeline.js';

function windowAround(anchor: string, days: number): { from: string; to: string } {
  return { from: addDays(anchor, -days), to: anchor };
}

export function buildTouchpoints(input: PetInput, rules: RuleBook, timeline: TimelineSolution): PetTouchpoint[] {
  const dest = destinationOf(input.route);
  const anchor = input.travelDate ?? timeline.earliestDate;
  const out: PetTouchpoint[] = [];

  if (input.route === 'mainland-macau') {
    out.push({
      seq: 1,
      title: '内地出境：动物卫生证书 + 申报',
      window: windowAround(anchor, rules.num('mo-entry-cert-window', 'days') ?? 7),
      docs: ['动物卫生证书', '狂犬疫苗记录', '抗体报告', '芯片扫描记录'],
      place: '深圳 / 珠海口岸海关',
      policyIds: ['mo-entry-cert-window', 'chip-standard'],
    });
    out.push({
      seq: 2,
      title: '澳门入境：市政署兽医现场检疫',
      window: null,
      docs: ['进口准照（待核）', '抗体报告', '卫生证书', '芯片读取'],
      place: '关闸 / 横琴等陆路口岸（仅工作日 15:00–19:00）',
      policyIds: ['mo-port-window', 'mo-permit', 'mo-quarantine-free'],
      pending: true,
    });
    out.push({
      seq: 3,
      title: '澳门出境：市政署官方证书',
      window: null,
      docs: ['市政署出境证书', '疫苗接种记录'],
      place: '澳门市政署',
      policyIds: ['mo-exit-cert'],
      pending: true,
    });
    out.push({
      seq: 4,
      title: '内地入境：芯片读取 + 临床检查',
      window: windowAround(anchor, 14),
      docs: ['入境宠物信息登记表', '芯片读取', '现场检疫'],
      place: '深圳 / 珠海口岸海关',
      policyIds: ['cn-entry-limit', 'cn-designated-no-quarantine'],
    });
    return out;
  }

  if (input.route === 'mainland-hk') {
    const quarantineDays = rules.num('hk-quarantine-days', 'days') ?? 30;
    const perDay =
      input.species === 'dog'
        ? rules.num('hk-quarantine-fee', 'dogPerDay') ?? 90
        : rules.num('hk-quarantine-fee', 'catPerDay') ?? 46;
    out.push({
      seq: 1,
      title: '内地出境：动物卫生证书 + 申报',
      window: windowAround(anchor, 7),
      docs: ['动物卫生证书', '狂犬疫苗记录', '抗体报告', 'AF301 许可证'],
      place: '内地口岸海关',
      policyIds: ['hk-entry-cert-window', 'hk-permit-fee'],
    });
    out.push({
      seq: 2,
      title: `香港入境：${quarantineDays} 天检疫`,
      window: null,
      docs: ['AF301 许可证', 'PC100 检疫位', '芯片读取', '抵港前 24 小时通知'],
      place: 'AFCD 动物管理中心 / 持牌检疫中心',
      feeHkd: perDay * quarantineDays,
      policyIds: ['hk-quarantine-days', 'hk-quarantine-slot', 'hk-notice-hours'],
    });
    out.push({
      seq: 3,
      title: '香港出境：注册兽医证书 + 渔护署加签',
      window: windowAround(anchor, 14),
      docs: ['注册兽医健康证书', '渔护署加签', '狗牌（如适用）'],
      place: '香港注册兽医诊所 + 渔护署',
      feeHkd: rules.num('hk-endorsement', 'feeHkd') ?? 155,
      policyIds: ['hk-endorsement', 'hk-exit-cert-window'],
    });
    out.push({
      seq: 4,
      title: '内地入境：芯片读取 + 临床检查',
      window: windowAround(anchor, 14),
      docs: ['入境宠物信息登记表', '芯片读取', '现场检疫'],
      place: '深圳 / 珠海口岸海关',
      policyIds: ['cn-entry-limit', 'cn-designated-no-quarantine'],
    });
    return out;
  }

  const isHk = dest === 'mainland' && input.route === 'hk-mainland';
  out.push({
    seq: 1,
    title: isHk ? '香港出境：注册兽医证书 + 渔护署加签' : '澳门出境：市政署官方证书',
    window: isHk ? windowAround(anchor, 14) : null,
    docs: isHk ? ['注册兽医健康证书', '渔护署加签'] : ['市政署出境证书'],
    place: isHk ? '香港注册兽医诊所 + 渔护署' : '澳门市政署',
    feeHkd: isHk ? rules.num('hk-endorsement', 'feeHkd') ?? 155 : undefined,
    policyIds: isHk ? ['hk-exit-cert-window', 'hk-endorsement'] : ['mo-exit-cert'],
    pending: !isHk,
  });
  out.push({
    seq: 2,
    title: '内地入境：芯片读取 + 临床检查',
    window: windowAround(anchor, 14),
    docs: ['入境宠物信息登记表', '芯片读取', '现场检疫'],
    place: '深圳 / 珠海口岸海关',
    policyIds: ['cn-entry-limit', 'cn-designated-no-quarantine'],
  });
  return out;
}
