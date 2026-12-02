import { z } from 'zod';

// ============================================================================
// Pet cross-border scenario contract
// ============================================================================

export const RouteIdSchema = z.enum([
  'mainland-macau',
  'mainland-hk',
  'hk-mainland',
  'macau-mainland',
]);
export type RouteId = z.infer<typeof RouteIdSchema>;

export const PetSpeciesSchema = z.enum(['dog', 'cat']);
export type PetSpecies = z.infer<typeof PetSpeciesSchema>;

export const PetTransportSchema = z.enum(['land_self_drive', 'air_cargo']);
export type PetTransport = z.infer<typeof PetTransportSchema>;

export const PetPurposeSchema = z.enum(['trip', 'relocate']);
export type PetPurpose = z.infer<typeof PetPurposeSchema>;

const IsoDate = z.string().date('expected a valid calendar date (YYYY-MM-DD)');

export const PetInputSchema = z.object({
  route: RouteIdSchema,
  species: PetSpeciesSchema,
  petCount: z.coerce.number().int().min(1).max(3).default(1),
  partySize: z.coerce.number().int().min(1).max(9).default(1),
  travelDate: IsoDate.optional(),
  transport: PetTransportSchema.default('land_self_drive'),
  purpose: PetPurposeSchema.default('trip'),
  chip: z
    .object({
      id: z.string().trim().optional(),
      standard: z.enum(['iso11784_11785', 'avids', 'unknown']).default('unknown'),
      readOk: z.boolean().optional(),
      implantedOn: IsoDate.optional(),
    })
    .default({}),
  rabies: z
    .object({
      firstShotOn: IsoDate.optional(),
      latestShotOn: IsoDate.optional(),
    })
    .default({}),
  titer: z
    .object({
      sampledOn: IsoDate.optional(),
      lab: z.string().trim().optional(),
      valueIuMl: z.coerce.number().optional(),
    })
    .default({}),
  vaccinesUpToDate: z.boolean().optional(),
  pregnantWeeks: z.coerce.number().min(0).max(9).optional(),
  ageDays: z.coerce.number().int().min(0).optional(),
  breed: z.string().trim().optional(),
});
export type PetInput = z.infer<typeof PetInputSchema>;

// ============================================================================
// Result payload: StandardCalcResult.extra.pet
// ============================================================================

export const PetReasonSchema = z.object({
  code: z.string(),
  text: z.string(),
  policyIds: z.array(z.string()),
});
export type PetReason = z.infer<typeof PetReasonSchema>;

export const PetFeasibilitySchema = z.object({
  status: z.enum(['feasible', 'conditional', 'blocked']),
  earliestDate: IsoDate,
  gapDays: z.number().int(),
  anchor: z.enum(['titerSampledOn', 'firstShotOn', 'latestShotOn', 'none']),
  reasons: z.array(PetReasonSchema),
});
export type PetFeasibility = z.infer<typeof PetFeasibilitySchema>;

export const PetTouchpointSchema = z.object({
  seq: z.number().int().min(1).max(4),
  title: z.string(),
  window: z.object({ from: IsoDate, to: IsoDate }).nullable(),
  docs: z.array(z.string()),
  place: z.string(),
  feeHkd: z.number().optional(),
  policyIds: z.array(z.string()),
  pending: z.boolean().optional(),
});
export type PetTouchpoint = z.infer<typeof PetTouchpointSchema>;

export const PetMaterialSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(['have', 'missing', 'expired', 'pending']),
  due: IsoDate.optional(),
  note: z.string().optional(),
});
export type PetMaterial = z.infer<typeof PetMaterialSchema>;

export const PetRedlineSchema = z.object({
  code: z.string(),
  severity: z.enum(['danger', 'warning']),
  title: z.string(),
  detail: z.string(),
  policyIds: z.array(z.string()),
});
export type PetRedline = z.infer<typeof PetRedlineSchema>;

export const PetPendingSchema = z.object({
  topic: z.string(),
  hotline: z.string(),
  policyIds: z.array(z.string()),
});
export type PetPending = z.infer<typeof PetPendingSchema>;

export const PetCostSchema = z.object({
  totalHkd: z.number(),
  items: z.array(z.object({ label: z.string(), hkd: z.number() })),
});
export type PetCost = z.infer<typeof PetCostSchema>;

export const PetPolicyRefSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(['confirmed', 'pending']),
  authorityLevel: z.enum(['A', 'B', 'C']).optional(),
  effectiveFrom: z.string().optional(),
  sources: z.array(z.object({ name: z.string(), url: z.string().url() })).default([]),
});
export type PetPolicyRef = z.infer<typeof PetPolicyRefSchema>;

export const PetExtraSchema = z.object({
  route: RouteIdSchema,
  asOf: IsoDate,
  feasibility: PetFeasibilitySchema,
  touchpoints: z.array(PetTouchpointSchema),
  materials: z.array(PetMaterialSchema),
  redlines: z.array(PetRedlineSchema),
  pending: z.array(PetPendingSchema),
  policyRefs: z.array(PetPolicyRefSchema).default([]),
  cost: PetCostSchema.optional(),
  assumptions: z.array(z.string()),
});
export type PetExtra = z.infer<typeof PetExtraSchema>;
