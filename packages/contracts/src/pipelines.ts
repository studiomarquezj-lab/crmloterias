import { z } from 'zod';
import { CurrencyCodeSchema } from './contacts.js';

export const CreateOpportunitySchema = z.object({
  pipelineId: z.string().uuid(),
  stageId: z.string().uuid().optional(),
  contactId: z.string().uuid(),
  title: z.string().trim().min(2).max(180),
  estimatedValue: z.coerce.number().nonnegative().default(0),
  currency: CurrencyCodeSchema,
  referenceUsd: z.coerce.number().nonnegative().optional().nullable(),
  exchangeRateBcv: z.coerce.number().positive().optional().nullable(),
});

export type CreateOpportunityInput = z.infer<typeof CreateOpportunitySchema>;

export const MoveOpportunityStageSchema = z.object({
  stageId: z.string().uuid(),
  lostReason: z.string().trim().max(255).optional().nullable(),
});

export type MoveOpportunityStageInput = z.infer<typeof MoveOpportunityStageSchema>;

export const UpdateOpportunitySchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  estimatedValue: z.coerce.number().nonnegative().optional(),
  currency: CurrencyCodeSchema.optional(),
  referenceUsd: z.coerce.number().nonnegative().optional().nullable(),
  exchangeRateBcv: z.coerce.number().positive().optional().nullable(),
  ownerUserId: z.string().uuid().optional().nullable(),
});

export type UpdateOpportunityInput = z.infer<typeof UpdateOpportunitySchema>;
