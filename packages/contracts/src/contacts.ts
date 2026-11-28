import { z } from 'zod';

/**
 * Normaliza teléfonos escritos de forma humana en Venezuela / Latam:
 * - "424 6498442"      -> "+584246498442"
 * - "0424-649-8442"    -> "+584246498442"
 * - "+58 (424) 6498442"-> "+584246498442"
 * - "584246498442"     -> "+584246498442"
 * - "+57 300 123 4567" -> "+573001234567"
 */
export function normalizePhoneE164(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return trimmed;

  if (hasPlus) {
    return `+${digits}`;
  }
  // Venezuela local con 0 inicial (ej. 04246498442 -> +584246498442)
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+58${digits.slice(1)}`;
  }
  // Venezuela local sin 0 inicial (ej. 4246498442 -> +584246498442)
  if (digits.length === 10 && /^4(12|14|16|24|26)/.test(digits)) {
    return `+58${digits}`;
  }
  // Ya incluye código país sin '+' (ej. 584246498442)
  if (digits.length >= 11 && digits.length <= 15) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

export const PhoneE164Schema = z.preprocess(
  (val) => (typeof val === 'string' ? normalizePhoneE164(val) : val),
  z
    .string()
    .regex(/^\+[1-9]\d{7,14}$/, 'Número de teléfono inválido (ej. 0424 6498442 o +584246498442)'),
);

/**
 * Documento de identidad regional (ignora puntos, espacios y guiones: "18.456.789" -> "18456789").
 */
export const VenezuelanIdDocSchema = z.object({
  type: z.enum(['V', 'E', 'P', 'CC', 'CPF']),
  number: z.preprocess(
    (val) => (typeof val === 'string' ? val.replace(/[\s.-]/g, '').trim() : val),
    z.string().min(5, 'Documento muy corto').max(20, 'Documento muy largo'),
  ),
});

export const CurrencyCodeSchema = z.enum(['VES', 'USD', 'COP', 'BRL']).default('VES');
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const PaymentMethodSchema = z.enum([
  'PAGO_MOVIL',
  'TRANSFERENCIA',
  'ZELLE',
  'BINANCE',
  'NEQUI',
  'DAVIPLATA',
  'BANCOLOMBIA',
  'PIX',
]);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const ContactTypeSchema = z.enum([
  'PLAYER_B2C',
  'AGENCY_LEAD_B2B',
  'AGENCY_ACTIVE_B2B',
  'BOTH',
]);

export const CreateContactB2CSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  phoneE164: PhoneE164Schema,
  email: z.string().trim().email().toLowerCase().optional().nullable(),
  idDoc: VenezuelanIdDocSchema.optional().nullable(),
  betf4PlayerId: z.string().trim().max(100).optional().nullable(),
  sourceChannel: z
    .enum(['WHATSAPP', 'INSTAGRAM', 'MESSENGER', 'TELEGRAM', 'WEB', 'MANUAL'])
    .default('WEB'),
  optInWhatsapp: z.boolean().default(true),
  notes: z.string().max(2000).optional(),
});

export type CreateContactB2C = z.infer<typeof CreateContactB2CSchema>;
