import type {
  ActionCardResponse,
  CardStyle,
  ModuleMeta,
  PetExtra,
  StandardCalcResult,
} from '@baybridge/shared';
import { PetExtraSchema } from '@baybridge/shared';
import type { ScenarioBackendModule } from '../../core/module-types.js';
import { getRoutePack, makeRuleBook } from './policy/loader.js';
import { PetInputSchema, ROUTE_LABEL, type PetInput } from './input.js';
import { screenRedlines } from './solver/redline.js';
import { solveTimeline } from './solver/timeline.js';
import { buildMaterials } from './solver/materials.js';
import { estimateCost } from './solver/cost.js';
import { buildVerdict } from './solver/verdict.js';
import { buildTouchpoints } from './solver/touchpoints.js';
import { buildExtra, buildPending, toCalcResult } from './render.js';
import { fallbackIntel } from './fallback-intel.js';

const PRESETS: ModuleMeta['presets'] = [
  {
    id: 'pet-preset-sz-macau',
    scenario: 'pet',
    title: '深圳两只猫去澳门过周末',
    subtitle: '周五到、周日回，抗体已采血',
    badge: '免隔离 · 看口岸时段',
    input: {
      route: 'mainland-macau',
      species: 'cat',
      petCount: 2,
      partySize: 2,
      travelDate: '2026-12-04',
      transport: 'land_self_drive',
      purpose: 'trip',
      chip: { id: '156100000000001', standard: 'iso11784_11785', readOk: true, implantedOn: '2026-01-05' },
      rabies: { firstShotOn: '2026-02-01', latestShotOn: '2026-02-01' },
      titer: { sampledOn: '2026-09-01', lab: '广东省农科院动物卫生研究所', valueIuMl: 0.6 },
      vaccinesUpToDate: true,
    },
  },
  {
    id: 'pet-preset-sz-hk',
    scenario: 'pet',
    title: '深圳带柯基去香港两天',
    subtitle: '最常见的错误预期',
    badge: '30 天检疫 · 两天不可能',
    input: {
      route: 'mainland-hk',
      species: 'dog',
      petCount: 1,
      partySize: 2,
      travelDate: '2026-12-05',
      transport: 'land_self_drive',
      purpose: 'trip',
      chip: { id: '156100000000002', standard: 'iso11784_11785', readOk: true, implantedOn: '2025-05-01' },
      rabies: { firstShotOn: '2025-06-01', latestShotOn: '2026-06-01' },
      titer: { sampledOn: '2026-08-01', lab: '中国农科院长春兽医研究所', valueIuMl: 1.2 },
      vaccinesUpToDate: true,
    },
  },
];

const meta: ModuleMeta = {
  id: 'pet',
  name: '宠物行李箱 · 携宠跨境可行性',
  shortName: '携宠跨境',
  tagline: '四道手续 + 等待期 + 回程限制，先告诉你这趟能不能走',
  icon: 'paw',
  dataAsOf: getRoutePack('mainland-macau').dataAsOf,
  presets: PRESETS,
  referenceData: {
    routes: ROUTE_LABEL,
    hotlines: {
      afcd: '852-2868 0000',
      iamMacau: '853-8598 6816',
      customs: '12360',
    },
  },
};

function styleHint(style: CardStyle): string {
  if (style === 'sc_standard') return '简体普通话';
  if (style === 'tc_formal') return '繁体书面语';
  return '繁体香港粤语亲切版，可用「隻」「帶」「過關」等说法';
}

function solve(rawInput: Record<string, unknown>, fxRateHkdToRmb: number, today: string): StandardCalcResult {
  const input = PetInputSchema.parse(rawInput);
  const rules = makeRuleBook(input.route);

  const redlines = screenRedlines(input, rules, today);
  const timeline = solveTimeline(input, rules, today);
  const materials = buildMaterials(input, rules, today);
  const cost = estimateCost(input, rules);
  const pending = buildPending(input, rules);
  const touchpoints = buildTouchpoints(input, rules, timeline);
  const verdict = buildVerdict(input, rules, timeline, redlines, materials, cost);

  const extra: PetExtra = PetExtraSchema.parse(
    buildExtra({ input, rules, timeline, materials, redlines, pending, cost, touchpoints })
  );

  return toCalcResult({
    input,
    rules,
    fxRateHkdToRmb,
    timeline,
    materials,
    redlines,
    pending,
    cost,
    verdict,
    extra,
  });
}

function readPetExtra(result: StandardCalcResult): PetExtra | null {
  const raw = result.extra?.['pet'];
  if (!raw) return null;
  const parsed = PetExtraSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export const petModule: ScenarioBackendModule = {
  id: 'pet',
  meta,

  calculate(rawInput, ctx) {
    const today = ctx.today ?? new Date().toISOString().slice(0, 10);
    return solve(rawInput, ctx.fxRateHkdToRmb, today);
  },

  buildSearchQueries(rawInput, focusTopic) {
    const input: PetInput = PetInputSchema.parse(rawInput);
    const focus = focusTopic?.trim() ? ` ${focusTopic.trim()}` : '';
    const route = ROUTE_LABEL[input.route];
    return {
      globalQuery: `2026 携带宠物 ${route} 检疫 抗体 芯片 动物卫生证书 政策 等待期${focus}`,
      zhihuQuery: `带${input.species === 'dog' ? '狗' : '猫'} ${route} 真实经验 口岸 被拦 攻略${focus}`,
    };
  },

  buildCardPrompt(rawInput, calcResult, style, seniorFriendly) {
    const input = PetInputSchema.parse(rawInput);
    const extra = readPetExtra(calcResult);
    return {
      systemPrompt:
        '你是粤港澳跨境携宠检疫顾问。严格按本次touchpoints给出的顺序组织手续，入境单程不要添加返程步骤，' +
        '只引用以下确定性结论中的日期与金额，不得自行发明新的数字、费用或结论。' +
        '涉及待核项时必须写明「待核」并给出官方电话。' +
        `输出语言要求：${styleHint(style)}。` +
        (seniorFriendly ? '读者含长者：步骤化、短句、关键数字用语义强调。' : '') +
        '内容简洁，总计不超过600字，sections最多4组、每组最多3条；checklist最多6条、emergencyNotes最多2条。' +
        '只输出 JSON：{"title":"","subtitle":"","badge":"","sections":[{"heading":"","bullets":[""]}],"checklist":[""],"emergencyNotes":[""],"disclaimer":""}。',
      userPrompt: JSON.stringify({
        route: input.route,
        species: input.species,
        petCount: input.petCount,
        partySize: input.partySize,
        travelDate: input.travelDate ?? null,
        verdict: calcResult.verdict,
        feasibility: extra?.feasibility ?? null,
        touchpoints: extra?.touchpoints ?? [],
        materials: extra?.materials ?? [],
        redlines: extra?.redlines ?? [],
        pending: extra?.pending ?? [],
      }),
    };
  },

  fallbackIntel,

  fallbackActionCard(rawInput, calcResult, style, seniorFriendly): ActionCardResponse {
    const input = PetInputSchema.parse(rawInput);
    const extra = readPetExtra(calcResult);
    const tc = style !== 'sc_standard';
    const cantonese = style === 'tc_cantonese_friendly';
    const route = ROUTE_LABEL[input.route];

    const checklist = (extra?.materials ?? []).map(
      (m) => `${m.label}：${m.status === 'have' ? '已具备' : m.status === 'pending' ? '待核' : '待补'}`
    );

    return {
      title: tc ? '攜寵跨境 · 一頁紙過關卡' : '携宠跨境 · 一页纸过关卡',
      subtitle: `${route}｜${input.petCount} 隻${input.species === 'dog' ? '犬' : '貓'}｜${input.travelDate ?? '未定日期'}`,
      style,
      seniorFriendly,
      badge: `最早 ${extra?.feasibility.earliestDate ?? '待算'}`,
      sections: [
        {
          heading: tc ? '先睇結論' : '先看结论',
          bullets: [calcResult.verdict.headline, calcResult.verdict.summary],
        },
        {
          heading: tc ? '四道手續' : '四道手续',
          bullets:
            extra?.touchpoints.map((t) => `${t.seq}. ${t.title}｜${t.place}`) ?? ['见旅行页时间线'],
        },
        {
          heading: tc ? '紅線同待核' : '红线与待核',
          bullets: [
            ...(extra?.redlines.map((r) => `${r.title}：${r.detail}`) ?? []),
            ...(extra?.pending.map((p) => `待核：${p.topic}（${p.hotline}）`) ?? []),
          ],
        },
      ],
      checklist,
      emergencyNotes: cantonese
        ? ['口岸被攔：先出示正本，要求覆核芯片讀取', '證書有塗改：即場無效，需重新簽發', '漁護署 2868 0000 / 市政署 853-8598 6816 / 海關 12360']
        : tc
          ? ['口岸被拦：先出示正本，要求复核芯片读取', '证书有涂改：即场无效，需重新签发', '渔护署 2868 0000 / 市政署 853-8598 6816 / 海关 12360']
          : ['口岸被拦：先出示正本，要求复核芯片读取', '证书有涂改：当场无效，需重新签发', '渔护署 2868 0000 / 市政署 853-8598 6816 / 海关 12360'],
      disclaimer: tc
        ? '本卡為測算參考，政策以三地政府最新公布為準；待核項請先電話確認。'
        : '本卡为测算参考，政策以三地政府最新公布为准；待核项请先电话确认。',
      generatedBy: 'deterministic-fallback',
      generatedAt: new Date().toISOString(),
    };
  },
};
