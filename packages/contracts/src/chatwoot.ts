import { z } from 'zod';

export const ChatwootChannelSchema = z.enum([
  'WHATSAPP',
  'INSTAGRAM',
  'MESSENGER',
  'TELEGRAM',
  'WEB',
]);

export const ChatwootWebhookPayloadSchema = z.object({
  event: z.string(),
  id: z.union([z.number(), z.string()]).optional(),
  account: z
    .object({
      id: z.number(),
      name: z.string().optional(),
    })
    .optional(),
  conversation: z
    .object({
      id: z.number(),
      inbox_id: z.number().optional(),
      status: z.string().optional(),
    })
    .optional(),
  sender: z
    .object({
      id: z.number().optional(),
      name: z.string().optional(),
      phone_number: z.string().nullable().optional(),
      email: z.string().nullable().optional(),
    })
    .optional(),
  content: z.string().nullable().optional(),
  message_type: z.union([z.string(), z.number()]).optional(),
  created_at: z.union([z.string(), z.number()]).optional(),
});

export type ChatwootWebhookPayload = z.infer<typeof ChatwootWebhookPayloadSchema>;
