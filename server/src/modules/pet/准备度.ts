import {
  PetReadinessResponseSchema, readinessQuestions,
  type PetReadinessRequest, type PetReadinessResponse,
} from '@baybridge/shared';
import { makeRuleBook } from './policy/loader.js';
import { screenRedlines } from './solver/redline.js';
import { diffDays } from './solver/date.js';
import { titerOrderIssue } from './solver/采血顺序.js';

/** 固定问卷只使用确定性政策规则；分数是自报准备进度，不是通过概率。 */
export function assessReadiness(req: PetReadinessRequest, today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date())): PetReadinessResponse {
  const { input, answers, documentDates } = req;
  const rules = makeRuleBook(input.route);
  const questions = readinessQuestions(input);
  const outbound = input.route === 'mainland-hk' || input.route === 'mainland-macau';
  const travel = answers.trip === 'yes' ? input.travelDate : undefined;
  type Item = PetReadinessResponse['items'][number];
  const item = (id: string, label: string, status: Item['status'], detail: string): Item => ({ id, label, status, detail });
  const dated = (id: 'healthCert'): Item['status'] => {
    const date = documentDates[id];
    if (!date || !travel) return 'unknown';
    const ruleId = input.route === 'mainland-hk' ? 'hk-entry-cert-window'
      : input.route === 'mainland-macau' ? 'mo-entry-cert-window'
        : 'cn-entry-cert-window';
    if (date > today || date > travel) return 'missing';
    if (rules.get(ruleId)?.status !== 'confirmed') return 'pending';
    const days = rules.num(ruleId, 'days');
    if (days === undefined) return 'pending';
    return diffDays(travel, date) <= days ? 'ready' : 'missing';
  };
  const items = questions.map((q): Item => {
    const answer = answers[q.id];
    if (!answer || answer === 'unknown') return item(q.id, q.label, 'unknown', '尚未确认，请补充或核实这项资料。');
    if (answer === 'no') return item(q.id, q.label, 'missing', '尚未完成，请按目的地要求安排办理。');
    let status: Item['status'] = 'ready';
    let detail = '根据你填写的信息已准备；尚未核验原始材料。';
    if (q.id === 'trip') {
      status = !input.travelDate ? 'unknown' : input.travelDate < today ? 'missing' : 'ready';
      detail = status === 'unknown' ? '请填写计划出发日。' : status === 'missing' ? '出发日已过去，请重新选择。' : '本次行程资料已由你确认。';
    } else if (q.id === 'chip') {
      const chip = input.chip;
      status = !chip.id || !chip.implantedOn || chip.standard === 'unknown' || chip.readOk === undefined ? 'unknown'
        : !/^\d{15}$/.test(chip.id.replace(/\s/g, '')) || chip.standard !== 'iso11784_11785' || !chip.readOk || chip.implantedOn > today ? 'missing' : 'ready';
      detail = status === 'unknown' ? '请补齐芯片号、植入日、制式及可读状态。' : status === 'missing' ? '请先处理芯片格式、制式、读取或植入日期问题。' : detail;
    } else if (q.id === 'rabies') {
      const { firstShotOn: first, latestShotOn: latest } = input.rabies;
      status = !first || !latest || !travel || answers.chip !== 'yes' || !input.chip.implantedOn ? 'unknown'
        : first > latest || latest > today || input.chip.implantedOn > first || diffDays(travel, latest) > (rules.num('rabies-validity', 'maxDaysBefore') ?? 365)
          || diffDays(travel, latest) < (outbound ? rules.num('rabies-validity', 'minDaysBefore') ?? 30 : 0) ? 'missing' : 'ready';
      detail = status === 'unknown' ? '请补齐已确认的芯片、首次及最近接种日期和出发日。' : status === 'missing' ? '疫苗顺序、日期或出发时有效期不符合当前规则。' : detail;
    } else if (q.id === 'titer') {
      const { sampledOn: sampled, valueIuMl: value, lab } = input.titer;
      status = !sampled || value === undefined || !lab || !travel || !input.rabies.firstShotOn || !input.chip.implantedOn || answers.rabies !== 'yes' || answers.chip !== 'yes' ? 'unknown'
        : sampled > today || value < (rules.num('titer-threshold', 'minIuMl') ?? 0.5) || !!titerOrderIssue(input, rules)
          || diffDays(travel, sampled) < (rules.num('titer-window', 'minDaysBefore') ?? 90)
          || diffDays(travel, sampled) > (rules.num('titer-window', 'maxDaysBefore') ?? 365) ? 'missing' : 'ready';
      detail = status === 'unknown' ? '请补齐报告及接种、芯片和行程信息。' : status === 'missing' ? '报告数值、采血顺序、等待期或有效期不符合当前规则。' : '报告数值及时间符合已载入规则；实验室资质与原件仍需人工核实。';
    } else if (q.id === 'vaccines') {
      const vaccinatedOn = documentDates.vaccines;
      status = !vaccinatedOn || !travel ? 'unknown'
        : vaccinatedOn > today || diffDays(travel, vaccinatedOn) < (rules.num('vaccines-up-to-date', 'minDaysBefore') ?? 14) || diffDays(travel, vaccinatedOn) > (rules.num('vaccines-up-to-date', 'maxDaysBefore') ?? 365) ? 'missing' : 'ready';
      detail = status === 'unknown' ? '请填写全面免疫记录日期和已确认的出发日。' : status === 'missing' ? '全面免疫记录不在本次行程的14天至1年窗口内。' : '已核对自报免疫项目与日期，原始接种记录仍需出发前复核。';
    } else if (q.id === 'healthCert') {
      status = dated(q.id);
      detail = status === 'unknown' ? '请填写本次证书签发日和已确认的出发日。' : status === 'missing' ? '证书尚未签发或不在本次行程的有效窗口内。' : status === 'pending' ? '当前政策包尚不能确认这项证书口径，请向主管部门核实。' : detail;
      if (input.route === 'macau-mainland' && status === 'ready') { status = 'pending'; detail = '澳门出境证书名称与时效尚待官方核实。'; }
    } else if (q.id === 'health') {
      status = input.ageDays === undefined || input.pregnantWeeks === undefined || (input.route === 'mainland-hk' && input.species === 'dog' && !input.breed?.trim()) ? 'unknown'
        : input.ageDays < (rules.num('min-age', 'minAgeDays') ?? 90) || input.pregnantWeeks > (rules.num('pregnancy', 'maxPregnantWeeks') ?? 4)
          || (input.route === 'mainland-hk' && input.species === 'dog' && (rules.list('hk-banned-breeds', 'breeds') ?? []).some((b) => input.breed?.includes(b))) ? 'missing' : 'ready';
      detail = status === 'unknown' ? '请填写年龄、怀孕周数（未怀孕填0）；犬还需填写品种。' : status === 'missing' ? '年龄、怀孕情况或品种命中当前限制，请先核实。' : '已按当前规则核对自报信息；本地烈性犬完整名录与个体健康情况仍须人工确认。';
    } else if (q.id === 'permit' && input.route === 'mainland-macau') {
      status = 'pending'; detail = '澳门准照适用条件仍待官方确认，不因自报完成而自动判定满足。';
    }
    return item(q.id, q.label, status, detail);
  });

  // 未确认的预填数据不参与红线判定；保留明确填写造成的矛盾。
  const verifiedInput = {
    ...input,
    travelDate: travel,
    chip: answers.chip === 'yes' ? input.chip : { standard: 'unknown' as const },
    rabies: answers.rabies === 'yes' ? input.rabies : {},
    titer: answers.titer === 'yes' ? input.titer : {},
    ageDays: answers.health === 'yes' ? input.ageDays : undefined,
    pregnantWeeks: answers.health === 'yes' ? input.pregnantWeeks : undefined,
    breed: answers.health === 'yes' && input.species === 'dog' ? input.breed : undefined,
  };
  const blockers = screenRedlines(verifiedInput, rules, today)
    .filter((r) => r.severity === 'danger')
    .filter((r) => r.code !== 'PARTY_TOO_SMALL' || !outbound)
    .filter((r) => r.code !== 'BANNED_BREED' || input.route === 'mainland-hk')
    .filter((r) => !['PARTY_TOO_SMALL', 'HK_TRIP_BLOCKED'].includes(r.code) || answers.trip === 'yes')
    .map(({ code, title, detail }) => ({ code, title, detail }));
  for (const i of items.filter((i) => i.status === 'missing' && answers[i.id as keyof typeof answers] === 'yes')) {
    blockers.push({ code: `READINESS_${i.id.toUpperCase()}`, title: i.label, detail: i.detail });
  }
  const answered = questions.filter((q) => answers[q.id] !== undefined).length;
  const count = (status: Item['status']) => items.filter((i) => i.status === status).length;
  const unknown = count('unknown');
  const multiPet = input.petCount > 1;
  const assessmentStatus = answered === 0 ? 'not_assessed' : unknown > 0 || multiPet ? 'insufficient_information' : 'assessed';
  const ready = count('ready');
  return PetReadinessResponseSchema.parse({
    assessmentStatus,
    readinessScore: assessmentStatus === 'assessed' ? Math.round(100 * ready / questions.length) : null,
    completionPercent: Math.round(100 * answered / questions.length),
    passageStatus: blockers.length > 0 ? 'blocked' : multiPet || items.some((i) => i.status !== 'ready') ? 'needs_review' : 'no_known_blocker',
    summary: { applicable: questions.length, answered, ready, missing: count('missing'), unknown, pending: count('pending') },
    items, blockers,
    nextSteps: [...(multiPet ? ['多宠资料待核：当前表单仅录入一份宠物材料，请逐只核对芯片、接种、检测及证书。逐宠档案接入前暂不出总分。'] : []), ...blockers.map((b) => `${b.title}：${b.detail}`), ...items.filter((i) => i.status !== 'ready').map((i) => `${i.label}：${i.detail}`)].filter((s, i, all) => all.indexOf(s) === i),
    meta: { asOf: rules.asOf, computedAt: new Date().toISOString(), scoreVersion: 'readiness-v1', basis: 'self_reported', modelCalls: 0 },
  });
}
