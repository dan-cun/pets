import type { ModuleMeta, ScenarioId, StandardCalcResult } from '@baybridge/shared';
import { workspaceLocalStorage as localStorage } from './游客空间';

const RESULT_PREFIX = 'bb.lastResult.';
const MODULES_KEY = 'bb.lastModules.v1';
const INPUTS_KEY = 'bb.lastInputs.v1';
const SCENARIOS: ScenarioId[] = ['pet'];

export function readCachedResults(): Partial<Record<ScenarioId, StandardCalcResult>> {
  const cached: Partial<Record<ScenarioId, StandardCalcResult>> = {};
  for (const id of SCENARIOS) {
    try {
      const raw = localStorage.getItem(`${RESULT_PREFIX}${id}`);
      if (raw) cached[id] = JSON.parse(raw) as StandardCalcResult;
    } catch {
      // ignore corrupted cache entries
    }
  }
  return cached;
}

export function writeCachedResult(scenario: ScenarioId, result: StandardCalcResult): void {
  try {
    localStorage.setItem(`${RESULT_PREFIX}${scenario}`, JSON.stringify(result));
  } catch {
    // storage full or unavailable — result still lives in memory
  }
}

function isModuleMeta(value: unknown): value is ModuleMeta {
  if (!value || typeof value !== 'object') return false;
  const meta = value as Partial<ModuleMeta>;
  return typeof meta.id === 'string' && typeof meta.shortName === 'string' && Array.isArray(meta.presets);
}

export function readCachedModules(): ModuleMeta[] {
  try {
    const raw = localStorage.getItem(MODULES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is ModuleMeta => isModuleMeta(v) && v.id === 'pet') : [];
  } catch {
    return [];
  }
}

export function writeCachedModules(modules: ModuleMeta[]): void {
  try {
    localStorage.setItem(MODULES_KEY, JSON.stringify(modules));
  } catch {
    // best-effort cache
  }
}

export function readCachedInputs(): Record<string, Record<string, unknown>> {
  try {
    const raw = localStorage.getItem(INPUTS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, Record<string, unknown>>;
  } catch {
    return {};
  }
}

export function writeCachedInputs(inputs: Record<string, Record<string, unknown>>): void {
  try {
    localStorage.setItem(INPUTS_KEY, JSON.stringify(inputs));
  } catch {
    // best-effort cache
  }
}
