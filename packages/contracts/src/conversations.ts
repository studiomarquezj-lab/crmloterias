import { z } from 'zod';

export const ConversationStatusSchema = z.enum(['OPEN', 'PENDING', 'RESOLVED', 'SNOOZED']);
export type ConversationStatus = z.infer<typeof ConversationStatusSchema>;

export const SendMessageSchema = z.object({
  content: z.string().trim().min(1, 'El mensaje no puede estar vacío').max(4000),
  isInternalNote: z.boolean().default(false),
});

export type SendMessageInput = z.infer<typeof SendMessageSchema>;

export const UpdateConversationStatusSchema = z.object({
  status: ConversationStatusSchema,
});

export const AssignConversationSchema = z.object({
  assignedUserId: z.string().uuid().nullable(),
});

export const CreateContactNoteSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  opportunityId: z.string().uuid().optional().nullable(),
});

export type CreateContactNoteInput = z.infer<typeof CreateContactNoteSchema>;

export const UpdateContactB2CSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  email: z.string().trim().email().toLowerCase().optional().nullable(),
  betf4PlayerId: z.string().trim().max(100).optional().nullable(),
  optInWhatsapp: z.boolean().optional(),
  doNotContact: z.boolean().optional(),
});

export type UpdateContactB2CInput = z.infer<typeof UpdateContactB2CSchema>;
