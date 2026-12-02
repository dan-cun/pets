import type { ScenarioId } from '@baybridge/shared';
import type { ScenarioBackendModule } from './module-types.js';
import { petModule } from '../modules/pet/index.js';

export const moduleRegistry: Record<ScenarioId, ScenarioBackendModule> = {
  pet: petModule,
};

export function getModule(id: ScenarioId): ScenarioBackendModule {
  return moduleRegistry[id];
}

export const allModules: ScenarioBackendModule[] = Object.values(moduleRegistry);
