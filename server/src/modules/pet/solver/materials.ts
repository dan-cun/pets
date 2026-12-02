import type { PetMaterial } from '@baybridge/shared';
import type { RuleBook } from '../policy/loader.js';
import type { PetInput } from '../input.js';
import { destinationOf, isOutbound } from '../input.js';
import { addDays, diffDays } from './date.js';
import { titerOrderIssue } from './采血顺序.js';

export function buildMaterials(input: PetInput, rules: RuleBook, today: string): PetMaterial[] {
  const dest = destinationOf(input.route);
  const outbound = isOutbound(input.route);
  const digits = rules.num('chip-standard', 'digits') ?? 15;
  const maxTiterDays = rules.num('titer-window', 'maxDaysBefore') ?? 365;
  const items: PetMaterial[] = [];

  const chipId = input.chip.id?.replace(/\s+/g, '');
  const chipFormatOk = Boolean(chipId && /^\d+$/.test(chipId) && chipId.length === digits);
  items.push({
    id: 'chip-scan',
    label: '芯片扫描记录',
    status: !chipId ? 'missing' : chipFormatOk && input.chip.standard !== 'unknown' ? 'have' : 'pending',
    note: !chipId
      ? '尚未填写芯片号：先确认已植入 ISO 11784/11785 芯片并记录 15 位号码'
      : input.chip.readOk === false
        ? '读写器读不到芯片，先补扫再安排行程'
        : `需 ${digits} 位数字、ISO 11784/11785，出发前用两台读写器各扫一次`,
  });

  const latest = input.rabies.latestShotOn;
  const rabiesExpired = latest ? diffDays(today, latest) > (rules.num('rabies-validity', 'maxDaysBefore') ?? 365) : false;
  items.push({
    id: 'rabies-record',
    label: '狂犬疫苗记录',
    status: !latest ? 'missing' : rabiesExpired ? 'expired' : 'have',
    due: latest ? addDays(latest, rules.num('rabies-validity', 'maxDaysBefore') ?? 365) : undefined,
    note: '记录须含芯片号、植入日期、出生日期、性别',
  });

  if (outbound) {
    const sampled = input.titer.sampledOn;
    const threshold = rules.num('titer-threshold', 'minIuMl') ?? 0.5;
    const valueOk = input.titer.valueIuMl !== undefined && input.titer.valueIuMl >= threshold;
    const expired = sampled ? diffDays(today, sampled) > maxTiterDays : false;
    const orderIssue = titerOrderIssue(input, rules);
    items.push({
      id: 'titer-report',
      label: '抗体检测报告',
      status: !sampled || orderIssue ? 'missing' : expired ? 'expired' : valueOk ? 'have' : 'missing',
      due: sampled ? addDays(sampled, maxTiterDays) : undefined,
      note: orderIssue ?? (!sampled
        ? `需 FAVN/RFFIT 采血报告，滴度 ≥${threshold} IU/ml`
        : !valueOk
          ? `实测 ${input.titer.valueIuMl} IU/ml 低于 ${threshold}，需补打加强针后重新采血并再等 90 天`
          : `FAVN/RFFIT、≥${threshold} IU/ml，报告写明采血日与芯片号`),
    });
  }

  items.push({
    id: 'vaccines',
    label: '全面免疫记录',
    status: input.vaccinesUpToDate === true ? 'have' : input.vaccinesUpToDate === false ? 'missing' : 'pending',
    note: '离境前 ≥14 天且 ≤1 年；狗三针、猫两针',
  });

  const certDays =
    dest === 'hk' ? rules.num('hk-entry-cert-window', 'days') ?? 7
      : dest === 'macau' ? rules.num('mo-entry-cert-window', 'days') ?? 7
        : rules.num('cn-entry-cert-window', 'days') ?? 14;
  const certFrom = input.travelDate ? addDays(input.travelDate, -certDays) : undefined;
  const inCertWindow = Boolean(certFrom && input.travelDate && today >= certFrom && today <= input.travelDate);
  items.push({
    id: 'health-cert',
    label: '动物卫生证书',
    status: input.travelDate ? (inCertWindow ? 'pending' : 'missing') : 'pending',
    due: certFrom,
    note:
      dest === 'hk'
        ? `离境前 ${certDays} 天内签发，政府兽医签章或注册兽医签发后加签`
        : dest === 'macau'
          ? `离境前 ${certDays} 天内签发（B 级规划口径，待官方确认）`
          : `入境前 ${certDays} 天内临床检查并签发，需官方签发或加签`,
  });

  if (dest === 'hk') {
    items.push({
      id: 'entry-permit',
      label: 'AF301 许可证 + PC100 检疫位',
      status: 'missing',
      note: '许可证 3–5 个工作日；检疫位狗约等 3 个月、猫约 5 个月',
    });
  } else if (dest === 'macau') {
    items.push({
      id: 'entry-permit',
      label: '澳门市政署进口准照',
      status: 'pending',
      note: '短期访客是否需事前准照待核，致电 853-8598 6816',
    });
  }

  if (dest === 'macau' && input.transport === 'land_self_drive') {
    items.push({
      id: 'port-booking',
      label: '口岸检疫预约',
      status: 'pending',
      note: '仅周一至周五 15:00–19:00，须提前至少 1 个工作日预约',
    });
  }

  if (outbound) {
    items.push({
      id: 'return-cert',
      label: '回程方证书',
      status: dest === 'macau' ? 'pending' : 'missing',
      note:
        dest === 'hk'
          ? '香港注册兽医 14 天内出证 + 渔护署加签 1 个工作日（HK$155）'
          : '澳门市政署出境证书名称与时效待核',
    });
  } else if (input.route === 'hk-mainland') {
    items.push(
      { id: 'hk-exit-cert', label: '香港注册兽医健康证书', status: 'missing', note: '需在港办理，入境前 14 天内出具' },
      { id: 'hk-endorsement', label: '渔护署证书加签', status: 'missing', note: '预留 1 个工作日，HK$155；与入境证书配套办理' }
    );
  } else {
    items.push({ id: 'mo-exit-cert', label: '澳门市政署出境证书', status: 'pending', note: '证书名称与时效待核，请致电 853-8598 6816 确认' });
  }

  return items;
}
