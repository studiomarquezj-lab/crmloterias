import { z } from 'zod';
import { CurrencyCodeSchema } from './contacts.js';

export const Betf4AdapterModeSchema = z.enum(['MOCK', 'HYBRID', 'API']);
export type Betf4AdapterMode = z.infer<typeof Betf4AdapterModeSchema>;

export const Betf4PlayerSummarySchema = z.object({
  externalId: z.string(),
  fullName: z.string(),
  status: z.enum(['ACTIVE', 'BLOCKED', 'INACTIVE', 'UNKNOWN']),
  currency: CurrencyCodeSchema,
  availableBalance: z.number().nonnegative().optional(),
  totalVolume30d: z.number().nonnegative().optional(),
  lastActivityAt: z.string().datetime().nullable().optional(),
  syncedAt: z.string().datetime(),
  source: z.enum(['API', 'MANUAL', 'MOCK']),
});

export type Betf4PlayerSummary = z.infer<typeof Betf4PlayerSummarySchema>;

export const Betf4ManualActionSchema = z.object({
  contactId: z.string().uuid(),
  actionType: z.enum([
    'RECHARGE_CONFIRMED',
    'PRIZE_PAYOUT_CONFIRMED',
    'TICKET_ISSUE_REPORTED',
    'ACCOUNT_LINKED',
  ]),
  amount: z.number().nonnegative().optional(),
  currency: CurrencyCodeSchema,
  referenceCode: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export type Betf4ManualActionInput = z.infer<typeof Betf4ManualActionSchema>;

/**
 * Puerto Anti-Corrupción (ACL) para Betf4.
 * Etapa 1 enfocada 100% en Jugadores (B2C).
 */
export interface IBetf4PlayerGateway {
  readonly mode: Betf4AdapterMode;
  findPlayerByPhoneOrDoc(query: {
    phoneE164?: string;
    documentNumber?: string;
  }): Promise<Betf4PlayerSummary | null>;
  getPlayerSummary(externalId: string): Promise<Betf4PlayerSummary | null>;
}
