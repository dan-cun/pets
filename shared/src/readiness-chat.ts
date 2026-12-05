import { z } from 'zod';
import { PetInputSchema } from './pet.js';
import { PetReadinessResponseSchema } from './readiness.js';

export const ReadinessChatRequestSchema = z.object({
  sessionId: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  // 档案仅作会话提示，不能充当已确认答案；状态只存于后端。
  context: PetInputSchema.optional(),
  message: z.string().trim().max(4000).default(''),
}).refine((v) => v.sessionId || v.context, '新会话需要档案上下文');
export type ReadinessChatRequest = z.infer<typeof ReadinessChatRequestSchema>;

export const ReadinessChatResponseSchema = z.object({
  sessionId: z.string(),
  reply: z.string(),
  phase: z.enum(['collecting', 'needs_review', 'complete']),
  coverage: z.object({ required: z.number().int(), covered: z.number().int(), unresolved: z.number().int() }),
  missing: z.array(z.object({ field: z.string(), question: z.string() })),
  facts: z.array(z.object({ field: z.string(), label: z.string(), value: z.string() })),
  policyChecks: z.array(z.object({
    id: z.string(), title: z.string(), status: z.enum(['explicit_requirement', 'pending']),
    detail: z.string(), resolution: z.enum(['met', 'not_met', 'unresolved']), url: z.string().url().optional(),
  })),
  assessment: PetReadinessResponseSchema.nullable(),
  confirmedInput: PetInputSchema.optional(),
  meta: z.object({
    asOf: z.string(), policyVersion: z.string(), generatedBy: z.string(),
    modelCalls: z.number().int(), basis: z.literal('self_reported'),
  }),
});
export type ReadinessChatResponse = z.infer<typeof ReadinessChatResponseSchema>;
