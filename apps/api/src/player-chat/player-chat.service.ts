import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { prisma, type Prisma } from '@crm/database';
import {
  normalizePhoneE164,
  type PlayerLoginInput,
  type PlayerPaymentMethodInput,
  type PlayerRegisterInput,
  type PlayerSendMessageInput,
  type PlayerVerifyOtpInput,
} from '@crm/contracts';
import { computeBlindIndexHmac, encryptAes256Gcm } from '@crm/security';
import { AiAgentService } from '../ai-agent/ai-agent.service';
import { CacheService } from '../common/cache.service';
import { getApiEnv } from '../common/env';
import { MediaStorageService } from '../common/media-storage.service';
import { RealtimeService } from '../chatwoot/realtime.service';
import { AutomationService } from '../pipelines/automation.service';

export interface PlayerTokenPayload {
  sub: string;
  conversationId: string;
  phoneE164: string;
  fullName: string;
}

export interface StoredPaymentMethod extends PlayerPaymentMethodInput {
  id: string;
  createdAt: string;
}

interface StoredPlayerAuth {
  passwordHash: string;
  verified: boolean;
  otpCodeHash?: string | null;
  otpExpiresAt?: string | null;
  otpChannel?: 'EMAIL' | 'WHATSAPP';
}

const PAYMENT_METHODS_FIELD_KEY = 'player_payment_methods_v1';
const PLAYER_AUTH_FIELD_KEY = 'player_auth_v1';

@Injectable()
export class PlayerChatService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly realtimeService: RealtimeService,
    private readonly cacheService: CacheService,
    private readonly mediaStorageService: MediaStorageService,
    private readonly automationService: AutomationService,
    private readonly aiAgentService: AiAgentService,
  ) {}

  async verifyRawToken(token: string | undefined): Promise<PlayerTokenPayload> {
    if (!token) throw new UnauthorizedException('Sesión de jugador requerida');
    const env = getApiEnv();
    try {
      return await this.jwtService.verifyAsync<PlayerTokenPayload>(token.trim(), {
        secret: env.JWT_ACCESS_SECRET,
        audience: 'player-webchat',
      });
    } catch {
      throw new UnauthorizedException('Sesión de jugador inválida o expirada');
    }
  }

  async verifyPlayerToken(
    authHeader: string | undefined,
    cookieToken?: string,
  ): Promise<PlayerTokenPayload> {
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return this.verifyRawToken(authHeader.slice(7));
    }
    if (cookieToken && cookieToken.trim().length > 0) {
      return this.verifyRawToken(cookieToken);
    }
    throw new UnauthorizedException('Sesión de jugador requerida');
  }

  async getSessionProfile(player: PlayerTokenPayload) {
    const contact = await prisma.contact.findFirst({
      where: { id: player.sub, deletedAt: null },
    });
    if (!contact) throw new UnauthorizedException('Cuenta no encontrada');
    return {
      player: {
        id: contact.id,
        fullName: contact.fullName,
        phoneE164: contact.phoneE164,
        email: contact.email,
        idDocDisplay: contact.idDocType ? `${contact.idDocType}-Verificado` : undefined,
        betf4PlayerId: contact.betf4PlayerId,
      },
      conversationId: player.conversationId,
    };
  }

  streamForPlayer(conversationId: string) {
    return this.realtimeService.streamForConversation(conversationId);
  }

  private async ensureFieldDef(key: string, label: string) {
    return prisma.customFieldDefinition.upsert({
      where: { key },
      update: {},
      create: { entityType: 'CONTACT', key, label, fieldType: 'JSON' },
    });
  }

  private async getPlayerAuth(contactId: string): Promise<StoredPlayerAuth | null> {
    const def = await this.ensureFieldDef(PLAYER_AUTH_FIELD_KEY, 'Autenticación de Jugador');
    const rec = await prisma.customFieldValue.findUnique({
      where: { contactId_fieldId: { contactId, fieldId: def.id } },
    });
    return rec ? (rec.valueJson as unknown as StoredPlayerAuth) : null;
  }

  private async savePlayerAuth(contactId: string, auth: StoredPlayerAuth): Promise<void> {
    const def = await this.ensureFieldDef(PLAYER_AUTH_FIELD_KEY, 'Autenticación de Jugador');
    await prisma.customFieldValue.upsert({
      where: { contactId_fieldId: { contactId, fieldId: def.id } },
      update: { valueJson: auth as unknown as Prisma.InputJsonValue },
      create: {
        contactId,
        fieldId: def.id,
        valueJson: auth as unknown as Prisma.InputJsonValue,
      },
    });
  }

  private async ensureConversationAndToken(contact: {
    id: string;
    fullName: string;
    phoneE164: string;
    email: string | null;
    idDocType: string | null;
    betf4PlayerId: string | null;
  }) {
    let conversation = await prisma.conversation.findFirst({
      where: { contactId: contact.id, channel: 'WEB' },
      orderBy: { createdAt: 'desc' },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          chatwootConversationId: BigInt(-Math.floor(Date.now() + Math.random() * 1000)),
          chatwootInboxId: 0,
          channel: 'WEB',
          contactId: contact.id,
          status: 'OPEN',
          lastMessageAt: new Date(),
          lastMessagePreview: 'Cuenta verificada en Taquilla Oficial',
        },
      });

      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          direction: 'OUTBOUND',
          senderType: 'SYSTEM',
          content: `¡Hola ${contact.fullName.split(' ')[0]}! Tu cuenta ya está verificada. Puedes enviar tu jugada por texto o nota de voz, subir tu comprobante (Bs, USD, COP o BRL) y revisar tus tickets (Solicitudes, Pagados y Cobrados) en el panel.`,
          deliveryStatus: 'SENT',
        },
      });
    }

    const env = getApiEnv();
    const playerToken = await this.jwtService.signAsync(
      {
        sub: contact.id,
        conversationId: conversation.id,
        phoneE164: contact.phoneE164,
        fullName: contact.fullName,
      },
      {
        secret: env.JWT_ACCESS_SECRET,
        expiresIn: '30d',
        audience: 'player-webchat',
      },
    );

    return {
      playerToken,
      player: {
        id: contact.id,
        fullName: contact.fullName,
        phoneE164: contact.phoneE164,
        email: contact.email,
        idDocDisplay: contact.idDocType ? `${contact.idDocType}-Verificado` : undefined,
        betf4PlayerId: contact.betf4PlayerId,
      },
      conversationId: conversation.id,
    };
  }

  /**
   * Registro anti-bots: crea/actualiza cuenta en estado NO VERIFICADO y emite código OTP de 6 dígitos.
   */
  async register(input: PlayerRegisterInput) {
    const env = getApiEnv();
    const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`.trim();
    const fullDoc = `${input.idDoc.type}-${input.idDoc.number.trim()}`;
    const idDocNumberEnc = JSON.stringify(
      encryptAes256Gcm(fullDoc, env.APP_ENCRYPTION_MASTER_KEY),
    );
    const idDocHash = computeBlindIndexHmac(fullDoc, env.PII_HASH_SECRET);

    const existingByPhone = await prisma.contact.findUnique({
      where: { phoneE164: input.phoneE164 },
    });

    if (existingByPhone) {
      const existingAuth = await this.getPlayerAuth(existingByPhone.id);
      if (existingAuth?.verified) {
        throw new ConflictException(
          'Ya existe una cuenta verificada con este teléfono. Usa "Iniciar sesión".',
        );
      }
    }

    const contact = existingByPhone
      ? await prisma.contact.update({
          where: { id: existingByPhone.id },
          data: {
            fullName,
            email: input.email,
            idDocType: input.idDoc.type,
            idDocNumberEnc,
            idDocHash,
          },
        })
      : await prisma.contact.create({
          data: {
            contactType: 'PLAYER_B2C',
            fullName,
            phoneE164: input.phoneE164,
            email: input.email,
            idDocType: input.idDoc.type,
            idDocNumberEnc,
            idDocHash,
            sourceChannel: 'WEB',
          },
        });

    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const otpCode = String(randomInt(100000, 999999));
    const otpCodeHash = await argon2.hash(otpCode, { type: argon2.argon2id });
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await this.savePlayerAuth(contact.id, {
      passwordHash,
      verified: false,
      otpCodeHash,
      otpExpiresAt,
      otpChannel: input.otpChannel,
    });

    return {
      verificationRequired: true,
      channel: input.otpChannel,
      identifier: input.email,
      message:
        input.otpChannel === 'WHATSAPP'
          ? `Enviamos un código de 6 dígitos a tu WhatsApp (${input.phoneE164}).`
          : `Enviamos un código de 6 dígitos a tu correo (${input.email}).`,
      // Solo visible en desarrollo local mientras se conecta SMTP/WhatsApp en Contabo
      ...(env.NODE_ENV !== 'production' ? { devOtpCode: otpCode } : {}),
    };
  }

  /**
   * Verifica el código OTP de 6 dígitos, activa la cuenta y mete al jugador automáticamente al Pipeline B2C.
   */
  async verifyOtp(input: PlayerVerifyOtpInput) {
    const cleanId = input.identifier.trim().toLowerCase();
    const contact = await prisma.contact.findFirst({
      where: {
        deletedAt: null,
        OR: [{ email: cleanId }, { phoneE164: input.identifier.trim() }],
      },
    });
    if (!contact) throw new UnauthorizedException('Cuenta no encontrada');

    const auth = await this.getPlayerAuth(contact.id);
    if (!auth || !auth.otpCodeHash || !auth.otpExpiresAt) {
      throw new BadRequestException('No hay un código de verificación pendiente');
    }
    if (new Date(auth.otpExpiresAt) < new Date()) {
      throw new BadRequestException('El código expiró. Regístrate nuevamente para generar otro.');
    }

    const valid = await argon2.verify(auth.otpCodeHash, input.code);
    if (!valid) {
      throw new UnauthorizedException('Código de verificación incorrecto');
    }

    await this.savePlayerAuth(contact.id, {
      passwordHash: auth.passwordHash,
      verified: true,
      otpCodeHash: null,
      otpExpiresAt: null,
      otpChannel: auth.otpChannel,
    });

    // ⚡ Automatización: entra automáticamente a Lead Nuevo en el Pipeline B2C
    await this.automationService.ensureContactInSalesPipeline(
      contact.id,
      contact.fullName,
      1,
      0,
      'Registro verificado en Taquilla',
    );

    return this.ensureConversationAndToken(contact);
  }

  /**
   * Login real con correo o teléfono + contraseña (solo cuentas verificadas).
   */
  async login(input: PlayerLoginInput) {
    const rawId = input.identifier.trim();
    const normalizedPhone = rawId.includes('@') ? rawId : normalizePhoneE164(rawId);
    const contact = await prisma.contact.findFirst({
      where: {
        deletedAt: null,
        OR: [{ email: rawId.toLowerCase() }, { phoneE164: normalizedPhone }],
      },
    });
    if (!contact) throw new UnauthorizedException('Credenciales inválidas');

    const auth = await this.getPlayerAuth(contact.id);
    if (!auth) throw new UnauthorizedException('Credenciales inválidas');

    const validPass = await argon2.verify(auth.passwordHash, input.password);
    if (!validPass) throw new UnauthorizedException('Credenciales inválidas');

    if (!auth.verified) {
      throw new ForbiddenException('ACCOUNT_NOT_VERIFIED');
    }

    await this.automationService.ensureContactInSalesPipeline(
      contact.id,
      contact.fullName,
      1,
      0,
      'Ingreso a Taquilla',
    );

    return this.ensureConversationAndToken(contact);
  }

  async getPaymentMethods(player: PlayerTokenPayload): Promise<StoredPaymentMethod[]> {
    const def = await this.ensureFieldDef(PAYMENT_METHODS_FIELD_KEY, 'Métodos de Pago del Jugador');
    const record = await prisma.customFieldValue.findUnique({
      where: { contactId_fieldId: { contactId: player.sub, fieldId: def.id } },
    });
    if (!record || !Array.isArray(record.valueJson)) return [];
    return record.valueJson as unknown as StoredPaymentMethod[];
  }

  async savePaymentMethod(
    player: PlayerTokenPayload,
    input: PlayerPaymentMethodInput,
  ): Promise<StoredPaymentMethod[]> {
    const def = await this.ensureFieldDef(PAYMENT_METHODS_FIELD_KEY, 'Métodos de Pago del Jugador');
    const current = await this.getPaymentMethods(player);
    const nextItem: StoredPaymentMethod = {
      id: `pm_${Date.now().toString(36)}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    const updated = [nextItem, ...current].slice(0, 10);

    await prisma.customFieldValue.upsert({
      where: { contactId_fieldId: { contactId: player.sub, fieldId: def.id } },
      update: { valueJson: updated as unknown as Prisma.InputJsonValue },
      create: {
        contactId: player.sub,
        fieldId: def.id,
        valueJson: updated as unknown as Prisma.InputJsonValue,
      },
    });

    await prisma.activity.create({
      data: {
        contactId: player.sub,
        type: 'NOTE',
        body: `Jugador registró método de pago: ${input.method} (${input.currency}) · Titular: ${input.holderName}`,
      },
    });

    return updated;
  }

  async getMessages(player: PlayerTokenPayload) {
    const messages = await prisma.message.findMany({
      where: {
        conversationId: player.conversationId,
        direction: { in: ['INBOUND', 'OUTBOUND'] },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    return messages.map((m) => ({
      id: m.id,
      direction: m.direction,
      senderType: m.senderType,
      content: m.content,
      attachment: m.attachmentsJson,
      createdAt: m.createdAt.toISOString(),
    }));
  }

  async sendMessage(player: PlayerTokenPayload, input: PlayerSendMessageInput) {
    const preview = input.content?.trim()
      ? input.content.trim().slice(0, 260)
      : input.attachment?.kind === 'audio'
        ? '🎤 Nota de voz'
        : '🖼️ Imagen / Comprobante';

    const storedAttachment = input.attachment
      ? await this.mediaStorageService.storePlayerAttachment(player.sub, input.attachment)
      : undefined;

    const message = await prisma.message.create({
      data: {
        conversationId: player.conversationId,
        direction: 'INBOUND',
        senderType: 'CONTACT',
        content: input.content?.trim() || null,
        attachmentsJson: storedAttachment,
        deliveryStatus: 'DELIVERED',
      },
    });

    await prisma.conversation.update({
      where: { id: player.conversationId },
      data: {
        status: 'OPEN',
        unreadCount: { increment: 1 },
        lastMessageAt: new Date(),
        lastMessagePreview: preview,
      },
    });

    // ⚡ Automatización: asegura que el jugador aparezca en el Pipeline al escribir
    await this.automationService.ensureContactInSalesPipeline(
      player.sub,
      player.fullName,
      1,
      0,
      'Mensaje recibido en Taquilla',
    );

    this.realtimeService.emit({
      type: 'message.created',
      conversationId: player.conversationId,
      payload: {
        id: message.id,
        direction: message.direction,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
      },
    });

    // 🤖 Agente IA 24/7 en Piloto Automático: handoff a humano, auto-reporte de pago y auto-solicitud
    const trimmedText = input.content?.trim() ?? '';
    const isHandoffIntent =
      /\b(humano|agente|operador|asesor|soporte|reclamo|queja|estafa|molest[oa]|cobrar\s+premio|gan[eé]|premio)\b/i.test(
        trimmedText,
      );

    if (isHandoffIntent) {
      await prisma.conversation.update({
        where: { id: player.conversationId },
        data: { status: 'PENDING', lastMessagePreview: `🙋 Escalamiento humano: ${trimmedText.slice(0, 180)}` },
      });
      await prisma.message.create({
        data: {
          conversationId: player.conversationId,
          direction: 'INTERNAL_NOTE',
          senderType: 'SYSTEM',
          content: `🚨 Agente IA pausado: el jugador solicitó atención humana o cobro/reclamo ("${trimmedText.slice(0, 140)}").`,
          deliveryStatus: 'DELIVERED',
        },
      });
      const handoffMsg = await prisma.message.create({
        data: {
          conversationId: player.conversationId,
          direction: 'OUTBOUND',
          senderType: 'BOT',
          content: `Con mucho gusto, Sr. ${player.fullName.split(' ')[0]}. Ya transferí su caso a un taquillero/administrador humano con prioridad. En breve le atienden por este mismo chat.`,
          deliveryStatus: 'SENT',
        },
      });
      this.realtimeService.emit({
        type: 'message.created',
        conversationId: player.conversationId,
        payload: {
          id: handoffMsg.id,
          direction: handoffMsg.direction,
          content: handoffMsg.content,
          createdAt: handoffMsg.createdAt.toISOString(),
        },
      });
    } else if (storedAttachment?.kind === 'image' && /\d{5,}/.test(trimmedText)) {
      // Si el jugador sube captura + referencia en el chat, pre-creamos reporte PENDIENTE en /payments
      const refMatch = trimmedText.match(/\b(\d{5,16})\b/);
      const amountMatch = trimmedText.match(/(?:bs|usd|\$|cop|brl|monto|por)\s*[:=]?\s*(\d+(?:[.,]\d{1,2})?)/i);
      const refNumber = refMatch?.[1];
      if (refNumber) {
        try {
          await this.assertUniquePaymentReference(refNumber);
          const admin = await prisma.user.findFirst({ select: { id: true } });
          if (admin) {
            const parsedAmount = amountMatch ? Number(amountMatch[1]!.replace(',', '.')) : 0;
            await prisma.betf4ManualAction.create({
              data: {
                contactId: player.sub,
                actionType: 'SUPPORT_ESCALATION',
                amount: parsedAmount,
                currency: /usd|\$|zelle|binance/i.test(trimmedText) ? 'USD' : 'VES',
                referenceCode: refNumber,
                notes: JSON.stringify({
                  kind: 'PAYMENT_REPORT',
                  reviewStatus: 'PENDIENTE',
                  currency: /usd|\$|zelle|binance/i.test(trimmedText) ? 'USD' : 'VES',
                  method: /zelle/i.test(trimmedText) ? 'ZELLE' : /binance/i.test(trimmedText) ? 'BINANCE' : 'PAGO_MOVIL',
                  amount: parsedAmount,
                  referenceNumber: refNumber,
                  senderBankOrName: player.fullName,
                  playerName: player.fullName,
                  playerPhone: player.phoneE164,
                  notes: `Capturado automáticamente por Agente IA desde chat: ${trimmedText.slice(0, 150)}`,
                  screenshotDataUrl: storedAttachment.dataUrl,
                }),
                performedByUserId: admin.id,
              },
            });
            const botReply = await prisma.message.create({
              data: {
                conversationId: player.conversationId,
                direction: 'OUTBOUND',
                senderType: 'BOT',
                content: `Recibido, Sr. ${player.fullName.split(' ')[0]}. Registré su comprobante con referencia #${refNumber} en estado PENDIENTE de verificación bancaria. Apenas la administradora confirme el pago en el banco, le emitimos su ticket oficial.`,
                deliveryStatus: 'SENT',
              },
            });
            this.realtimeService.emit({
              type: 'message.created',
              conversationId: player.conversationId,
              payload: { id: botReply.id, direction: botReply.direction, content: botReply.content },
            });
          }
        } catch {
          const dupMsg = await prisma.message.create({
            data: {
              conversationId: player.conversationId,
              direction: 'OUTBOUND',
              senderType: 'BOT',
              content: `Sr. ${player.fullName.split(' ')[0]}, la referencia #${refNumber} ya fue registrada anteriormente en el sistema. Si se trata de otro pago, por favor indique la nueva referencia o use el botón "Reportar Pago".`,
              deliveryStatus: 'SENT',
            },
          });
          this.realtimeService.emit({
            type: 'message.created',
            conversationId: player.conversationId,
            payload: { id: dupMsg.id, direction: dupMsg.direction, content: dupMsg.content },
          });
        }
      }
    } else if (trimmedText.length > 0) {
      const aiCfg = await this.aiAgentService.getConfig();
      if (aiCfg.mode === 'AUTOPILOT') {
        const aiResult = await this.aiAgentService.generateReply(trimmedText, player.fullName);

        let extraTicketNotice = '';
        if (aiCfg.autoCreateSolicitud && aiResult.detectedPlay && aiResult.detectedPlay.amount) {
          const play = aiResult.detectedPlay;
          const systemAdmin = await prisma.user.findFirst({ select: { id: true } });
          if (systemAdmin) {
            const ticketCode = `TK-AI-${Date.now().toString(36).toUpperCase().slice(-5)}`;
            await prisma.betf4ManualAction.create({
              data: {
                contactId: player.sub,
                actionType: 'RECHARGE_CONFIRMED',
                amount: play.amount!,
                currency: play.currency,
                referenceCode: ticketCode,
                performedByUserId: systemAdmin.id,
                notes: JSON.stringify({
                  ticketCode,
                  lotteryName: play.lotteryName,
                  playMode: play.playMode,
                  drawTime: play.drawTime,
                  numbers: play.numbers,
                  currency: play.currency,
                  paymentMethod: play.currency === 'USD' ? 'ZELLE' : play.currency === 'COP' ? 'NEQUI' : play.currency === 'BRL' ? 'PIX' : 'PAGO_MOVIL',
                  playerName: player.fullName,
                  status: 'SOLICITUD',
                }),
              },
            });
            await this.cacheService.del(`player:tickets:${player.sub}`);
            await this.automationService.ensureContactInSalesPipeline(
              player.sub,
              player.fullName,
              2,
              0,
              `IA creó Solicitud ${ticketCode}`,
            );
            extraTicketNotice = `\n\n⏳ Ya dejé montada tu SOLICITUD #${ticketCode} en tu panel de Tickets.`;
          }
        }

        const aiMsg = await prisma.message.create({
          data: {
            conversationId: player.conversationId,
            direction: 'OUTBOUND',
            senderType: 'BOT',
            content: `${aiResult.reply}${extraTicketNotice}`,
            deliveryStatus: 'SENT',
          },
        });

        await prisma.conversation.update({
          where: { id: player.conversationId },
          data: {
            lastMessageAt: new Date(),
            lastMessagePreview: `🤖 ${aiResult.reply.slice(0, 240)}`,
          },
        });

        this.realtimeService.emit({
          type: 'message.created',
          conversationId: player.conversationId,
          payload: {
            id: aiMsg.id,
            direction: aiMsg.direction,
            content: aiMsg.content,
            createdAt: aiMsg.createdAt.toISOString(),
          },
        });
      }
    }

    return {
      id: message.id,
      direction: message.direction,
      senderType: message.senderType,
      content: message.content,
      attachment: message.attachmentsJson,
      createdAt: message.createdAt.toISOString(),
    };
  }

  /**
   * Anti-fraude: impide reutilizar una referencia bancaria que ya está PENDIENTE o APROBADA.
   */
  private async assertUniquePaymentReference(referenceNumber: string): Promise<void> {
    const cleanRef = referenceNumber.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (cleanRef.length < 4) return;
    const recent = await prisma.betf4ManualAction.findMany({
      where: {
        actionType: 'SUPPORT_ESCALATION',
        referenceCode: { not: null },
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
    for (const row of recent) {
      if (!row.notes?.startsWith('{')) continue;
      try {
        const meta = JSON.parse(row.notes) as {
          kind?: string;
          reviewStatus?: string;
          referenceNumber?: string;
        };
        if (meta.kind !== 'PAYMENT_REPORT') continue;
        if (meta.reviewStatus === 'RECHAZADO') continue;
        const existingRef = (meta.referenceNumber ?? row.referenceCode ?? '')
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase();
        if (existingRef && existingRef === cleanRef) {
          throw new ConflictException(
            `La referencia ${referenceNumber} ya fue registrada anteriormente (${meta.reviewStatus}). No se permite reutilizar comprobantes.`,
          );
        }
      } catch (err) {
        if (err instanceof ConflictException) throw err;
      }
    }
  }

  async reportPayment(
    player: PlayerTokenPayload,
    input: {
      currency: 'VES' | 'USD' | 'COP' | 'BRL';
      method: string;
      amount: number;
      referenceNumber: string;
      senderBankOrName: string;
      screenshotDataUrl: string;
      notes?: string;
    },
  ) {
    await this.assertUniquePaymentReference(input.referenceNumber);
    const admin = await prisma.user.findFirst({ select: { id: true } });
    if (!admin) throw new BadRequestException('Sistema sin administrador inicializado');

    const storedImg = await this.mediaStorageService.storePlayerAttachment(player.sub, {
      kind: 'image',
      mimeType: 'image/jpeg',
      dataUrl: input.screenshotDataUrl,
      fileName: `pago-${input.referenceNumber}.jpg`,
    });

    const reportMeta = {
      kind: 'PAYMENT_REPORT',
      reviewStatus: 'PENDIENTE',
      currency: input.currency,
      method: input.method,
      amount: input.amount,
      referenceNumber: input.referenceNumber,
      senderBankOrName: input.senderBankOrName,
      playerName: player.fullName,
      playerPhone: player.phoneE164,
      notes: input.notes ?? '',
      screenshotDataUrl: storedImg.dataUrl,
    };

    const record = await prisma.betf4ManualAction.create({
      data: {
        contactId: player.sub,
        actionType: 'SUPPORT_ESCALATION',
        amount: input.amount,
        currency: input.currency,
        referenceCode: input.referenceNumber,
        notes: JSON.stringify(reportMeta),
        performedByUserId: admin.id,
      },
    });

    const msg = await prisma.message.create({
      data: {
        conversationId: player.conversationId,
        direction: 'INBOUND',
        senderType: 'CONTACT',
        content: `💳 PAGO REPORTADO (Pendiente verificación bancaria)\n• Medio: ${input.method} (${input.currency})\n• Monto: ${input.amount.toFixed(2)} ${input.currency}\n• Referencia: ${input.referenceNumber}\n• Banco / Titular: ${input.senderBankOrName}${input.notes ? `\n• Nota: ${input.notes}` : ''}`,
        attachmentsJson: storedImg,
        deliveryStatus: 'DELIVERED',
      },
    });

    await prisma.conversation.update({
      where: { id: player.conversationId },
      data: {
        status: 'OPEN',
        unreadCount: { increment: 1 },
        lastMessageAt: new Date(),
        lastMessagePreview: `💳 Pago reportado Ref ${input.referenceNumber} (${input.amount} ${input.currency})`,
      },
    });

    this.realtimeService.emit({
      type: 'message.created',
      conversationId: player.conversationId,
      payload: { id: msg.id, direction: msg.direction, content: msg.content },
    });

    return {
      id: record.id,
      reviewStatus: 'PENDIENTE',
      referenceNumber: input.referenceNumber,
      amount: input.amount,
      currency: input.currency,
    };
  }

  async getMyTickets(player: PlayerTokenPayload, lotteryFilter?: string, statusFilter?: string) {
    const cacheKey = `player:tickets:${player.sub}`;
    let mapped = await this.cacheService.getJson<
      Array<{
        id: string;
        ticketCode: string;
        lotteryName: string;
        playMode: string;
        drawTime: string;
        numbers: string;
        amountVes: number;
        currency: string;
        paymentMethod: string;
        paymentReference: string | null;
        playerName: string;
        status: 'SOLICITUD' | 'PAGADO' | 'COBRADO';
        createdAt: string;
      }>
    >(cacheKey);

    if (!mapped) {
      const actions = await prisma.betf4ManualAction.findMany({
        where: {
          contactId: player.sub,
          actionType: { in: ['RECHARGE_CONFIRMED', 'PRIZE_PAYOUT_CONFIRMED'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      });

      mapped = actions.map((a) => {
        let meta: Record<string, unknown> | null = null;
        if (a.notes && a.notes.startsWith('{')) {
          try {
            meta = JSON.parse(a.notes) as Record<string, unknown>;
          } catch {
            meta = null;
          }
        }
        const rawStatus = String(meta?.status ?? '').toUpperCase();
        const normalizedStatus: 'SOLICITUD' | 'PAGADO' | 'COBRADO' =
          rawStatus === 'SOLICITUD'
            ? 'SOLICITUD'
            : rawStatus === 'COBRADO' || rawStatus === 'PREMIADO' || a.actionType === 'PRIZE_PAYOUT_CONFIRMED'
              ? 'COBRADO'
              : 'PAGADO';

        return {
          id: a.id,
          ticketCode: (meta?.ticketCode as string | undefined) ?? a.referenceCode ?? a.id.slice(0, 8),
          lotteryName:
            (meta?.lotteryName as string | undefined) ?? 'Triple Pirámide de Oro',
          playMode: (meta?.playMode as string | undefined) ?? 'Jugada Oficial',
          drawTime: (meta?.drawTime as string | undefined) ?? 'Sorteo Oficial',
          numbers: (meta?.numbers as string | undefined) ?? a.notes ?? '—',
          amountVes: a.amount ? Number(a.amount) : 0,
          currency: (meta?.currency as string | undefined) ?? a.currency ?? 'VES',
          paymentMethod: (meta?.paymentMethod as string | undefined) ?? 'PAGO_MOVIL',
          paymentReference: (meta?.paymentReference as string | null | undefined) ?? null,
          playerName: (meta?.playerName as string | undefined) ?? player.fullName,
          status: normalizedStatus,
          createdAt: a.createdAt.toISOString(),
        };
      });

      await this.cacheService.setJson(cacheKey, mapped, 30);
    }

    let result = mapped;
    if (lotteryFilter && lotteryFilter.trim().length > 0) {
      const target = lotteryFilter.trim().toLowerCase();
      result = result.filter((t) => t.lotteryName.toLowerCase().includes(target));
    }
    if (statusFilter && ['SOLICITUD', 'PAGADO', 'COBRADO'].includes(statusFilter.toUpperCase())) {
      result = result.filter((t) => t.status === statusFilter.toUpperCase());
    }
    return result;
  }

  async getLotteryResults(lotteryFilter?: string) {
    const cacheKey = `lotteries:results:${lotteryFilter ?? 'all'}`;
    const cached = await this.cacheService.getJson<Record<string, unknown>>(cacheKey);
    if (cached) return cached;

    let remoteItems: Array<{ lottery: string; drawTime: string; result: string; date: string }> = [];
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('https://apiweb.triplepiramidedeoro.com/api/resultados', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);
      if (res.ok) {
        const raw = (await res.json()) as unknown;
        const rows = Array.isArray(raw)
          ? raw
          : Array.isArray((raw as { data?: unknown[] })?.data)
            ? (raw as { data: unknown[] }).data
            : [];
        remoteItems = rows.slice(0, 20).map((r) => {
          const obj = r as Record<string, unknown>;
          return {
            lottery: String(obj.loteria ?? obj.lottery ?? 'Triple Pirámide de Oro'),
            drawTime: String(obj.hora ?? obj.horario ?? obj.sorteo ?? 'Sorteo'),
            result: String(obj.resultado ?? obj.numero ?? obj.animal ?? '—'),
            date: String(obj.fecha ?? new Date().toISOString().slice(0, 10)),
          };
        });
      }
    } catch {
      remoteItems = [];
    }

    if (lotteryFilter && lotteryFilter.trim().length > 0) {
      const q = lotteryFilter.trim().toLowerCase();
      remoteItems = remoteItems.filter((item) => item.lottery.toLowerCase().includes(q));
    }

    const response = {
      source: remoteItems.length > 0 ? 'LIVE_API' : 'STANDBY',
      lotteries: ['Triple Pirámide de Oro', 'Zoológico Activo'],
      results: remoteItems,
      syncedAt: new Date().toISOString(),
    };

    await this.cacheService.setJson(cacheKey, response, 60);
    return response;
  }
}
