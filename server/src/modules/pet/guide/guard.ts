import type { PolicyRule } from '../policy/schema.js';
import type { ClaimVerdict, PolicyHit } from './types.js';

export type GuardAction = 'drop' | 'downgrade' | 'flag';

export interface GuardViolation {
  code: string;
  claimId?: string;
  action: GuardAction;
  detail?: string;
}

export interface GuardResult {
  claims: ClaimVerdict[];
  violations: GuardViolation[];
  degraded: boolean;
}

export interface GuardContext {
  text: string;
  index: Map<string, PolicyRule>;
  urls: Set<string>;
}

const NUMERIC = /\d+(?:\.\d+)?/g;

function allowedNumbers(claim: ClaimVerdict, index: Map<string, PolicyRule>): Set<string> {
  const allowed = new Set<string>();
  const add = (value: string) => {
    for (const n of value.match(NUMERIC) ?? []) allowed.add(n);
  };
  add(claim.claim.quote);
  add(claim.claim.asserted);
  for (const ev of claim.evidence) {
    add(ev.title);
    const rule = index.get(ev.policyId);
    if (rule) add(JSON.stringify(rule.value));
  }
  return allowed;
}

function downgrade(claim: ClaimVerdict, code: string, violations: GuardViolation[], detail: string): void {
  if (claim.verdict === 'contradicted' || claim.verdict === 'outdated') {
    claim.verdict = 'pending';
    claim.advice = `待核：${claim.advice}`;
    claim.confidence = Math.min(claim.confidence, 0.3);
    violations.push({ code, claimId: claim.claim.id, action: 'downgrade', detail });
  } else {
    violations.push({ code, claimId: claim.claim.id, action: 'flag', detail });
  }
}

export function guardVerdicts(verdicts: ClaimVerdict[], ctx: GuardContext): GuardResult {
  const violations: GuardViolation[] = [];
  const kept: ClaimVerdict[] = [];

  for (const claim of verdicts.slice(0, 12)) {
    if (!claim.claim.quote || !claim.advice || !claim.verdict) {
      violations.push({ code: 'G1_SCHEMA', claimId: claim.claim?.id, action: 'drop', detail: 'missing required field' });
      continue;
    }

    const start = ctx.text.indexOf(claim.claim.quote);
    if (start < 0) {
      violations.push({ code: 'G2_QUOTE', claimId: claim.claim.id, action: 'drop', detail: 'quote not found in text' });
      continue;
    }
    claim.claim.start = start;
    claim.claim.end = start + claim.claim.quote.length;

    const validEvidence = claim.evidence.filter((ev) => ctx.index.has(ev.policyId));
    if (validEvidence.length !== claim.evidence.length) {
      violations.push({
        code: 'G3_EVIDENCE',
        claimId: claim.claim.id,
        action: 'drop',
        detail: 'policyId not in loaded pack',
      });
    }
    claim.evidence = validEvidence;

    claim.evidence = claim.evidence.filter((ev) => {
      if (!ev.url) return true;
      if (ctx.urls.has(ev.url)) return true;
      violations.push({ code: 'G6_URL', claimId: claim.claim.id, action: 'drop', detail: 'url not in pack sources' });
      return false;
    });

    if (claim.verdict === 'contradicted') {
      const hasAuthority = claim.evidence.some((ev: PolicyHit) => ev.authorityLevel === 'A' || ev.authorityLevel === 'B');
      if (!hasAuthority) {
        downgrade(claim, 'G4_AUTHORITY', violations, 'contradicted without A/B evidence');
        if (claim.evidence.length === 0) {
          claim.verdict = 'pending';
          claim.confidence = Math.min(claim.confidence, 0.3);
        }
      }
    }

    if (claim.actual) {
      const allowed = allowedNumbers(claim, ctx.index);
      const bad = (claim.actual.match(NUMERIC) ?? []).filter((n) => !allowed.has(n));
      if (bad.length > 0) {
        downgrade(claim, 'G5_NUMERIC', violations, `numbers not traceable: ${bad.join(',')}`);
      }
    }

    if (claim.verdict === 'overgeneralized' && !claim.advice.includes('更保守')) {
      violations.push({
        code: 'G8_COHERENCE',
        claimId: claim.claim.id,
        action: 'flag',
        detail: 'overgeneralized without scope wording',
      });
    }

    kept.push(claim);
  }

  if (verdicts.length > 12) {
    violations.push({ code: 'G9_LIMIT', action: 'drop', detail: 'claims truncated to 12' });
  }

  return { claims: kept, violations, degraded: violations.some((v) => v.action !== 'flag') };
}
