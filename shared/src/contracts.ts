import { z } from 'zod';
import { PetSpeciesSchema, RouteIdSchema } from './pet.js';

// ============================================================================
// 1. Scenario Identity & Plugin Metadata
// ============================================================================
export const ScenarioIdSchema = z.enum(['pet']);
export type ScenarioId = z.infer<typeof ScenarioIdSchema>;

export const PresetSchema = z.object({
  id: z.string(),
  scenario: ScenarioIdSchema,
  title: z.string(),
  subtitle: z.string(),
  badge: z.string(),
  input: z.record(z.unknown()),
});
export type ScenarioPreset = z.infer<typeof PresetSchema>;

export const ModuleMetaSchema = z.object({
  id: ScenarioIdSchema,
  name: z.string(),
  shortName: z.string(),
  tagline: z.string(),
  icon: z.string(),
  dataAsOf: z.string(),
  presets: z.array(PresetSchema),
  referenceData: z.record(z.unknown()).optional(),
});
export type ModuleMeta = z.infer<typeof ModuleMetaSchema>;

// ============================================================================
// 2. Unified Calculation Result Contract
// ============================================================================
export const AlertSeveritySchema = z.enum(['info', 'warning', 'danger']);
export const MetricToneSchema = z.enum(['neutral', 'positive', 'warning', 'danger']);

export const MetricCardSchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.string(),
  subtext: z.string().optional(),
  tone: MetricToneSchema.default('neutral'),
});
export type MetricCard = z.infer<typeof MetricCardSchema>;

export const CostBarItemSchema = z.object({
  label: z.string(),
  baselineHkd: z.number(),
  crossBorderHkd: z.number(),
  note: z.string().optional(),
});
export type CostBarItem = z.infer<typeof CostBarItemSchema>;

export const TimelineSegmentSchema = z.object({
  label: z.string(),
  minutes: z.number(),
  color: z.string().optional(),
});
export type TimelineSegment = z.infer<typeof TimelineSegmentSchema>;

export const RadarPointSchema = z.object({
  axis: z.string(),
  baseline: z.number().min(0).max(100),
  crossBorder: z.number().min(0).max(100),
});
export type RadarPoint = z.infer<typeof RadarPointSchema>;

export const RuleAlertSchema = z.object({
  id: z.string(),
  severity: AlertSeveritySchema,
  title: z.string(),
  detail: z.string(),
  citationLabel: z.string().optional(),
  citationUrl: z.string().optional(),
});
export type RuleAlert = z.infer<typeof RuleAlertSchema>;

export const RecommendationItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  tags: z.array(z.string()),
  highlight: z.string(),
  detail: z.string(),
  officialUrl: z.string().optional(),
  meta: z.record(z.string()).optional(),
});
export type RecommendationItem = z.infer<typeof RecommendationItemSchema>;

export const StandardCalcResultSchema = z.object({
  scenario: ScenarioIdSchema,
  computedAt: z.string(),
  dataAsOf: z.string(),
  fxRateHkdToRmb: z.number(),
  verdict: z.object({
    level: z.enum(['recommended', 'caution', 'not_recommended']),
    headline: z.string(),
    summary: z.string(),
    score: z.number().min(0).max(100),
  }),
  metrics: z.array(MetricCardSchema),
  costComparison: z.object({
    unitLabel: z.string(), // e.g. '每月 (HKD)' or '单次行程 (HKD)'
    baselineLabel: z.string(),
    crossBorderLabel: z.string(),
    baselineTotalHkd: z.number(),
    crossBorderTotalHkd: z.number(),
    netSavingHkd: z.number(),
    items: z.array(CostBarItemSchema),
  }),
  segments: z.array(TimelineSegmentSchema).optional(),
  radar: z.array(RadarPointSchema),
  alerts: z.array(RuleAlertSchema),
  recommendations: z.array(RecommendationItemSchema),
  extra: z.record(z.unknown()).optional(),
});
export type StandardCalcResult = z.infer<typeof StandardCalcResultSchema>;

export const CalculateRequestSchema = z.object({
  scenario: ScenarioIdSchema,
  input: z.record(z.unknown()),
});
export type CalculateRequest = z.infer<typeof CalculateRequestSchema>;

// ============================================================================
// 3. Dual Intel Compare Contract (「官方政策口径 × 知乎真实体感」)
// ============================================================================
export const OfficialFactSchema = z.object({
  title: z.string(),
  summary: z.string(),
  sourceName: z.string(),
  authorityLevel: z.string().optional(),
  url: z.string(),
  publishTime: z.string().optional(),
});
export type OfficialFact = z.infer<typeof OfficialFactSchema>;

export const CommunityVoiceSchema = z.object({
  title: z.string(),
  authorName: z.string(),
  authorBadge: z.string().optional(),
  voteUpCount: z.number(),
  commentCount: z.number(),
  sentiment: z.enum(['pro', 'con', 'mixed']),
  excerpt: z.string(),
  topComments: z.array(z.string()),
  url: z.string(),
});
export type CommunityVoice = z.infer<typeof CommunityVoiceSchema>;

export const GapAlertSchema = z.object({
  title: z.string(),
  policyClaim: z.string(),
  communityReality: z.string(),
  actionableTip: z.string(),
});
export type GapAlert = z.infer<typeof GapAlertSchema>;

export const IntelCompareRequestSchema = z.object({
  scenario: ScenarioIdSchema,
  input: z.record(z.unknown()),
  focusTopic: z.string().optional(),
  forceRefresh: z.boolean().optional(),
});
export type IntelCompareRequest = z.infer<typeof IntelCompareRequestSchema>;

export const IntelCompareResponseSchema = z.object({
  scenario: ScenarioIdSchema,
  officialFacts: z.array(OfficialFactSchema),
  communityVoices: z.array(CommunityVoiceSchema),
  gapAlerts: z.array(GapAlertSchema),
  meta: z.object({
    cached: z.boolean(),
    degraded: z.boolean(),
    degradedReason: z.string().optional(),
    generatedBy: z.string(),
    fetchedAt: z.string(),
    globalQuery: z.string(),
    zhihuQuery: z.string(),
  }),
});
export type IntelCompareResponse = z.infer<typeof IntelCompareResponseSchema>;

// ============================================================================
// 4. Cross-Cultural Action Card Contract (粤普/繁简/适老行动卡)
// ============================================================================
export const CardStyleSchema = z.enum([
  'sc_standard',
  'tc_formal',
  'tc_cantonese_friendly',
]);
export type CardStyle = z.infer<typeof CardStyleSchema>;

export const ActionCardRequestSchema = z.object({
  scenario: ScenarioIdSchema,
  input: z.record(z.unknown()),
  calcResult: StandardCalcResultSchema.optional(),
  style: CardStyleSchema.default('tc_cantonese_friendly'),
  seniorFriendly: z.boolean().default(false),
});
export type ActionCardRequest = z.infer<typeof ActionCardRequestSchema>;

export const ActionCardResponseSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  style: CardStyleSchema,
  seniorFriendly: z.boolean(),
  badge: z.string(),
  sections: z.array(
    z.object({
      heading: z.string(),
      bullets: z.array(z.string()),
    })
  ),
  checklist: z.array(z.string()),
  emergencyNotes: z.array(z.string()),
  disclaimer: z.string(),
  generatedBy: z.string(),
  generatedAt: z.string(),
});
export type ActionCardResponse = z.infer<typeof ActionCardResponseSchema>;

// ============================================================================
// 5. Contextual Streaming Advisor Contract (SSE)
// ============================================================================
export const ChatModelTierSchema = z.enum(['fast', 'deep', 'zhida']);
export type ChatModelTier = z.infer<typeof ChatModelTierSchema>;

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(4000),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const ChatStreamRequestSchema = z.object({
  scenario: ScenarioIdSchema,
  modelTier: ChatModelTierSchema.default('fast'),
  messages: z.array(ChatMessageSchema).min(1).max(20),
  contextSummary: z.string().max(4000).optional(),
});
export type ChatStreamRequest = z.infer<typeof ChatStreamRequestSchema>;

// ============================================================================
// 6. Auth (Zhihu OAuth + Mock) & Saved Plans / PK Contract
// ============================================================================
export const AuthUserSchema = z.object({
  id: z.string(), // lossless stringified uid or mock id
  fullname: z.string(),
  avatarUrl: z.string().optional(),
  headline: z.string().optional(),
  provider: z.enum(['zhihu', 'mock', 'guest']),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const SavedPlanSchema = z.object({
  id: z.string(),
  userId: z.string(),
  scenario: ScenarioIdSchema,
  title: z.string().min(1).max(80),
  input: z.record(z.unknown()),
  calcResult: StandardCalcResultSchema,
  actionCard: ActionCardResponseSchema.optional(),
  createdAt: z.string(),
});
export type SavedPlan = z.infer<typeof SavedPlanSchema>;

export const SavePlanRequestSchema = z.object({
  scenario: ScenarioIdSchema,
  title: z.string().min(1).max(80),
  input: z.record(z.unknown()),
  calcResult: StandardCalcResultSchema,
  actionCard: ActionCardResponseSchema.optional(),
});
export type SavePlanRequest = z.infer<typeof SavePlanRequestSchema>;

export const PlanCompareRequestSchema = z.object({
  planIds: z.tuple([z.string(), z.string()]),
});
export type PlanCompareRequest = z.infer<typeof PlanCompareRequestSchema>;

export const PlanCompareResponseSchema = z.object({
  plans: z.tuple([SavedPlanSchema, SavedPlanSchema]),
  winnerPlanId: z.string().nullable(),
  verdictTitle: z.string(),
  verdictSummary: z.string(),
  dimensions: z.array(
    z.object({
      dimension: z.string(),
      planA: z.string(),
      planB: z.string(),
      advantage: z.enum(['A', 'B', 'tie']),
    })
  ),
  generatedBy: z.string(),
});
export type PlanCompareResponse = z.infer<typeof PlanCompareResponseSchema>;

// ============================================================================
// 7. Live Status (Free HK Gov Open Data + FX Rate)
// ============================================================================
export const LiveStatusResponseSchema = z.object({
  fxRateHkdToRmb: z.number(),
  fxSource: z.string(),
  hkoWarnings: z.array(
    z.object({
      name: z.string(),
      code: z.string(),
      issueTime: z.string().optional(),
    })
  ),
  borderSummary: z.array(
    z.object({
      name: z.string(),
      status: z.enum(['normal', 'busy', 'very_busy', 'unknown']),
      detail: z.string(),
    })
  ),
  updatedAt: z.string(),
  sourceStatus: z.object({
    weather: z.enum(['live', 'unavailable']),
    border: z.enum(['live', 'unavailable']),
    fx: z.enum(['live', 'fallback']),
  }).optional(),
});
export type LiveStatusResponse = z.infer<typeof LiveStatusResponseSchema>;

// ============================================================================
// 8. Guide Check (攻略体检：抽取由 LLM，判定由政策包纯函数)
// ============================================================================
export const GuideVerdictSchema = z.enum([
  'contradicted',
  'outdated',
  'overgeneralized',
  'pending',
  'consistent',
]);
export type GuideVerdict = z.infer<typeof GuideVerdictSchema>;

export const GuideEvidenceSchema = z.object({
  policyId: z.string(),
  title: z.string(),
  authorityLevel: z.enum(['A', 'B', 'C']),
  effectiveFrom: z.string().optional(),
  url: z.string().url().optional(),
});
export type GuideEvidence = z.infer<typeof GuideEvidenceSchema>;

export const GuideClaimResultSchema = z.object({
  id: z.string(),
  quote: z.string().min(1),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  topic: z.string(),
  verdict: GuideVerdictSchema,
  asserted: z.string(),
  actual: z.string().optional(),
  advice: z.string(),
  evidence: z.array(GuideEvidenceSchema),
  confidence: z.number().min(0).max(1),
});
export type GuideClaimResult = z.infer<typeof GuideClaimResultSchema>;

export const GuideCheckRequestSchema = z.object({
  route: RouteIdSchema,
  species: PetSpeciesSchema,
  text: z.string().trim().min(1).max(4000),
  articleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type GuideCheckRequest = z.infer<typeof GuideCheckRequestSchema>;

export const GuideCheckResponseSchema = z.object({
  summary: z.object({
    total: z.number().int().min(0),
    contradicted: z.number().int().min(0),
    outdated: z.number().int().min(0),
    overgeneralized: z.number().int().min(0),
    pending: z.number().int().min(0),
    consistent: z.number().int().min(0),
    score: z.number().min(0).max(100).nullable(),
  }),
  claims: z.array(GuideClaimResultSchema).max(12),
  meta: z.object({
    asOf: z.string(),
    generatedBy: z.string(),
    degraded: z.boolean(),
    modelCalls: z.number().int().min(0),
    toolCalls: z.number().int().min(0),
    latencyMs: z.number().int().min(0),
    trace: z.array(
      z.object({
        tool: z.string(),
        keyword: z.string().optional(),
        hits: z.number().int().min(0),
        ms: z.number().int().min(0),
      })
    ),
  }),
});
export type GuideCheckResponse = z.infer<typeof GuideCheckResponseSchema>;
