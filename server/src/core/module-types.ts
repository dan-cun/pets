import type {
  ActionCardResponse,
  CardStyle,
  GapAlert,
  CommunityVoice,
  ModuleMeta,
  OfficialFact,
  ScenarioId,
  StandardCalcResult,
} from '@baybridge/shared';

export interface CalcContext {
  fxRateHkdToRmb: number;
  /** ISO date (YYYY-MM-DD) injected for deterministic timeline tests. */
  today?: string;
}

export interface ModuleFallbackIntel {
  officialFacts: OfficialFact[];
  communityVoices: CommunityVoice[];
  gapAlerts: GapAlert[];
}

export interface ScenarioBackendModule {
  readonly id: ScenarioId;
  readonly meta: ModuleMeta;

  /** Deterministic, millisecond-fast calculation + policy red-light rules */
  calculate(rawInput: Record<string, unknown>, ctx: CalcContext): StandardCalcResult;

  /** Build high-precision queries for Zhihu global_search + zhihu_search */
  buildSearchQueries(
    rawInput: Record<string, unknown>,
    focusTopic?: string
  ): { globalQuery: string; zhihuQuery: string };

  /** Build cross-cultural Action Card prompts routed to gpt-6.1-sol */
  buildCardPrompt(
    rawInput: Record<string, unknown>,
    calcResult: StandardCalcResult,
    style: CardStyle,
    seniorFriendly: boolean
  ): { systemPrompt: string; userPrompt: string };

  /** Verified 2026 fallback intel when offline or rate-limited */
  readonly fallbackIntel: ModuleFallbackIntel;

  /** Deterministic fallback Action Card if LLM key is not configured */
  fallbackActionCard(
    rawInput: Record<string, unknown>,
    calcResult: StandardCalcResult,
    style: CardStyle,
    seniorFriendly: boolean
  ): ActionCardResponse;
}
