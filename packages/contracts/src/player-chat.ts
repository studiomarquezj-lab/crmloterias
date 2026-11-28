import { z } from 'zod';
import {
  CurrencyCodeSchema,
  PaymentMethodSchema,
  PhoneE164Schema,
  VenezuelanIdDocSchema,
} from './contacts.js';

export const OFFICIAL_LOTTERIES = [
  'Triple Pirámide de Oro',
  'Zoológico Activo',
  'Ruletica Millonaria',
  'Otra Lotería (Betf4)',
] as const;

export const VENEZUELAN_LOTTERIES = OFFICIAL_LOTTERIES;

export const PLAY_MODES = [
  'Triple (×600)',
  'Terminal (×60)',
  'Zodiacal (×6.000)',
  'Animalito Directo (×60)',
  'Comodín (×120)',
  'Aproximación (×2)',
  'Otra jugada (Betf4)',
] as const;

export const TicketStatusSchema = z.enum(['SOLICITUD', 'PAGADO', 'COBRADO']);
export type TicketStatus = z.infer<typeof TicketStatusSchema>;

export const CreateLotteryTicketSchema = z.object({
  contactId: z.string().uuid(),
  conversationId: z.string().uuid().optional(),
  lotteryName: z.string().trim().min(2).max(80),
  playMode: z.string().trim().min(2).max(60).default('Triple (×600)'),
  drawTime: z.string().trim().min(2).max(40).default('Siguiente sorteo'),
  numbers: z.string().trim().min(1).max(160),
  amountVes: z.coerce.number().positive('El monto debe ser mayor a 0'),
  currency: CurrencyCodeSchema,
  paymentMethod: PaymentMethodSchema.default('PAGO_MOVIL'),
  paymentReference: z.string().trim().max(120).optional(),
  initialStatus: TicketStatusSchema.default('SOLICITUD'),
  idempotencyKey: z.string().uuid('idempotencyKey debe ser un UUID válido'),
});

export type CreateLotteryTicketInput = z.infer<typeof CreateLotteryTicketSchema>;

export const UpdateTicketStatusSchema = z.object({
  status: TicketStatusSchema,
  paymentReference: z.string().trim().max(120).optional(),
  conversationId: z.string().uuid().optional(),
});

export type UpdateTicketStatusInput = z.infer<typeof UpdateTicketStatusSchema>;

export const PlayerRegisterSchema = z.object({
  firstName: z.string().trim().min(2, 'Nombre requerido').max(80),
  lastName: z.string().trim().min(2, 'Apellido requerido').max(80),
  phoneE164: PhoneE164Schema,
  email: z.string().trim().email('Correo electrónico inválido').toLowerCase(),
  idDoc: VenezuelanIdDocSchema,
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres').max(100),
  otpChannel: z.enum(['EMAIL', 'WHATSAPP']).default('EMAIL'),
});

export type PlayerRegisterInput = z.infer<typeof PlayerRegisterSchema>;

export const PlayerVerifyOtpSchema = z.object({
  identifier: z.string().trim().min(4), // email o teléfono
  code: z.string().trim().regex(/^\d{6}$/, 'El código de verificación debe tener 6 dígitos'),
});

export type PlayerVerifyOtpInput = z.infer<typeof PlayerVerifyOtpSchema>;

export const PlayerLoginSchema = z.object({
  identifier: z.string().trim().min(4, 'Ingresa tu correo o teléfono'),
  password: z.string().min(6, 'Contraseña inválida').max(100),
});

export type PlayerLoginInput = z.infer<typeof PlayerLoginSchema>;

// Alias de compatibilidad
export const PlayerSessionRequestSchema = PlayerRegisterSchema;
export type PlayerSessionRequest = PlayerRegisterInput;

export const PlayerPaymentMethodInputSchema = z.object({
  currency: CurrencyCodeSchema,
  method: PaymentMethodSchema,
  holderName: z.string().trim().min(2, 'Titular requerido').max(120),
  bankOrProvider: z.string().trim().max(80).optional(),
  accountOrPhone: z.string().trim().min(4, 'Dato de cuenta/correo/teléfono requerido').max(120),
  holderDocId: z.string().trim().max(32).optional(),
});

export type PlayerPaymentMethodInput = z.infer<typeof PlayerPaymentMethodInputSchema>;

const ALLOWED_MEDIA_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
] as const;

export const PlayerAttachmentSchema = z.object({
  kind: z.enum(['image', 'audio']),
  mimeType: z.enum(ALLOWED_MEDIA_MIMES),
  dataUrl: z.string().max(5_500_000, 'Archivo demasiado grande (máx ~4 MB)'),
  fileName: z.string().trim().max(160).optional(),
  durationSec: z.number().nonnegative().max(300).optional(),
});

export type PlayerAttachment = z.infer<typeof PlayerAttachmentSchema>;

export const PlayerSendMessageSchema = z
  .object({
    content: z.string().trim().max(2000).optional(),
    attachment: PlayerAttachmentSchema.optional(),
  })
  .refine((d) => Boolean(d.content && d.content.length > 0) || Boolean(d.attachment), {
    message: 'Debes enviar texto, una nota de voz o una imagen',
  });

export type PlayerSendMessageInput = z.infer<typeof PlayerSendMessageSchema>;
