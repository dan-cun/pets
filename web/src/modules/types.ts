import type { ComponentType } from 'react';
import type { ModuleMeta, ScenarioId, StandardCalcResult } from '@baybridge/shared';
import type { Field } from '../lib/fields';

export interface ExtraProps {
  result: StandardCalcResult;
  onAction?: () => void;
  onAsk?: () => void;
}

export interface FrontendModule {
  id: ScenarioId;
  fields: (meta: ModuleMeta) => Field[];
  Extra?: ComponentType<ExtraProps>;
}
