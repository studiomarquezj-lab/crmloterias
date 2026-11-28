import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { prisma, type Prisma } from '@crm/database';
import type {
  AuthUser,
  ChatwootWebhookPayload,
  ConversationStatus,
  SendMessageInput,
} from '@crm/contracts';
import { hasPermission, maskPhoneE164, verifyWebhookHmacSha256 } from '@crm/security';
import { AuditService } from '../audit/audit.service';
import { getApiEnv } from '../common/env';
import { AutomationService } from '../pipelines/automation.service';
import { RealtimeService } from './realtime.service';

@Injectable()
export class ChatwootService {
  constructor(
    private readonly realtimeService: RealtimeService,
    private readonly auditService: AuditService,
    private readonly automationService: AutomationService,
  ) {}

  async processWebhook(
    rawBody: string,
    signatureHeader: string | undefined,
    payload: ChatwootWebhookPayload,
  ): Promise<{ accepted: boolean; duplicate?: boolean }> {
    const env = getApiEnv();

    // Verificación HMAC obligatoria en producción o cuando el secreto está configurado
    if (env.CHATWOOT_WEBHOOK_HMAC_SECRET && env.CHATWOOT_WEBHOOK_HMAC_SECRET !== 'CHANGE_ME_CHATWOOT_WEBHOOK_SECRET') {
      if (
        !signatureHeader ||
        !verifyWebhookHmacSha256(rawBody, signatureHeader, env.CHATWOOT_WEBHOOK_HMAC_SECRET)
      ) {
        throw new UnauthorizedException('Firma HMAC de Chatwoot inválida');
      }
    } else if (env.NODE_ENV === 'production') {
      throw new UnauthorizedException('CHATWOOT_WEBHOOK_HMAC_SECRET no configurado en producción');
    }

    const externalEventId = `${payload.event}:${payload.id ?? Date.now()}`;
    const alreadyProcessed = await prisma.webhookEventProcessed.findUnique({
      where: {
        provider_externalEventId: {
          provider: 'CHATWOOT',
          externalEventId,
        },
      },
    });
    if (alreadyProcessed) {
      return { accepted: true, duplicate: true };
    }

    await prisma.webhookEventProcessed.create({
      data: {
        provider: 'CHATWOOT',
        externalEventId,
      },
    });

    if (payload.event === 'message_created' && payload.conversation?.id) {
      const cwConvId = BigInt(payload.conversation.id);
      const cwInboxId = payload.conversation.inbox_id ?? 1;
      const phone = payload.sender?.phone_number?.trim() || `+580000${payload.sender?.id ?? Date.now()}`;
      const fullName = payload.sender?.name?.trim() || 'Cliente WhatsApp';

      const contact = await prisma.contact.upsert({
        where: { phoneE164: phone },
        update: {
          chatwootContactId: payload.sender?.id ? BigInt(payload.sender.id) : undefined,
        },
        create: {
          contactType: 'PLAYER_B2C',
          fullName,
          phoneE164: phone,
          email: payload.sender?.email ?? null,
          chatwootContactId: payload.sender?.id ? BigInt(payload.sender.id) : null,
          sourceChannel: 'WHATSAPP',
        },
      });

      const conversation = await prisma.conversation.upsert({
        where: { chatwootConversationId: cwConvId },
        update: {
          lastMessageAt: new Date(),
          lastMessagePreview: (payload.content ?? '').slice(0, 280),
          unreadCount: { increment: payload.message_type === 'incoming' || payload.message_type === 0 ? 1 : 0 },
          status: 'OPEN',
        },
        create: {
          chatwootConversationId: cwConvId,
          chatwootInboxId: cwInboxId,
          channel: 'WHATSAPP',
          contactId: contact.id,
          status: 'OPEN',
          unreadCount: 1,
          lastMessageAt: new Date(),
          lastMessagePreview: (payload.content ?? '').slice(0, 280),
        },
      });

      const isIncoming = payload.message_type === 'incoming' || payload.message_type === 0;
      const cwMessageId = payload.id ? BigInt(payload.id) : null;

      const message = await prisma.message.create({
        data: {
          conversationId: conversation.id,
          chatwootMessageId: cwMessageId,
          direction: isIncoming ? 'INBOUND' : 'OUTBOUND',
          senderType: isIncoming ? 'CONTACT' : 'USER',
          content: payload.content ?? '',
          deliveryStatus: 'DELIVERED',
        },
      });

      await this.automationService.ensureContactInSalesPipeline(
        contact.id,
        contact.fullName,
        1,
        0,
        'Mensaje entrante Chatwoot',
      );

      this.realtimeService.emit({
        type: 'message.created',
        conversationId: conversation.id,
        payload: {
          id: message.id,
          direction: message.direction,
          content: message.content,
          createdAt: message.createdAt.toISOString(),
        },
      });
    }

    return { accepted: true };
  }

  async listConversations(
    user: AuthUser,
    filters: { status?: ConversationStatus; channel?: 'WHATSAPP' | 'TELEGRAM' | 'WEB'; search?: string },
  ) {
    const where: Prisma.ConversationWhereInput = {};
    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.channel) {
      where.channel = filters.channel;
    }
    if (user.scope === 'OWN') {
      where.OR = [{ assignedUserId: user.id }, { assignedUserId: null }];
    }
    if (filters.search?.trim()) {
      const term = filters.search.trim();
      where.contact = {
        OR: [
          { fullName: { contains: term, mode: 'insensitive' } },
          { phoneE164: { contains: term } },
          { betf4PlayerId: { contains: term, mode: 'insensitive' } },
        ],
      };
    }

    const canRevealPhone = hasPermission(user.permissions, 'contacts:reveal_full_phone');

    const rows = await prisma.conversation.findMany({
      where,
      take: 50,
      orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
      include: {
        contact: {
          select: {
            id: true,
            fullName: true,
            phoneE164: true,
            betf4PlayerId: true,
            tags: { include: { tag: true } },
          },
        },
        assignedUser: { select: { id: true, fullName: true } },
      },
    });

    return rows.map((conv) => ({
      ...conv,
      chatwootConversationId: conv.chatwootConversationId.toString(),
      contact: {
        ...conv.contact,
        phoneE164: canRevealPhone
          ? conv.contact.phoneE164
          : maskPhoneE164(conv.contact.phoneE164),
      },
    }));
  }

  async getMessages(conversationId: string, user: AuthUser) {
    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        contact: {
          select: {
            id: true,
            fullName: true,
            phoneE164: true,
            betf4PlayerId: true,
            tags: { include: { tag: true } },
          },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 100,
        },
      },
    });

    if (!conv) {
      throw new NotFoundException('Conversación no encontrada');
    }

    if (conv.unreadCount > 0) {
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { unreadCount: 0 },
      });
    }

    const canRevealPhone = hasPermission(user.permissions, 'contacts:reveal_full_phone');

    return {
      conversation: {
        id: conv.id,
        status: conv.status,
        channel: conv.channel,
        assignedUserId: conv.assignedUserId,
        contact: {
          ...conv.contact,
          phoneE164: canRevealPhone
            ? conv.contact.phoneE164
            : maskPhoneE164(conv.contact.phoneE164),
        },
      },
      messages: conv.messages.map((m) => ({
        ...m,
        chatwootMessageId: m.chatwootMessageId?.toString() ?? null,
      })),
    };
  }

  async sendMessage(conversationId: string, input: SendMessageInput, user: AuthUser) {
    const conv = await prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conv) {
      throw new NotFoundException('Conversación no encontrada');
    }

    const env = getApiEnv();
    let deliveryStatus: 'SENT' | 'QUEUED' = 'SENT';

    // Si Chatwoot está configurado con token real, enviar por API REST
    if (
      env.CHATWOOT_BASE_URL &&
      env.CHATWOOT_ACCOUNT_ID &&
      env.CHATWOOT_API_ACCESS_TOKEN &&
      env.CHATWOOT_API_ACCESS_TOKEN !== 'CHANGE_ME_CHATWOOT_API_TOKEN' &&
      conv.chatwootConversationId > 0n
    ) {
      try {
        const res = await fetch(
          `${env.CHATWOOT_BASE_URL.replace(/\/$/, '')}/api/v1/accounts/${env.CHATWOOT_ACCOUNT_ID}/conversations/${conv.chatwootConversationId.toString()}/messages`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              api_access_token: env.CHATWOOT_API_ACCESS_TOKEN,
            },
            body: JSON.stringify({
              content: input.content,
              message_type: 'outgoing',
              private: input.isInternalNote,
            }),
          },
        );
        if (!res.ok) {
          deliveryStatus = 'QUEUED';
        }
      } catch {
        deliveryStatus = 'QUEUED';
      }
    }

    const message = await prisma.message.create({
      data: {
        conversationId,
        direction: input.isInternalNote ? 'INTERNAL_NOTE' : 'OUTBOUND',
        senderType: 'USER',
        senderUserId: user.id,
        content: input.content,
        deliveryStatus,
      },
    });

    await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: new Date(),
        lastMessagePreview: input.isInternalNote
          ? `[Nota] ${input.content.slice(0, 260)}`
          : input.content.slice(0, 280),
        firstResponseAt: conv.firstResponseAt ?? new Date(),
      },
    });

    if (!input.isInternalNote) {
      const contact = await prisma.contact.findUnique({
        where: { id: conv.contactId },
        select: { id: true, fullName: true },
      });
      if (contact) {
        await this.automationService.ensureContactInSalesPipeline(
          contact.id,
          contact.fullName,
          2,
          0,
          'Respuesta de agente en Bandeja',
        );
      }
    }

    this.realtimeService.emit({
      type: 'message.created',
      conversationId,
      payload: {
        id: message.id,
        direction: message.direction,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
      },
    });

    return {
      ...message,
      chatwootMessageId: message.chatwootMessageId?.toString() ?? null,
    };
  }

  async createLocalConversation(contactId: string, initialMessage: string | undefined, user: AuthUser) {
    const contact = await prisma.contact.findFirst({ where: { id: contactId, deletedAt: null } });
    if (!contact) {
      throw new NotFoundException('Cliente no encontrado');
    }

    // ID negativo para conversaciones iniciadas localmente antes de sincronizar con Chatwoot
    const localCwId = BigInt(-Math.floor(Date.now()));
    const conv = await prisma.conversation.create({
      data: {
        chatwootConversationId: localCwId,
        chatwootInboxId: 0,
        channel: contact.sourceChannel,
        contactId: contact.id,
        assignedUserId: user.id,
        status: 'OPEN',
        lastMessageAt: new Date(),
        lastMessagePreview: initialMessage?.slice(0, 280) ?? 'Conversación iniciada',
      },
    });

    if (initialMessage?.trim()) {
      await prisma.message.create({
        data: {
          conversationId: conv.id,
          direction: 'INBOUND',
          senderType: 'CONTACT',
          content: initialMessage.trim(),
          deliveryStatus: 'DELIVERED',
        },
      });
    }

    return { ...conv, chatwootConversationId: conv.chatwootConversationId.toString() };
  }

  async updateStatus(conversationId: string, status: ConversationStatus, user: AuthUser) {
    const updated = await prisma.conversation.update({
      where: { id: conversationId },
      data: { status },
    });

    this.realtimeService.emit({
      type: 'conversation.updated',
      conversationId,
      payload: { status },
    });

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: 'inbox:update_status',
      resourceType: 'conversation',
      resourceId: conversationId,
      afterJson: { status },
    });

    return { id: updated.id, status: updated.status };
  }

  async assign(conversationId: string, assignedUserId: string | null, user: AuthUser) {
    const updated = await prisma.conversation.update({
      where: { id: conversationId },
      data: { assignedUserId },
    });

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: 'inbox:reassign',
      resourceType: 'conversation',
      resourceId: conversationId,
      afterJson: { assignedUserId },
    });

    return { id: updated.id, assignedUserId: updated.assignedUserId };
  }
}
