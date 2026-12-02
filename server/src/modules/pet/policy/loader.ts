import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { RouteId } from '@baybridge/shared';
import { PolicyPackSchema, type PolicyPack, type PolicyRule } from './schema.js';

function readPack(file: string): PolicyPack {
  const path = fileURLToPath(new URL(`./${file}`, import.meta.url));
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new Error(`[pet] cannot read policy pack ${file}: ${err instanceof Error ? err.message : 'unknown'}`);
  }
  const parsed = PolicyPackSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`[pet] invalid policy pack ${file}: ${parsed.error.message}`);
  }
  return parsed.data;
}

export const sharedPack: PolicyPack = readPack('shared.json');

const routePacks: Record<RouteId, PolicyPack> = {
  'mainland-macau': readPack('cn-mo-2026.json'),
  'mainland-hk': readPack('cn-hk-iiia-2025.json'),
  'hk-mainland': readPack('hk-cn.json'),
  'macau-mainland': readPack('mo-cn.json'),
};

export function getRoutePack(route: RouteId): PolicyPack {
  return routePacks[route];
}

export function getPendingRules(route: RouteId): PolicyRule[] {
  return [...sharedPack.rules, ...routePacks[route].rules].filter((r) => r.status === 'pending');
}

export interface RuleBook {
  get(id: string): PolicyRule | undefined;
  num(id: string, key: string): number | undefined;
  text(id: string, key: string): string | undefined;
  list(id: string, key: string): string[] | undefined;
  bool(id: string, key: string): boolean | undefined;
  readonly asOf: string;
  readonly packId: string;
}

export function makeRuleBook(route: RouteId): RuleBook {
  const pack = getRoutePack(route);
  const byId = new Map<string, PolicyRule>();
  for (const source of [sharedPack, pack]) {
    for (const rule of source.rules) byId.set(rule.id, rule);
  }

  const value = (id: string, key: string): unknown => byId.get(id)?.value[key];

  return {
    get: (id) => byId.get(id),
    num(id, key) {
      const v = value(id, key);
      return typeof v === 'number' ? v : undefined;
    },
    text(id, key) {
      const v = value(id, key);
      return typeof v === 'string' ? v : undefined;
    },
    list(id, key) {
      const v = value(id, key);
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined;
    },
    bool(id, key) {
      const v = value(id, key);
      return typeof v === 'boolean' ? v : undefined;
    },
    asOf: pack.dataAsOf,
    packId: pack.packId,
  };
}
