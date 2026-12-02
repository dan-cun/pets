import { z } from 'zod';
import { appConfig } from '../../../core/config.js';
import { completeStructuredJson } from '../../../core/llm-router.js';
import type { Claim } from './types.js';

const TOPICS = [
  'quarantine_days',
  'prep_lead_time',
  'cert_window',
  'chip_spec',
  'titer_threshold',
  'pet_limit',
  'port_hours',
  'agency',
] as const;

const RawClaimSchema = z.object({
  quote: z.string().min(1).max(200),
  topic: z.string().min(1).max(40),
  asserted: z
    .union([z.string(), z.boolean()])
    .optional()
    .transform((v) => (typeof v === 'string' ? v : undefined)),
  value: z
    .union([z.number(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      const n = typeof v === 'number' ? v : Number(v);
      return Number.isFinite(n) ? n : undefined;
    }),
  unit: z
    .string()
    .optional()
    .transform((v) => v?.trim().toLowerCase()),
});
const ExtractionSchema = z.object({ claims: z.array(RawClaimSchema).max(20) });

const UNIT_ALIAS: Record<string, Claim['unit']> = {
  day: 'days',
  days: 'days',
  '天': 'days',
  '日': 'days',
  week: 'weeks',
  weeks: 'weeks',
  '周': 'weeks',
  month: 'months',
  months: 'months',
  '月': 'months',
  '个月': 'months',
  year: 'years',
  years: 'years',
  '年': 'years',
  iu: 'iu',
  'iu/ml': 'iu',
  count: 'count',
  '只': 'count',
  '隻': 'count',
  digit: 'digit',
  digits: 'digit',
  '位': 'digit',
  none: 'none',
};

const TOPIC_ALIAS: Record<string, string> = {
  '隔离': 'quarantine_days',
  '检疫': 'quarantine_days',
  '等待期': 'prep_lead_time',
  '准备时间': 'prep_lead_time',
  '证书': 'cert_window',
  '证书时效': 'cert_window',
  '芯片': 'chip_spec',
  '晶片': 'chip_spec',
  '抗体': 'titer_threshold',
  '血清': 'titer_threshold',
  '数量': 'pet_limit',
  '限额': 'pet_limit',
  '口岸': 'port_hours',
  '通关时间': 'port_hours',
  '代办': 'agency',
  '包过': 'agency',
};

function normalizeTopic(raw: string): string | undefined {
  const key = raw.trim();
  if ((TOPICS as readonly string[]).includes(key)) return key;
  return TOPIC_ALIAS[key];
}

export interface ExtractionResult {
  claims: Claim[];
  modelCalls: number;
  generatedBy: string;
  degraded: boolean;
}

const CN_NUM: Record<string, number> = {
  一: 1,
  两: 2,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
  半: 0.5,
};

function numOf(raw: string): number | undefined {
  if (/^\d+$/.test(raw)) return Number(raw);
  return CN_NUM[raw];
}

function toClaim(
  text: string,
  quote: string,
  topic: string,
  asserted: string,
  value?: number,
  unit?: Claim['unit']
): Claim | null {
  const start = text.indexOf(quote);
  if (start < 0) return null;
  return {
    id: `${topic}-${start}`,
    quote,
    start,
    end: start + quote.length,
    topic,
    asserted: asserted || quote,
    value,
    unit,
  };
}

export function extractWithRegex(text: string): Claim[] {
  const out: Claim[] = [];
  const seen = new Set<string>();
  const push = (c: Claim | null) => {
    if (!c) return;
    const key = `${c.topic}:${c.quote}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(c);
  };

  for (const m of text.matchAll(/(\d{2,3})\s*天[^。；\n]{0,12}(?:隔离|检疫)/g)) {
    push(toClaim(text, m[0], 'quarantine_days', m[0], Number(m[1]), 'days'));
  }
  for (const m of text.matchAll(/(?:隔离|检疫)[^。；\n]{0,8}?(\d{2,3})\s*天/g)) {
    push(toClaim(text, m[0], 'quarantine_days', m[0], Number(m[1]), 'days'));
  }
  for (const m of text.matchAll(/(?<!证书)(?<!健康证)(?:提前|至少)\s*(\d+|[一两二三四五六七八九十半])\s*(天|个月|周|年)/g)) {
    const n = numOf(m[1] ?? '');
    const unitRaw = m[2];
    if (n === undefined || !unitRaw) continue;
    const unit = unitRaw === '个月' ? 'months' : unitRaw === '年' ? 'years' : unitRaw === '周' ? 'days' : 'days';
    const value = unitRaw === '周' ? n * 7 : n;
    push(toClaim(text, m[0], 'prep_lead_time', m[0], value, unit));
  }
  for (const m of text.matchAll(/(?<!证书)(?<!健康证)(?:提前|至少)\s*(半年|一年|三个月|一个月)/g)) {
    const value = m[1] === '半年' ? 180 : m[1] === '一年' ? 365 : 90;
    push(toClaim(text, m[0], 'prep_lead_time', m[0], value, 'days'));
  }
  for (const m of text.matchAll(/(\d{2,3})\s*天[^。；\n]{0,6}(?:采血|抽血)/g)) {
    push(toClaim(text, m[0], 'prep_lead_time', m[0], Number(m[1]), 'days'));
  }
  const ready = /(说走就走|什么都不用办|无需准备|不用准备)/.exec(text);
  if (ready) push(toClaim(text, ready[0], 'prep_lead_time', ready[0], 0, 'days'));
  for (const m of text.matchAll(/(?:给|帮)[^。；\n]{0,4}(?:猫|狗|宠物)?[^。；\n]{0,2}打(?:狂犬)?疫苗/g)) {
    push(toClaim(text, m[0], 'prep_lead_time', m[0]));
  }
  for (const m of text.matchAll(/(?:芯片|晶片)[^。；\n]{0,12}?(15|十五)\s*位/g)) {
    push(toClaim(text, m[0], 'chip_spec', m[0], 15, 'digit'));
  }
  for (const m of text.matchAll(/(?:芯片|晶片)[^。；\n]{0,10}(随便|都行|什么型号|任意)/g)) {
    push(toClaim(text, m[0], 'chip_spec', m[0], 0, 'digit'));
  }
  for (const m of text.matchAll(/(?:抗体|血清)[^。；\n]{0,12}?(\d+(?:\.\d+)?)/g)) {
    push(toClaim(text, m[0], 'titer_threshold', m[0], Number(m[1]), 'iu'));
  }
  for (const m of text.matchAll(/(?:证书|健康证)[^。；\n]{0,12}?(\d+)\s*天/g)) {
    push(toClaim(text, m[0], 'cert_window', m[0], Number(m[1]), 'days'));
  }
  for (const m of text.matchAll(/(?:证书|健康证)[^。；\n]{0,12}(一个月|提前一个月)/g)) {
    push(toClaim(text, m[0], 'cert_window', m[0], 1, 'months'));
  }
  for (const m of text.matchAll(/(?:证书|健康证)[^。；\n]{0,10}当天/g)) {
    push(toClaim(text, m[0], 'cert_window', m[0], 0, 'days'));
  }
  for (const m of text.matchAll(/(?:带|携带)\s*([一两二三四五六七八九\d]+)\s*(?:只|隻)/g)) {
    const n = numOf(m[1] ?? '');
    if (n !== undefined) push(toClaim(text, m[0], 'pet_limit', m[0], n, 'count'));
  }
  for (const m of text.matchAll(/(周六|周日|周末|星期六|星期日)[^。；\n]{0,12}(?:澳门|口岸|过关)/g)) {
    push(toClaim(text, m[0], 'port_hours', m[0]));
  }
  for (const m of text.matchAll(/(1[5-9]:\d{2})[^。；\n]{0,6}?(1[5-9]:\d{2})/g)) {
    push(toClaim(text, m[0], 'port_hours', m[0]));
  }
  const agency = /(代办|包过|保证过|免检|直接带|代带)/.exec(text);
  if (agency) push(toClaim(text, agency[0], 'agency', agency[0]));

  return out.slice(0, 12);
}

async function extractWithLlm(text: string, signal?: AbortSignal): Promise<{ claims: Claim[]; model: string }> {
  const result = await completeStructuredJson('fast', ExtractionSchema, [
    {
      role: 'system',
      content:
        '你是攻略句子抽取器，只抽取可核对的政策主张，不判断对错。' +
        'topic 只能是：' +
        TOPICS.join('、') +
        '。' +
        '句子提到证书/健康证的时间要求时 topic 必须是 cert_window；prep_lead_time 只用于采血、疫苗等整体准备提前量。' +
        'pet_limit 只表示携带只数，年龄、怀孕、品种限制不要输出；prep_lead_time 只抽“不少于/提前 X”的最早时间，不抽“不超过 X 年”的有效期上限。' +
        'unit 只能是 days/weeks/months/years/iu/count/digit/none。' +
        'quote 必须是原文中的连续片段，一字不改；asserted 必须是字符串；无法确定数值时省略 value/unit。' +
        '婚姻、天气、主观评价不要抽。只输出 JSON：{"claims":[{"quote","topic","asserted","value","unit"}]}',
    },
    { role: 'user', content: text },
  ], { signal });

  if (!result) throw new Error('LLM endpoint not configured');

  const claims: Claim[] = [];
  for (const raw of result.data.claims) {
    const topic = normalizeTopic(raw.topic);
    if (!topic) continue;
    const rawUnit = typeof raw.unit === 'string' ? raw.unit : undefined;
    const rawValue = typeof raw.value === 'number' ? raw.value : undefined;
    const rawAsserted = typeof raw.asserted === 'string' ? raw.asserted : raw.quote;
    const unit = rawUnit ? UNIT_ALIAS[rawUnit] : undefined;
    const value = unit === 'weeks' && rawValue !== undefined ? rawValue * 7 : rawValue;
    const claim = toClaim(
      text,
      raw.quote,
      topic,
      rawAsserted,
      value,
      unit === 'weeks' ? 'days' : unit
    );
    if (claim) claims.push(claim);
  }

  return { claims: mergeClaims(claims, extractWithRegex(text)), model: result.model };
}

function mergeClaims(primary: Claim[], extra: Claim[]): Claim[] {
  const norm = (s: string) => s.replace(/\s+/g, '');
  const merged = [...primary];
  for (const c of extra) {
    const quote = norm(c.quote);
    const overlapped = merged.some((p) => {
      const existing = norm(p.quote);
      return existing.includes(quote) || quote.includes(existing);
    });
    if (overlapped) continue;
    merged.push(c);
  }
  return merged.slice(0, 12);
}

export async function extractClaims(text: string, opts: { useLlm?: boolean; signal?: AbortSignal } = {}): Promise<ExtractionResult> {
  const allowLlm = opts.useLlm ?? appConfig.flags.hasFastLlm;
  if (allowLlm) {
    try {
      const { claims, model } = await extractWithLlm(text, opts.signal);
      return { claims, modelCalls: 1, generatedBy: model, degraded: false };
    } catch {
      return { claims: extractWithRegex(text), modelCalls: 1, generatedBy: opts.signal?.aborted ? 'regex-timeout' : 'regex-fallback', degraded: true };
    }
  }
  return { claims: extractWithRegex(text), modelCalls: 0, generatedBy: 'regex', degraded: false };
}
