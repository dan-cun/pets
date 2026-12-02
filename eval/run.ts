#!/usr/bin/env node
/**
 * 攻略体检评测 harness。
 * 用法（在 baybridge-ai 根目录）：
 *   pnpm eval:guide                                  # fixture + golden/real/adversarial，全离线
 *   pnpm eval:guide -- --suite golden --verbose
 *   pnpm eval:guide -- --mode live --record          # 调真实模型并记录 fixture（需 .env Key）
 *   pnpm eval:guide -- --suite all --include-holdout
 *
 * 规则：fixture 模式不调用任何外部 API；fixture 缺失时回落到确定性 regex 抽取。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { runGuideCheck } from '../server/src/agent/guide-agent.js';
import type { Claim } from '../server/src/modules/pet/guide/types.js';
import {
  DEFAULT_GATES,
  aggregate,
  evaluateGates,
  pct,
  scoreCase,
  type CaseScore,
  type EvalCase,
  type EvalSuite,
  type GateResult,
} from './score.js';

const ROOT = resolve(import.meta.dirname, '..');
const DATA_DIR = join(ROOT, 'eval', 'dataset');
const FIXTURE_DIR = join(ROOT, 'eval', 'fixtures');
const REPORT_DIR = join(ROOT, 'eval', 'reports');
const EVAL_TODAY = '2026-12-01';

type Mode = 'fixture' | 'live' | 'replay';
type SuiteArg = EvalSuite | 'all';

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const mode = (argValue('--mode') ?? 'fixture') as Mode;
const suiteArg = (argValue('--suite') ?? 'all') as SuiteArg;
const verbose = process.argv.includes('--verbose');
const record = process.argv.includes('--record');
const includeHoldout = process.argv.includes('--include-holdout');

if (!['fixture', 'live', 'replay'].includes(mode)) {
  console.error(`[eval] 未知 --mode：${mode}（可选 fixture|live|replay）`);
  process.exit(2);
}

function loadSuite(suite: EvalSuite): EvalCase[] {
  const file = join(DATA_DIR, `${suite}.jsonl`);
  if (!existsSync(file)) throw new Error(`缺少数据集：${file}`);
  return readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) => {
      try {
        return JSON.parse(line) as EvalCase;
      } catch (err) {
        throw new Error(`${suite}.jsonl:${i + 1} JSON 解析失败：${(err as Error).message}`);
      }
    });
}

const suites: EvalSuite[] =
  suiteArg === 'all'
    ? includeHoldout
      ? ['golden', 'real', 'adversarial', 'holdout']
      : ['golden', 'real', 'adversarial']
    : [suiteArg];

const cases = suites.flatMap(loadSuite);

function loadFixtureClaims(caseId: string): Claim[] | undefined {
  const file = join(FIXTURE_DIR, 'llm', `${caseId}.json`);
  if (!existsSync(file)) return undefined;
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as { claims?: Claim[] };
  return Array.isArray(parsed.claims) ? parsed.claims : undefined;
}

function writeFixtures(testCase: EvalCase, claims: Claim[], trace: unknown[], generatedBy: string) {
  mkdirSync(join(FIXTURE_DIR, 'llm'), { recursive: true });
  mkdirSync(join(FIXTURE_DIR, 'tools'), { recursive: true });
  writeFileSync(
    join(FIXTURE_DIR, 'llm', `${testCase.id}.json`),
    `${JSON.stringify({ caseId: testCase.id, generatedBy, claims }, null, 2)}\n`,
    'utf8'
  );
  writeFileSync(
    join(FIXTURE_DIR, 'tools', `${testCase.id}.jsonl`),
    trace.map((t) => JSON.stringify(t)).join('\n') + (trace.length ? '\n' : ''),
    'utf8'
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} 超时 ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const scores: CaseScore[] = [];

for (const testCase of cases) {
  const fixtureClaims = mode === 'live' ? undefined : loadFixtureClaims(testCase.id);
  let extracted: { claims: Claim[]; generatedBy: string; modelCalls: number; degraded: boolean } | undefined;
  try {
    if (mode === 'replay' && !fixtureClaims) throw new Error('缺少 llm fixture，无法 replay');
    const res = await withTimeout(
      runGuideCheck(
        {
          route: testCase.route as never,
          species: testCase.species as never,
          text: testCase.text,
          articleDate: testCase.articleDate,
        },
        {
          useLlm: mode === 'live',
          claims: fixtureClaims,
          today: testCase.today ?? EVAL_TODAY,
          deadlineMs: mode === 'live' ? 15000 : 3000,
          onExtract: (result) => {
            extracted = result;
          },
        }
      ),
      30000,
      testCase.id
    );
    const score = scoreCase(testCase, res);
    scores.push(score);
    if (record && extracted) {
      writeFixtures(testCase, extracted.claims, res.meta.trace, extracted.generatedBy);
    }
    const flag = score.passed ? '[OK]  ' : '[FAIL]';
    console.log(
      `${flag} ${testCase.id} recall=${pct(score.claimRecall)} verdict=${pct(score.verdictAccuracy)} ` +
        `falseContra=${score.falseContradicted} quoteValid=${score.quoteValid} ` +
        `evidence=${pct(score.evidencePrecision)} trace=${pct(score.toolTraceCoverage)}` +
        (fixtureClaims ? ' fixture' : mode === 'live' ? ' live' : ' regex')
    );
    if (verbose && !score.passed) {
      console.log(
        `       expected=${JSON.stringify(testCase.expected.map((e) => `${e.topic}:${e.verdict}`))} ` +
          `actual=${JSON.stringify(res.claims.map((c) => `${c.topic}:${c.verdict}`))}`
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const score = scoreCase(testCase, null, message);
    scores.push(score);
    console.log(`[FAIL] ${testCase.id} 运行失败：${message}`);
  }
}

const aggregateResults = suites.map((suite) => aggregate(suite, scores.filter((s) => s.suite === suite)));
const gateResults = aggregateResults.map((agg) => ({ suite: agg.suite, gates: evaluateGates(agg, DEFAULT_GATES) }));

console.log('\n=== 评测汇总 ===');
for (const agg of aggregateResults) {
  console.log(
    `${agg.suite.padEnd(12)} cases=${agg.cases} recall=${pct(agg.claimRecall)} verdict=${pct(agg.verdictAccuracy)} ` +
      `falseContra=${agg.falseContradicted} quoteValid=${pct(agg.quoteValid)} evidence=${pct(agg.evidencePrecision)} ` +
      `trace=${pct(agg.toolTraceCoverage)} extra=${agg.extraClaims}`
  );
}

let hardFailed = false;
for (const { suite, gates } of gateResults) {
  const failed = gates.filter((g) => !g.ok);
  if (failed.length === 0) {
    console.log(`[OK]   ${suite} 全部门禁通过`);
  } else {
    hardFailed = true;
    console.log(`[FAIL] ${suite} 门禁未通过：`);
    for (const gate of failed) console.log(`       ${gate.name} ${gate.actual} (要求 ${gate.threshold})`);
  }
}

mkdirSync(REPORT_DIR, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const reportPath = argValue('--out') ?? join(REPORT_DIR, `${stamp}-${mode}.json`);
mkdirSync(dirname(resolve(reportPath)), { recursive: true });
writeFileSync(
  reportPath,
  `${JSON.stringify(
    {
      ts: new Date().toISOString(),
      mode,
      suites,
      today: EVAL_TODAY,
      node: process.version,
      passed: !hardFailed,
      cases: scores,
      aggregates: aggregateResults,
      gates: gateResults,
    },
    null,
    2
  )}\n`,
  'utf8'
);

console.log(`\n报告：${reportPath}`);
if (hardFailed) {
  console.error('[eval] 存在未通过门禁，退出码 1。');
  process.exit(1);
}
console.log('[eval] 全部通过。');
