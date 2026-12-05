import { z } from 'zod';
import { PetInputSchema } from './pet.js';

export const JOURNEY_STAGES = ['profile', 'health', 'documents', 'departure', 'exit', 'entry', 'quarantine'] as const;
export const JourneyStageSchema = z.enum(JOURNEY_STAGES);
export type JourneyStage = z.infer<typeof JourneyStageSchema>;
const date = z.string().date();
export const JourneyDocumentSchema = z.object({
  confirmed: z.boolean().default(false),
  issuedOn: date.optional(), expiresOn: date.optional(),
  reference: z.string().trim().max(500).default(''),
  officiallyConfirmed: z.boolean().default(false),
  notApplicable: z.boolean().default(false),
});
export const JourneyRecordsSchema = z.object({
  documents: z.record(z.string().max(100), JourneyDocumentSchema).default({}),
  policyConfirmations: z.record(z.string().max(100), z.object({ confirmed: z.boolean(), reference: z.string().trim().max(500) })).default({}),
  originalsConfirmed: z.boolean().default(false), transportConfirmed: z.boolean().default(false),
  exitConfirmed: z.boolean().default(false), entryConfirmed: z.boolean().default(false), arrived: z.boolean().default(false),
  actualEntryOn: date.optional(),
  actualQuarantine: z.enum(['unknown', 'required', 'not_required']).default('unknown'),
  quarantineReleased: z.boolean().default(false), quarantineReleasedOn: date.optional(),
  quarantineReleaseReference: z.string().trim().max(500).default(''),
});
export type JourneyRecords = z.infer<typeof JourneyRecordsSchema>;
export const JourneyCreateSchema = z.object({ name: z.string().trim().min(1).max(30), input: PetInputSchema }).strict();
export const JourneyUpdateSchema = z.object({
  name: z.string().trim().min(1).max(30).optional(), input: PetInputSchema.optional(),
  records: JourneyRecordsSchema.optional(),
  revision: z.number().int().nonnegative(),
}).strict();
export const JourneyAdvanceSchema = z.object({ stage: JourneyStageSchema, confirmed: z.literal(true), revision: z.number().int().nonnegative() }).strict();
export const JourneySchema = z.object({
  id: z.string().uuid(), name: z.string(), input: PetInputSchema, records: JourneyRecordsSchema,
  currentStage: JourneyStageSchema, completedStages: z.array(JourneyStageSchema),
  quarantineStatus: z.enum(['unknown', 'required', 'not_required', 'released']),
  arrived: z.boolean(), finishedAt: z.string().nullable(),
  createdAt: z.string(), updatedAt: z.string(), revision: z.number().int().nonnegative(),
  policyVersion: z.string(), gate: z.object({ allowed: z.boolean(), reasons: z.array(z.string()) }),
});
export type PetJourney = z.infer<typeof JourneySchema>;
export const JourneyPhotoSchema = z.object({
  id: z.string().uuid(), journeyId: z.string().uuid(), stage: JourneyStageSchema,
  caption: z.string(), createdAt: z.string(), mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']), size: z.number().int().positive(),
});
export type JourneyPhoto = z.infer<typeof JourneyPhotoSchema>;
export const JOURNEY_PHOTO_LIMITS = { maxBytes: 8 * 1024 * 1024, maxPerJourney: 140, maxPerUser: 300, maxUserBytes: 256 * 1024 * 1024 } as const;
