import type { RouteId } from '@baybridge/shared';

export type AuthorityLevel = 'A' | 'B' | 'C';
export type RuleKind = 'species' | 'timing' | 'document' | 'limit' | 'transport' | 'port' | 'risk';

export type Verdict = 'contradicted' | 'outdated' | 'overgeneralized' | 'pending' | 'consistent';

export interface Claim {
  id: string;
  quote: string;
  start?: number;
  end?: number;
  topic: string;
  asserted: string;
  value?: number;
  unit?: 'days' | 'weeks' | 'months' | 'years' | 'iu' | 'count' | 'digit' | 'none';
}

export interface PolicyHit {
  policyId: string;
  title: string;
  kind: RuleKind;
  status: 'confirmed' | 'pending';
  authorityLevel: AuthorityLevel;
  effectiveFrom?: string;
  excerpt: string;
  url?: string;
  value: Record<string, unknown>;
  note?: string;
}

export interface MaterialStatus {
  id: string;
  label: string;
  status: 'have' | 'missing' | 'expired' | 'pending';
  due?: string;
  policyIds: string[];
}

export interface SolveTripResult {
  status: 'feasible' | 'conditional' | 'blocked';
  earliestDate: string;
  gapDays: number;
  blockers: Array<{ code: string; text: string; policyIds: string[] }>;
}

export interface ClassifyContext {
  route: RouteId;
  today: string;
  articleDate?: string;
}

export interface ClaimVerdict {
  claim: Claim;
  verdict: Verdict;
  actual?: string;
  advice: string;
  evidence: PolicyHit[];
  confidence: number;
}
