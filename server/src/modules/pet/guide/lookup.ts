import type { RouteId } from '@baybridge/shared';
import { PetInputSchema, type PetInput } from '../input.js';
import { getRoutePack, makeRuleBook, sharedPack } from '../policy/loader.js';
import type { PolicyRule } from '../policy/schema.js';
import { buildMaterials } from '../solver/materials.js';
import { screenRedlines } from '../solver/redline.js';
import { solveTimeline } from '../solver/timeline.js';
import { topicSpec } from './topic-map.js';
import type { MaterialStatus, PolicyHit, RuleKind, SolveTripResult } from './types.js';

function toHit(rule: PolicyRule, route: RouteId): PolicyHit {
  const pack = getRoutePack(route);
  const owner = pack.rules.some((r) => r.id === rule.id) ? pack : sharedPack;
  const source = rule.sources[0] ?? owner.sources[0];
  return {
    policyId: rule.id,
    title: rule.title,
    kind: rule.kind,
    status: rule.status,
    authorityLevel: rule.authorityLevel ?? 'C',
    effectiveFrom:
      typeof rule.value['effectiveFrom'] === 'string' ? rule.value['effectiveFrom'] : rule.sources[0]?.effectiveFrom,
    excerpt: rule.note ? `${rule.title}；${rule.note}` : rule.title,
    url: source?.url,
    value: rule.value,
    note: rule.note,
  };
}

export interface LookupOptions {
  topic?: string;
  kind?: RuleKind;
  keyword?: string;
  limit?: number;
}

export function policyIndex(route: RouteId): Map<string, PolicyRule> {
  const map = new Map<string, PolicyRule>();
  for (const rule of [...sharedPack.rules, ...getRoutePack(route).rules]) map.set(rule.id, rule);
  return map;
}

export function policyUrls(route: RouteId): Set<string> {
  const urls = new Set<string>();
  for (const pack of [sharedPack, getRoutePack(route)]) {
    for (const source of pack.sources) urls.add(source.url);
    for (const rule of pack.rules) for (const source of rule.sources) urls.add(source.url);
  }
  return urls;
}

export function lookupPolicy(route: RouteId, opts: LookupOptions = {}): PolicyHit[] {
  const limit = Math.min(Math.max(opts.limit ?? 3, 1), 5);
  const rules = [...sharedPack.rules, ...getRoutePack(route).rules];
  let filtered = rules;

  if (opts.topic) {
    const spec = topicSpec(opts.topic, route);
    if (!spec || spec.ruleIds.length === 0) return [];
    filtered = filtered.filter((r) => spec.ruleIds.includes(r.id));
  }
  if (opts.kind) filtered = filtered.filter((r) => r.kind === opts.kind);
  if (opts.keyword?.trim()) {
    const keyword = opts.keyword.trim().toLowerCase();
    filtered = filtered.filter((r) =>
      `${r.title}${r.note ?? ''}${JSON.stringify(r.value)}`.toLowerCase().includes(keyword)
    );
  }

  return filtered.slice(0, limit).map((rule) => toHit(rule, route));
}

const MATERIAL_POLICY_IDS: Record<string, string[]> = {
  'chip-scan': ['chip-standard', 'chip-before-vaccine'],
  'rabies-record': ['rabies-validity'],
  'titer-report': ['titer-window', 'titer-threshold'],
  vaccines: ['vaccines-up-to-date'],
  'port-booking': ['mo-port-window'],
};

function materialPolicyIds(id: string, route: RouteId): string[] {
  if (id === 'health-cert') {
    if (route === 'mainland-hk') return ['hk-entry-cert-window'];
    if (route === 'mainland-macau') return ['mo-entry-cert-window'];
    return ['cn-entry-cert-window'];
  }
  if (id === 'entry-permit') return route === 'mainland-hk' ? ['hk-permit-workdays'] : ['mo-permit'];
  if (id === 'return-cert') return route === 'mainland-hk' ? ['hk-exit-cert-window'] : ['mo-exit-cert'];
  if (id === 'hk-exit-cert') return ['hk-exit-cert-window'];
  if (id === 'hk-endorsement') return ['hk-endorsement'];
  if (id === 'mo-exit-cert') return ['mo-exit-cert'];
  return MATERIAL_POLICY_IDS[id] ?? [];
}

export function checkMaterials(input: PetInput, today: string): MaterialStatus[] {
  const rules = makeRuleBook(input.route);
  return buildMaterials(input, rules, today).map((m) => ({
    id: m.id,
    label: m.label,
    status: m.status,
    due: m.due,
    policyIds: materialPolicyIds(m.id, input.route),
  }));
}

export interface SolveTripInput {
  route: RouteId;
  species: 'dog' | 'cat';
  travelDate?: string;
  petCount?: number;
  partySize?: number;
  today?: string;
}

export function solveTrip(raw: SolveTripInput): SolveTripResult {
  const today = raw.today ?? new Date().toISOString().slice(0, 10);
  const input = PetInputSchema.parse({
    route: raw.route,
    species: raw.species,
    travelDate: raw.travelDate,
    petCount: raw.petCount ?? 1,
    partySize: raw.partySize ?? 1,
  });
  const rules = makeRuleBook(input.route);
  const timeline = solveTimeline(input, rules, today);
  const blockers = screenRedlines(input, rules, today)
    .filter((r) => r.severity === 'danger')
    .map((r) => ({ code: r.code, text: r.detail, policyIds: r.policyIds }));

  const status: SolveTripResult['status'] =
    blockers.length > 0 ? 'blocked' : timeline.gapDays < 0 ? 'conditional' : 'feasible';

  return { status, earliestDate: timeline.earliestDate, gapDays: timeline.gapDays, blockers };
}
