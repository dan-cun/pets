import type { PetRedline } from '@baybridge/shared';
import type { RuleBook } from '../policy/loader.js';
import type { PetInput } from '../input.js';
import { destinationOf, isOutbound } from '../input.js';
import { diffDays, isWeekend } from './date.js';
import { titerOrderIssue } from './采血顺序.js';

function hit(code: string, title: string, detail: string, policyIds: string[]): PetRedline {
  return { code, severity: 'danger', title, detail, policyIds };
}

function warn(code: string, title: string, detail: string, policyIds: string[]): PetRedline {
  return { code, severity: 'warning', title, detail, policyIds };
}

export function screenRedlines(input: PetInput, rules: RuleBook, today: string): PetRedline[] {
  const out: PetRedline[] = [];
  const dest = destinationOf(input.route);

  if (input.travelDate && input.travelDate < today) {
    out.push(
      warn(
        'PLAN_DATE_PAST',
        '计划出发日已过去',
        `计划日 ${input.travelDate} 早于今天 ${today}，请改选出发日后再判断等待期与证书窗口。`,
        []
      )
    );
  }

  const digits = rules.num('chip-standard', 'digits') ?? 15;
  const chipId = input.chip.id?.replace(/\s+/g, '');
  if (chipId && (!/^\d+$/.test(chipId) || chipId.length !== digits)) {
    out.push(
      hit(
        'CHIP_FORMAT',
        '芯片号不是标准的 15 位数字',
        `当前读到「${chipId}」。内地要求 ISO 11784/11785 的 15 位纯数字芯片，不合规会被要求自备读写器，读不到即可能遣返。`,
        ['chip-standard']
      )
    );
  }
  if (input.chip.readOk === false) {
    out.push(
      hit(
        'CHIP_UNREADABLE',
        '芯片读不出来',
        '现场读不到芯片且无法提供读写器，可能被拒绝入境。出发前务必用两台读写器各扫一次。',
        ['chip-standard']
      )
    );
  }
  if (!chipId) {
    out.push(
      warn(
        'CHIP_MISSING',
        '未填写芯片号',
        '芯片号是疫苗记录、抗体报告与证书的串联主键；未录入前无法判断材料是否一致。',
        ['chip-standard']
      )
    );
  } else if (input.chip.standard === 'unknown' && !out.some((x) => x.code === 'CHIP_FORMAT')) {
    out.push(
      warn(
        'CHIP_UNVERIFIED',
        '芯片制式未确认',
        '请核对是否为 ISO 11784/11785，并确认 15 位数字可读。未确认前按「待补录」处理。',
        ['chip-standard']
      )
    );
  }

  if (input.chip.implantedOn && input.rabies.firstShotOn && input.chip.implantedOn > input.rabies.firstShotOn) {
    out.push(
      hit(
        'ORDER_CHIP_AFTER_VACCINE',
        '芯片晚于首针疫苗',
        '正确顺序是「植入芯片 → 打狂犬疫苗 → 采血」。先打针后植芯片，疫苗记录与抗体报告可能整体作废。',
        ['chip-before-vaccine']
      )
    );
  }

  const titerIssue = isOutbound(input.route) ? titerOrderIssue(input, rules) : null;
  if (titerIssue) {
    out.push(hit('TITER_ORDER_INVALID', '抗体采血顺序不符合要求', titerIssue, ['chip-before-vaccine', 'titer-window']));
  }

  if (input.partySize < input.petCount) {
    out.push(
      hit(
        'PARTY_TOO_SMALL',
        '回程人数不足',
        `回内地每人每次限带 1 只，当前 ${input.petCount} 只宠、${input.partySize} 人同行，至少需要 ${input.petCount} 人分开携带。`,
        ['cn-entry-limit']
      )
    );
  }

  if (input.pregnantWeeks !== undefined && input.pregnantWeeks > (rules.num('pregnancy', 'maxPregnantWeeks') ?? 4)) {
    out.push(
      hit(
        'PREGNANT',
        '怀孕超过 4 周',
        '怀孕超过 4 周的猫狗禁止进口，请等生产并完成疫苗后再安排。',
        ['pregnancy']
      )
    );
  }

  if (input.ageDays !== undefined && input.ageDays < (rules.num('min-age', 'minAgeDays') ?? 90)) {
    out.push(
      hit(
        'TOO_YOUNG',
        '未满 90 日龄',
        `当前约 ${input.ageDays} 日龄。未满 90 日龄不能完成狂犬首针，也就无法进入等待期。`,
        ['min-age']
      )
    );
  }

  if (input.breed) {
    const banned = rules.list('hk-banned-breeds', 'breeds') ?? [];
    const normalized = input.breed.replace(/\s+/g, '');
    const matched = banned.find((keyword) => normalized.includes(keyword));
    if (matched) {
      out.push(
        hit(
          'BANNED_BREED',
          `品种命中禁运名单：${matched}`,
          '香港禁运四类格斗犬及其混种；出发地还有本地烈性犬名录，需两张表都核对。',
          ['hk-banned-breeds']
        )
      );
    }
  }

  if (input.route === 'mainland-hk' && input.purpose === 'trip') {
    const quarantineDays = rules.num('hk-quarantine-days', 'days') ?? 30;
    out.push(
      hit(
        'HK_TRIP_BLOCKED',
        '香港短途行程无法覆盖检疫期',
        `当前按回程不超过 ${quarantineDays} 天的短途行程判断；入境须至少 ${quarantineDays} 天检疫并等候检疫位，需改为长住或另排行程。`,
        ['hk-quarantine-days']
      )
    );
  }

  if (
    dest === 'macau' &&
    input.transport === 'land_self_drive' &&
    input.travelDate &&
    isWeekend(input.travelDate)
  ) {
    out.push(
      hit(
        'MO_WEEKEND_ARRIVAL',
        '澳门周六/周日到不了检疫台',
        '澳门陆路口岸活动物检疫只在周一至周五 15:00–19:00 办理，公众假期除外。改成「周五 15:00–19:00 前到」或「周一去、周二回」。',
        ['mo-port-window']
      )
    );
  }

  if (isOutbound(input.route) && input.titer.sampledOn && input.travelDate) {
    const maxDays = rules.num('titer-window', 'maxDaysBefore') ?? 365;
    const age = diffDays(input.travelDate, input.titer.sampledOn);
    if (age > maxDays) {
      out.push(
        hit(
          'TITER_EXPIRED',
          '抗体报告已过期',
          `采血日距出发已 ${age} 天，超过 ${maxDays} 天上限，需要重新采血并再等 90 天。`,
          ['titer-window']
        )
      );
    }
  }

  if (isOutbound(input.route) && input.titer.sampledOn && input.titer.valueIuMl !== undefined) {
    const threshold = rules.num('titer-threshold', 'minIuMl') ?? 0.5;
    if (input.titer.valueIuMl < threshold) {
      out.push(
        warn(
          'TITER_BELOW_THRESHOLD',
          `抗体滴度不足 ${threshold} IU/ml`,
          `实测 ${input.titer.valueIuMl} IU/ml 未达标：需补打加强针、重新采血，并从重新采血日起再等 90 天。`,
          ['titer-threshold', 'titer-window']
        )
      );
    }
  }

  if (isOutbound(input.route) && input.travelDate && input.rabies.latestShotOn) {
    const minDays = rules.num('rabies-validity', 'minDaysBefore') ?? 30;
    const maxDays = rules.num('rabies-validity', 'maxDaysBefore') ?? 365;
    const gap = diffDays(input.travelDate, input.rabies.latestShotOn);
    if (gap < 0) {
      out.push(
        warn(
          'RABIES_AFTER_TRAVEL',
          '最近一针晚于计划出发日',
          `最近一针 ${input.rabies.latestShotOn} 在出发日 ${input.travelDate} 之后，请核对疫苗记录或调整出发日。`,
          ['rabies-validity']
        )
      );
    } else if (gap < minDays) {
      out.push(
        warn(
          'RABIES_TOO_RECENT',
          '狂犬疫苗距出发不足 30 天',
          `最近一针在出发前 ${gap} 天，需满 ${minDays} 天才符合要求，建议顺延出发日。`,
          ['rabies-validity']
        )
      );
    } else if (gap > maxDays) {
      out.push(
        warn(
          'RABIES_TOO_OLD',
          '狂犬疫苗已超过 1 年',
          '出发前需补打一针，并重新计算 30 天间隔；抗体报告若仍在有效期内可保留。',
          ['rabies-validity']
        )
      );
    }
  }

  return out;
}
