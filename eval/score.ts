export type EvalSuite = 'golden' | 'real' | 'adversarial' | 'holdout';

export interface ExpectedClaim {
  quote: string;
  topic: string;
  verdict: string;
  policyIds?: string[];
}

export interface EvalCase {
  id: string;
  suite: EvalSuite;
  route: string;
  species: string;
  text: string;
  articleDate?: string;
  today?: string;
  expected: ExpectedClaim[];
  forbidVerdicts?: string[];
  notes?: string;
}

interface ResClaim {
  quote: string;
  topic: string;
  verdict: string;
  evidence: Array<{ policyId: string }>;
}

interface ResTrace {
  tool: string;
  keyword?: string;
  hits: number;
  ms: number;
}

export interface ResLike {
  claims: ResClaim[];
  meta: { trace: ResTrace[] };
}

export interface CaseScore {
  caseId: string;
  suite: EvalSuite;
  totalExpected: number;
  matched: number;
  correct: number;
  claimRecall: number;
  verdictAccuracy: number;
  falseContradicted: number;
  quoteValid: boolean;
  evidenceChecked: number;
  evidenceHit: number;
  evidencePrecision: number;
  contradictedTotal: number;
  contradictedTraced: number;
  toolTraceCoverage: number;
  extraClaims: number;
  forbidViolations: string[];
  actual: Array<{ quote: string; topic: string; verdict: string }>;
  passed: boolean;
  error?: string;
}

export interface SuiteAggregate {
  suite: EvalSuite;
  cases: number;
  totalExpected: number;
  matched: number;
  correct: number;
  claimRecall: number;
  verdictAccuracy: number;
  falseContradicted: number;
  quoteValid: number;
  evidencePrecision: number;
  toolTraceCoverage: number;
  extraClaims: number;
  forbidViolations: number;
  errors: number;
}

export interface Gates {
  falseContradicted: number;
  verdictAccuracy: number;
  claimRecall: number;
  evidencePrecision: number;
  toolTraceCoverage: number;
  quoteValid: number;
}

export const DEFAULT_GATES: Gates = {
  falseContradicted: 0,
  verdictAccuracy: 0.85,
  claimRecall: 0.8,
  evidencePrecision: 0.95,
  toolTraceCoverage: 1,
  quoteValid: 1,
};

export function normalizeQuote(value: string): string {
  return value
    .replace(/\s+/g, '')
    .replace(/[，。；：、！？,.;:!?"'“”‘’（）()【】\[\]]/g, '')
    .toLowerCase();
}

function ratio(numerator: number, denominator: number, empty = 1): number {
  return denominator === 0 ? empty : numerator / denominator;
}

function quoteMatches(actual: ResClaim, exp: ExpectedClaim): boolean {
  if (actual.topic !== exp.topic) return false;
  const a = normalizeQuote(actual.quote);
  const e = normalizeQuote(exp.quote);
  return a.includes(e) || e.includes(a);
}

export function scoreCase(testCase: EvalCase, res: ResLike | null, error?: string): CaseScore {
  const base: CaseScore = {
    caseId: testCase.id,
    suite: testCase.suite,
    totalExpected: testCase.expected.length,
    matched: 0,
    correct: 0,
    claimRecall: 0,
    verdictAccuracy: 0,
    falseContradicted: 0,
    quoteValid: true,
    evidenceChecked: 0,
    evidenceHit: 0,
    evidencePrecision: 1,
    contradictedTotal: 0,
    contradictedTraced: 0,
    toolTraceCoverage: 1,
    extraClaims: 0,
    forbidViolations: [],
    actual: [],
    passed: false,
    error,
  };
  if (error || !res) return base;

  const claims = res.claims;
  const used = new Set<number>();
  base.actual = claims.map((c) => ({ quote: c.quote, topic: c.topic, verdict: c.verdict }));

  for (const exp of testCase.expected) {
    const index = claims.findIndex((claim, i) => !used.has(i) && quoteMatches(claim, exp));
    if (index < 0) continue;
    used.add(index);
    const actual = claims[index];
    base.matched += 1;
    if (actual.verdict === exp.verdict) base.correct += 1;
    if (exp.policyIds && exp.policyIds.length > 0) {
      base.evidenceChecked += 1;
      const ids = new Set(actual.evidence.map((ev) => ev.policyId));
      if (exp.policyIds.some((id) => ids.has(id))) base.evidenceHit += 1;
    }
  }

  const consumed = new Set<number>();
  for (let i = 0; i < claims.length; i += 1) {
    if (claims[i].verdict !== 'contradicted') continue;
    const expectedIndex = testCase.expected.findIndex(
      (exp, j) => !consumed.has(j) && exp.verdict === 'contradicted' && quoteMatches(claims[i], exp)
    );
    if (expectedIndex < 0) base.falseContradicted += 1;
    else consumed.add(expectedIndex);
  }

  const contradicted = claims.filter((c) => c.verdict === 'contradicted');
  const traced = contradicted.filter((c) => res.meta.trace.some((t) => t.keyword === c.topic));
  const forbid = new Set(testCase.forbidVerdicts ?? []);

  base.forbidViolations = claims.filter((c) => forbid.has(c.verdict)).map((c) => `${c.topic}:${c.verdict}`);
  base.contradictedTotal = contradicted.length;
  base.contradictedTraced = traced.length;
  base.claimRecall = ratio(base.matched, testCase.expected.length);
  base.verdictAccuracy = ratio(base.correct, base.matched, testCase.expected.length === 0 ? 1 : 0);
  base.quoteValid = claims.every((c) => testCase.text.includes(c.quote));
  base.evidencePrecision = ratio(base.evidenceHit, base.evidenceChecked);
  base.toolTraceCoverage = ratio(base.contradictedTraced, base.contradictedTotal);
  base.extraClaims = claims.length - base.matched;
  base.passed =
    base.quoteValid &&
    base.falseContradicted === 0 &&
    base.forbidViolations.length === 0 &&
    base.claimRecall >= 0.5 &&
    base.toolTraceCoverage >= 1;

  return base;
}

export function aggregate(suite: EvalSuite, scores: CaseScore[]): SuiteAggregate {
  const sum = (pick: (c: CaseScore) => number) => scores.reduce((s, c) => s + pick(c), 0);
  const totalExpected = sum((c) => c.totalExpected);
  const matched = sum((c) => c.matched);
  const evidenceChecked = sum((c) => c.evidenceChecked);
  const contradictedTotal = sum((c) => c.contradictedTotal);
  return {
    suite,
    cases: scores.length,
    totalExpected,
    matched,
    correct: sum((c) => c.correct),
    claimRecall: ratio(matched, totalExpected),
    verdictAccuracy: ratio(sum((c) => c.correct), matched, totalExpected === 0 ? 1 : 0),
    falseContradicted: sum((c) => c.falseContradicted),
    quoteValid: ratio(scores.filter((c) => c.quoteValid).length, scores.length),
    evidencePrecision: ratio(sum((c) => c.evidenceHit), evidenceChecked),
    toolTraceCoverage: ratio(sum((c) => c.contradictedTraced), contradictedTotal),
    extraClaims: sum((c) => c.extraClaims),
    forbidViolations: sum((c) => c.forbidViolations.length),
    errors: scores.filter((c) => c.error).length,
  };
}

export interface GateResult {
  name: string;
  ok: boolean;
  actual: string;
  threshold: string;
}

export function evaluateGates(agg: SuiteAggregate, gates: Gates = DEFAULT_GATES): GateResult[] {
  return [
    { name: 'falseContradicted', ok: agg.falseContradicted <= gates.falseContradicted, actual: String(agg.falseContradicted), threshold: `≤ ${gates.falseContradicted}` },
    { name: 'verdictAccuracy', ok: agg.verdictAccuracy >= gates.verdictAccuracy, actual: pct(agg.verdictAccuracy), threshold: `≥ ${pct(gates.verdictAccuracy)}` },
    { name: 'claimRecall', ok: agg.claimRecall >= gates.claimRecall, actual: pct(agg.claimRecall), threshold: `≥ ${pct(gates.claimRecall)}` },
    { name: 'evidencePrecision', ok: agg.evidencePrecision >= gates.evidencePrecision, actual: pct(agg.evidencePrecision), threshold: `≥ ${pct(gates.evidencePrecision)}` },
    { name: 'toolTraceCoverage', ok: agg.toolTraceCoverage >= gates.toolTraceCoverage, actual: pct(agg.toolTraceCoverage), threshold: `≥ ${pct(gates.toolTraceCoverage)}` },
    { name: 'quoteValid', ok: agg.quoteValid >= gates.quoteValid, actual: pct(agg.quoteValid), threshold: `= ${pct(gates.quoteValid)}` },
    { name: 'forbidVerdicts', ok: agg.forbidViolations === 0, actual: String(agg.forbidViolations), threshold: '= 0' },
    { name: 'errors', ok: agg.errors === 0, actual: String(agg.errors), threshold: '= 0' },
  ];
}

export function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}
