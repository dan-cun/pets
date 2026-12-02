import type { ScenarioId } from '@baybridge/shared';
import type { FrontendModule } from './types';
import { petModule } from './pet/PetModule';

export const frontendModules: Record<ScenarioId, FrontendModule> = {
  pet: petModule,
};
