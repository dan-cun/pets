import { z } from 'zod';
import { RouteIdSchema } from '@baybridge/shared';

export const PolicySourceSchema = z.object({
  name: z.string(),
  url: z.string().url(),
  effectiveFrom: z.string().optional(),
});

export const PolicyRuleSchema = z.object({
  id: z.string(),
  kind: z.enum(['species', 'timing', 'document', 'limit', 'transport', 'port', 'risk']),
  status: z.enum(['confirmed', 'pending']),
  title: z.string(),
  value: z.record(z.unknown()),
  note: z.string().optional(),
  authorityLevel: z.enum(['A', 'B', 'C']).optional(),
  sources: z.array(PolicySourceSchema).default([]),
});

export const PolicyPackSchema = z.object({
  packId: z.string(),
  route: RouteIdSchema.optional(),
  version: z.string(),
  dataAsOf: z.string(),
  authorityLevel: z.enum(['A', 'B', 'C']),
  sources: z.array(PolicySourceSchema).default([]),
  rules: z.array(PolicyRuleSchema).min(1),
});

export type PolicySource = z.infer<typeof PolicySourceSchema>;
export type PolicyRule = z.infer<typeof PolicyRuleSchema>;
export type PolicyPack = z.infer<typeof PolicyPackSchema>;
