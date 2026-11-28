import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@crm/database';
import type {
  AuthUser,
  Betf4ManualActionInput,
  Betf4PlayerSummary,
  CreateLotteryTicketInput,
  IBetf4PlayerGateway,
  UpdateTicketStatusInput,
} from '@crm/contracts';
import { isDrawOpenToday } from '../ai-agent/prompt-guard';
import { AuditService } from '../audit/audit.service';
import { RealtimeService } from '../chatwoot/realtime.service';
import { CacheService } from '../common/cache.service';
import { getApiEnv } from '../common/env';
import { AutomationService } from '../pipelines/automation.service';
import {
  HybridManualBetf4Adapter,
  MockBetf4Adapter,
  RestApiBetf4Adapter,
} from './betf4.adapters';

@Injectable()
export class Betf4Service {
  private readonly gateway: IBetf4PlayerGateway;

  constructor(
    private readonly auditService: AuditService,
    private readonly cacheService: CacheService,
    private readonly realtimeService: RealtimeService,
    private readonly automationService: AutomationService,
  ) {
    const env = getApiEnv();
    if (env.BETF4_ADAPTER_MODE === 'API' && env.BETF4_BASE_URL && env.BETF4_API_KEY) {
      this.gateway = new RestApiBetf4Adapter(env.BETF4_BASE_URL, env.BETF4_API_KEY);
    } else if (env.BETF4_ADAPTER_MODE === 'MOCK') {
      this.gateway = new MockBetf4Adapter();
    } else {
      this.gateway = new HybridManualBetf4Adapter();
    }
  }

  async getPlayerContext(contactId: string, refresh = false) {
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, deletedAt: null },
      include: {
        betf4Snapshots: { take: 1, orderBy: { syncedAt: 'desc' } },
        betf4ManualActions: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: { performedBy: { select: { id: true, fullName: true } } },
        },
      },
    });

    if (!contact) {
      throw new NotFoundException('Cliente no encontrado');
    }

    const env = getApiEnv();
    let liveSummary: Betf4PlayerSummary | null = null;

    if (contact.betf4PlayerId && (refresh || contact.betf4Snapshots.length === 0)) {
      liveSummary = await this.gateway.getPlayerSummary(contact.betf4PlayerId);
      if (liveSummary) {
        await prisma.betf4SyncSnapshot.upsert({
          where: {
            entityType_externalId: {
              entityType: 'PLAYER',
              externalId: contact.betf4PlayerId,
            },
          },
          update: {
            contactId: contact.id,
            currency: liveSummary.currency,
            availableBalance: liveSummary.availableBalance ?? null,
            sales30d: liveSummary.totalVolume30d ?? null,
            payloadJson: liveSummary,
            source: liveSummary.source,
            syncedAt: new Date(),
          },
          create: {
            entityType: 'PLAYER',
            externalId: contact.betf4PlayerId,
            contactId: contact.id,
            currency: liveSummary.currency,
            availableBalance: liveSummary.availableBalance ?? null,
            sales30d: liveSummary.totalVolume30d ?? null,
            payloadJson: liveSummary,
            source: liveSummary.source,
          },
        });
      }
    }

    const latestSnapshot = contact.betf4Snapshots[0] ?? null;

    return {
      adapterMode: this.gateway.mode,
      panelUrl: env.BETF4_PANEL_URL,
      betf4PlayerId: contact.betf4PlayerId,
      summary:
        liveSummary ??
        (latestSnapshot
          ? {
              externalId: latestSnapshot.externalId,
              currency: latestSnapshot.currency,
              availableBalance: latestSnapshot.availableBalance
                ? Number(latestSnapshot.availableBalance)
                : undefined,
              totalVolume30d: latestSnapshot.sales30d ? Number(latestSnapshot.sales30d) : undefined,
              source: latestSnapshot.source,
              syncedAt: latestSnapshot.syncedAt.toISOString(),
            }
          : null),
      recentManualActions: contact.betf4ManualActions.map((a) => ({
        ...a,
        amount: a.amount ? Number(a.amount) : null,
      })),
    };
  }

  async linkPlayerId(contactId: string, betf4PlayerId: string, user: AuthUser) {
    const contact = await prisma.contact.findFirst({ where: { id: contactId, deletedAt: null } });
    if (!contact) {
      throw new NotFoundException('Cliente no encontrado');
    }

    const cleanId = betf4PlayerId.trim();
    const updated = await prisma.contact.update({
      where: { id: contactId },
      data: { betf4PlayerId: cleanId },
    });

    await prisma.betf4ManualAction.create({
      data: {
        contactId,
        actionType: 'ACCOUNT_LINKED',
        currency: 'VES',
        referenceCode: cleanId,
        notes: `Cuenta Betf4 vinculada: ${cleanId}`,
        performedByUserId: user.id,
      },
    });

    await prisma.activity.create({
      data: {
        contactId,
        type: 'BETF4_EVENT',
        body: `ID de Betf4 vinculado: ${cleanId}`,
        createdBy: user.id,
      },
    });

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: 'betf4:link_player',
      resourceType: 'contact',
      resourceId: contactId,
      afterJson: { betf4PlayerId: cleanId },
    });

    return { contactId: updated.id, betf4PlayerId: updated.betf4PlayerId };
  }

  async logManualAction(input: Betf4ManualActionInput, user: AuthUser) {
    const contact = await prisma.contact.findFirst({
      where: { id: input.contactId, deletedAt: null },
    });
    if (!contact) {
      throw new NotFoundException('Cliente no encontrado');
    }

    const action = await prisma.betf4ManualAction.create({
      data: {
        contactId: input.contactId,
        actionType: input.actionType,
        amount: input.amount ?? null,
        currency: input.currency,
        referenceCode: input.referenceCode ?? null,
        notes: input.notes ?? null,
        performedByUserId: user.id,
      },
      include: { performedBy: { select: { id: true, fullName: true } } },
    });

    const amountText = input.amount != null ? ` (${input.amount.toFixed(2)} ${input.currency})` : '';
    const refText = input.referenceCode ? ` · Ref: ${input.referenceCode}` : '';

    await prisma.activity.create({
      data: {
        contactId: input.contactId,
        type: 'BETF4_EVENT',
        body: `Betf4 [${input.actionType}]${amountText}${refText}${input.notes ? ` — ${input.notes}` : ''}`,
        createdBy: user.id,
      },
    });

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: `betf4:manual_${input.actionType.toLowerCase()}`,
      resourceType: 'betf4_manual_action',
      resourceId: action.id,
      afterJson: {
        contactId: input.contactId,
        amount: input.amount ?? null,
        currency: input.currency,
        referenceCode: input.referenceCode ?? null,
      },
    });

    await this.cacheService.del(`player:tickets:${input.contactId}`);

    return {
      ...action,
      amount: action.amount ? Number(action.amount) : null,
    };
  }

  /**
   * Emisión nativa de ticket de lotería desde el CRM (preparado para disparar API Betf4).
   * Incluye idempotencia obligatoria por UUID para impedir compras duplicadas.
   */
  async issueLotteryTicket(input: CreateLotteryTicketInput, user: AuthUser) {
    // Bloqueo estricto en backend: NUNCA emitir tickets de sorteos ya cerrados hoy (hora Caracas)
    if (!input.lotteryName.toLowerCase().includes('otra')) {
      const check = isDrawOpenToday(input.lotteryName, input.drawTime);
      if (!check.open) {
        const available =
          check.openDraws.length > 0
            ? `Horarios abiertos hoy: ${check.openDraws.join(', ')}.`
            : `Todos los sorteos de hoy ya cerraron (hora Caracas: ${check.caracasTime}).`;
        throw new BadRequestException(
          `No se puede emitir jugada: ${input.lotteryName} (${input.drawTime}) ya cerró. ${available}`,
        );
      }
    }

    const contact = await prisma.contact.findFirst({
      where: { id: input.contactId, deletedAt: null },
    });
    if (!contact) {
      throw new NotFoundException('Cliente no encontrado');
    }

    const idemEventId = `ticket:${input.idempotencyKey}`;
    const duplicate = await prisma.webhookEventProcessed.findUnique({
      where: {
        provider_externalEventId: {
          provider: 'BETF4',
          externalEventId: idemEventId,
        },
      },
    });
    if (duplicate) {
      return { duplicated: true, idempotencyKey: input.idempotencyKey };
    }

    await prisma.webhookEventProcessed.create({
      data: {
        provider: 'BETF4',
        externalEventId: idemEventId,
      },
    });

    const ticketCode = `TK-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
    const status = input.initialStatus ?? 'SOLICITUD';
    const ticketMeta = JSON.stringify({
      ticketCode,
      lotteryName: input.lotteryName,
      playMode: input.playMode,
      drawTime: input.drawTime,
      numbers: input.numbers,
      currency: input.currency,
      paymentMethod: input.paymentMethod,
      paymentReference: input.paymentReference ?? null,
      playerName: contact.fullName,
      status,
      mode: this.gateway.mode,
    });

    const action = await prisma.betf4ManualAction.create({
      data: {
        contactId: input.contactId,
        actionType: status === 'COBRADO' ? 'PRIZE_PAYOUT_CONFIRMED' : 'RECHARGE_CONFIRMED',
        amount: input.amountVes,
        currency: input.currency,
        referenceCode: ticketCode,
        notes: ticketMeta,
        performedByUserId: user.id,
      },
    });

    const currencySymbol =
      input.currency === 'VES'
        ? 'Bs.'
        : input.currency === 'USD'
          ? 'USD $'
          : input.currency === 'COP'
            ? 'COP $'
            : 'R$';

    await prisma.activity.create({
      data: {
        contactId: input.contactId,
        type: 'BETF4_EVENT',
        body: `Ticket [${status}] ${ticketCode} · ${input.lotteryName} (${input.playMode}) · Jugada: ${input.numbers} · ${currencySymbol} ${input.amountVes.toFixed(2)}`,
        createdBy: user.id,
      },
    });

    // ⚡ Automatización del Pipeline B2C según estado del ticket
    if (status === 'SOLICITUD') {
      await this.automationService.ensureContactInSalesPipeline(
        contact.id,
        contact.fullName,
        2,
        0,
        `Solicitud de jugada ${ticketCode}`,
      );
    } else if (status === 'PAGADO') {
      const paidCount = await prisma.betf4ManualAction.count({
        where: { contactId: contact.id, actionType: 'RECHARGE_CONFIRMED' },
      });
      await this.automationService.ensureContactInSalesPipeline(
        contact.id,
        contact.fullName,
        paidCount >= 2 ? 4 : 3,
        input.currency === 'VES' ? input.amountVes : 0,
        `Ticket PAGADO ${ticketCode}`,
      );
    }

    if (input.conversationId) {
      const chatText =
        status === 'SOLICITUD'
          ? `⏳ SOLICITUD DE JUGADA #${ticketCode}\nLotería: ${input.lotteryName} (${input.playMode})\nJugada: ${input.numbers}\nTotal: ${currencySymbol} ${input.amountVes.toFixed(2)} (${input.paymentMethod})\nEstado: Pendiente por validar comprobante de pago.`
          : `🎟️ TICKET OFICIAL PAGADO #${ticketCode}\nLotería: ${input.lotteryName} (${input.playMode} · ${input.drawTime})\nJugada: ${input.numbers}\nTotal: ${currencySymbol} ${input.amountVes.toFixed(2)} (${input.paymentMethod})\nEstado: PAGADO Y ACTIVO`;

      await prisma.message.create({
        data: {
          conversationId: input.conversationId,
          direction: 'OUTBOUND',
          senderType: 'SYSTEM',
          senderUserId: user.id,
          content: chatText,
          deliveryStatus: 'SENT',
        },
      });
      await prisma.conversation.update({
        where: { id: input.conversationId },
        data: {
          lastMessageAt: new Date(),
          lastMessagePreview: `${status === 'SOLICITUD' ? '⏳ Solicitud' : '🎟️ Pagado'} #${ticketCode} · ${input.lotteryName}`,
        },
      });
      this.realtimeService.emit({
        type: 'ticket.issued',
        conversationId: input.conversationId,
        payload: { ticketCode, status, lotteryName: input.lotteryName, amountVes: input.amountVes },
      });
    }

    await this.cacheService.del(`player:tickets:${input.contactId}`);

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: 'betf4:issue_lottery_ticket',
      resourceType: 'betf4_ticket',
      resourceId: ticketCode,
      afterJson: {
        contactId: input.contactId,
        status,
        lotteryName: input.lotteryName,
        numbers: input.numbers,
        amountVes: input.amountVes,
        idempotencyKey: input.idempotencyKey,
      },
    });

    return {
      duplicated: false,
      id: action.id,
      ticketCode,
      lotteryName: input.lotteryName,
      drawTime: input.drawTime,
      numbers: input.numbers,
      amountVes: input.amountVes,
      status,
      createdAt: action.createdAt.toISOString(),
    };
  }

  /**
   * Transición oficial de estado: SOLICITUD -> PAGADO (al comprobar Pago Móvil) -> COBRADO (al pagar premio).
   * Mueve automáticamente al jugador en el Pipeline Kanban y notifica en vivo por SSE.
   */
  async updateTicketStatus(ticketId: string, input: UpdateTicketStatusInput, user: AuthUser) {
    const existing = await prisma.betf4ManualAction.findUnique({
      where: { id: ticketId },
      include: { contact: true },
    });
    if (!existing) throw new NotFoundException('Ticket no encontrado');

    let meta: Record<string, unknown> = {};
    if (existing.notes && existing.notes.startsWith('{')) {
      try {
        meta = JSON.parse(existing.notes) as Record<string, unknown>;
      } catch {
        meta = {};
      }
    }

    const previousStatus = String(meta.status ?? 'SOLICITUD');
    const ticketCode = String(meta.ticketCode ?? existing.referenceCode ?? existing.id.slice(0, 8));
    meta.status = input.status;
    if (input.paymentReference) {
      meta.paymentReference = input.paymentReference;
    }

    const updated = await prisma.betf4ManualAction.update({
      where: { id: ticketId },
      data: {
        actionType: input.status === 'COBRADO' ? 'PRIZE_PAYOUT_CONFIRMED' : 'RECHARGE_CONFIRMED',
        notes: JSON.stringify(meta),
      },
    });

    await this.cacheService.del(`player:tickets:${existing.contactId}`);

    // ⚡ Automatización Kanban al comprobar pago o cobrar premio
    if (input.status === 'PAGADO') {
      const paidCount = await prisma.betf4ManualAction.count({
        where: { contactId: existing.contactId, actionType: 'RECHARGE_CONFIRMED' },
      });
      await this.automationService.ensureContactInSalesPipeline(
        existing.contactId,
        existing.contact.fullName,
        paidCount >= 2 ? 4 : 3,
        existing.currency === 'VES' && existing.amount ? Number(existing.amount) : 0,
        `Pago confirmado ${ticketCode}`,
      );
    }

    const convId =
      input.conversationId ??
      (
        await prisma.conversation.findFirst({
          where: { contactId: existing.contactId },
          orderBy: { lastMessageAt: 'desc' },
          select: { id: true },
        })
      )?.id;

    if (convId) {
      const msg =
        input.status === 'PAGADO'
          ? `✅ PAGO CONFIRMADO · Ticket #${ticketCode} ahora está PAGADO y ACTIVO para el sorteo.`
          : input.status === 'COBRADO'
            ? `🏆 PREMIO COBRADO · El pago del Ticket #${ticketCode} fue completado exitosamente.`
            : `⏳ Ticket #${ticketCode} marcado como SOLICITUD pendiente de pago.`;

      await prisma.message.create({
        data: {
          conversationId: convId,
          direction: 'OUTBOUND',
          senderType: 'SYSTEM',
          senderUserId: user.id,
          content: msg,
          deliveryStatus: 'SENT',
        },
      });
      await prisma.conversation.update({
        where: { id: convId },
        data: { lastMessageAt: new Date(), lastMessagePreview: msg.slice(0, 260) },
      });
      this.realtimeService.emit({
        type: 'ticket.issued',
        conversationId: convId,
        payload: { ticketCode, status: input.status },
      });
    }

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: 'betf4:update_ticket_status',
      resourceType: 'betf4_ticket',
      resourceId: ticketCode,
      beforeJson: { status: previousStatus },
      afterJson: { status: input.status, paymentReference: input.paymentReference ?? null },
    });

    return { id: updated.id, ticketCode, status: input.status };
  }

  /**
   * Lista todos los pagos reportados por jugadores con su captura, referencia y estado de verificación.
   */
  async listPaymentReports(statusFilter?: string) {
    const rows = await prisma.betf4ManualAction.findMany({
      where: { actionType: 'SUPPORT_ESCALATION' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        contact: { select: { id: true, fullName: true, phoneE164: true } },
      },
    });

    const reports = rows
      .map((r) => {
        if (!r.notes?.startsWith('{')) return null;
        try {
          const meta = JSON.parse(r.notes) as Record<string, unknown>;
          if (meta.kind !== 'PAYMENT_REPORT') return null;
          return {
            id: r.id,
            contactId: r.contactId,
            playerName: String(meta.playerName ?? r.contact.fullName),
            playerPhone: String(meta.playerPhone ?? r.contact.phoneE164),
            currency: String(meta.currency ?? r.currency),
            method: String(meta.method ?? 'PAGO_MOVIL'),
            amount: r.amount ? Number(r.amount) : Number(meta.amount ?? 0),
            referenceNumber: String(meta.referenceNumber ?? r.referenceCode ?? ''),
            senderBankOrName: String(meta.senderBankOrName ?? ''),
            notes: String(meta.notes ?? ''),
            reviewStatus: String(meta.reviewStatus ?? 'PENDIENTE') as
              | 'PENDIENTE'
              | 'APROBADO'
              | 'RECHAZADO',
            reviewReason: (meta.reviewReason as string | undefined) ?? null,
            screenshotDataUrl: String(meta.screenshotDataUrl ?? ''),
            createdAt: r.createdAt.toISOString(),
          };
        } catch {
          return null;
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (statusFilter && ['PENDIENTE', 'APROBADO', 'RECHAZADO'].includes(statusFilter.toUpperCase())) {
      return reports.filter((r) => r.reviewStatus === statusFilter.toUpperCase());
    }
    return reports;
  }

  async reviewPaymentReport(
    paymentId: string,
    decision: 'APROBADO' | 'RECHAZADO',
    reason: string | undefined,
    user: AuthUser,
  ) {
    const existing = await prisma.betf4ManualAction.findUnique({
      where: { id: paymentId },
      include: { contact: true },
    });
    if (!existing || !existing.notes?.startsWith('{')) {
      throw new NotFoundException('Reporte de pago no encontrado');
    }

    const meta = JSON.parse(existing.notes) as Record<string, unknown>;
    meta.reviewStatus = decision;
    meta.reviewReason = reason ?? null;
    meta.reviewedBy = user.fullName;
    meta.reviewedAt = new Date().toISOString();

    await prisma.betf4ManualAction.update({
      where: { id: paymentId },
      data: { notes: JSON.stringify(meta) },
    });

    const conv = await prisma.conversation.findFirst({
      where: { contactId: existing.contactId },
      orderBy: { lastMessageAt: 'desc' },
    });

    const ref = String(meta.referenceNumber ?? existing.referenceCode ?? '');
    const msgText =
      decision === 'APROBADO'
        ? `✅ PAGO VERIFICADO EN BANCO · Sr. ${existing.contact.fullName.split(' ')[0]}, su pago (Ref. ${ref}) por ${existing.amount} ${existing.currency} fue APROBADO.`
        : `❌ PAGO NO VERIFICADO · Sr. ${existing.contact.fullName.split(' ')[0]}, su pago (Ref. ${ref}) fue rechazado${reason ? `: ${reason}` : '. Por favor verifique la referencia y envíe nuevamente.'}`;

    if (conv) {
      await prisma.message.create({
        data: {
          conversationId: conv.id,
          direction: 'OUTBOUND',
          senderType: 'SYSTEM',
          senderUserId: user.id,
          content: msgText,
          deliveryStatus: 'SENT',
        },
      });
      await prisma.conversation.update({
        where: { id: conv.id },
        data: { lastMessageAt: new Date(), lastMessagePreview: msgText.slice(0, 260) },
      });
      this.realtimeService.emit({
        type: 'message.created',
        conversationId: conv.id,
        payload: { decision, referenceNumber: ref },
      });
    }

    if (decision === 'APROBADO') {
      await this.automationService.ensureContactInSalesPipeline(
        existing.contactId,
        existing.contact.fullName,
        3,
        existing.currency === 'VES' && existing.amount ? Number(existing.amount) : 0,
        `Pago aprobado Ref ${ref}`,
      );
    }

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: `payments:${decision.toLowerCase()}`,
      resourceType: 'payment_report',
      resourceId: paymentId,
      afterJson: { decision, referenceNumber: ref, reason: reason ?? null },
    });

    return { id: paymentId, reviewStatus: decision };
  }
}
