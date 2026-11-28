import { Injectable } from '@nestjs/common';
import { prisma } from '@crm/database';
import { decryptAes256Gcm, encryptAes256Gcm, type EncryptedPayload } from '@crm/security';
import { AuditService } from '../audit/audit.service';
import { getApiEnv } from '../common/env';
import { SettingsService } from '../settings/settings.service';

export interface ReportRecipient {
  role: 'OWNER' | 'ADMIN' | 'ACCOUNTANT';
  label: string;
  name: string;
  email: string;
  telegramChatId: string;
  whatsappPhone: string;
  enabled: boolean;
}

export interface ReportDispatchConfig {
  scheduleTimeCaracas: string;
  telegramBotToken?: string;
  webhookUrl?: string;
  recipients: ReportRecipient[];
}

const REPORT_CONFIG_KEY = 'daily_report_config_v1';

const DEFAULT_REPORT_CONFIG: ReportDispatchConfig = {
  scheduleTimeCaracas: '22:15',
  recipients: [
    {
      role: 'OWNER',
      label: 'Dueño / Dirección',
      name: 'Dueño',
      email: '',
      telegramChatId: '',
      whatsappPhone: '',
      enabled: true,
    },
    {
      role: 'ADMIN',
      label: 'Administradora (Conciliación)',
      name: 'Administradora',
      email: '',
      telegramChatId: '',
      whatsappPhone: '',
      enabled: true,
    },
    {
      role: 'ACCOUNTANT',
      label: 'Contador / Contadora',
      name: 'Contabilidad',
      email: '',
      telegramChatId: '',
      whatsappPhone: '',
      enabled: true,
    },
  ],
};

function getCaracasDateString(date?: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date ?? new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
  ) {}

  private toVes(amount: number, currency: string, rates: { USD: number; COP: number; BRL: number }): number {
    const cur = currency.toUpperCase();
    if (cur === 'USD') return amount * rates.USD;
    if (cur === 'COP') return amount * rates.COP;
    if (cur === 'BRL') return amount * rates.BRL;
    return amount;
  }

  async getDailySummary(dateStr?: string) {
    const targetDate = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getCaracasDateString();
    const startUtc = new Date(`${targetDate}T04:00:00.000Z`); // 00:00 Caracas (UTC-4)
    const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);

    const finance = await this.settingsService.getFinanceSettings();
    const actions = await prisma.betf4ManualAction.findMany({
      where: { createdAt: { gte: startUtc, lt: endUtc } },
      orderBy: { createdAt: 'desc' },
      include: {
        contact: { select: { fullName: true, phoneE164: true } },
      },
    });

    const salesByCurrency: Record<string, number> = { VES: 0, USD: 0, COP: 0, BRL: 0 };
    const salesByMethod: Record<string, { count: number; totalVes: number }> = {};
    const salesByLottery: Record<string, { count: number; totalVes: number }> = {};
    const ticketCounts = { SOLICITUD: 0, PAGADO: 0, COBRADO: 0 };
    const paymentCounts = { PENDIENTE: 0, APROBADO: 0, RECHAZADO: 0 };

    let totalPaidSalesVes = 0;
    let totalPrizesPaidVes = 0;
    const accountingRows: Array<{
      time: string;
      type: string;
      code: string;
      player: string;
      lottery: string;
      method: string;
      currency: string;
      amount: number;
      amountVes: number;
      status: string;
    }> = [];

    for (const act of actions) {
      let meta: Record<string, unknown> = {};
      if (act.notes?.startsWith('{')) {
        try {
          meta = JSON.parse(act.notes) as Record<string, unknown>;
        } catch {
          meta = {};
        }
      }

      const amount = act.amount ? Number(act.amount) : 0;
      const currency = String(meta.currency ?? act.currency ?? 'VES').toUpperCase();
      const amountVes = this.toVes(amount, currency, finance.ratesToVes);

      if (meta.kind === 'PAYMENT_REPORT') {
        const st = String(meta.reviewStatus ?? 'PENDIENTE').toUpperCase();
        if (st === 'APROBADO') paymentCounts.APROBADO += 1;
        else if (st === 'RECHAZADO') paymentCounts.RECHAZADO += 1;
        else paymentCounts.PENDIENTE += 1;
        continue;
      }

      const status = String(
        meta.status ?? (act.actionType === 'PRIZE_PAYOUT_CONFIRMED' ? 'COBRADO' : 'PAGADO'),
      ).toUpperCase();

      if (status === 'SOLICITUD') ticketCounts.SOLICITUD += 1;
      else if (status === 'COBRADO') ticketCounts.COBRADO += 1;
      else ticketCounts.PAGADO += 1;

      const method = String(meta.paymentMethod ?? 'PAGO_MOVIL');
      const lottery = String(meta.lotteryName ?? 'Triple Pirámide de Oro');

      if (status === 'PAGADO' || status === 'COBRADO') {
        salesByCurrency[currency] = (salesByCurrency[currency] ?? 0) + amount;
        totalPaidSalesVes += amountVes;
        if (!salesByMethod[method]) salesByMethod[method] = { count: 0, totalVes: 0 };
        salesByMethod[method]!.count += 1;
        salesByMethod[method]!.totalVes += amountVes;

        if (!salesByLottery[lottery]) salesByLottery[lottery] = { count: 0, totalVes: 0 };
        salesByLottery[lottery]!.count += 1;
        salesByLottery[lottery]!.totalVes += amountVes;
      }

      if (status === 'COBRADO' || act.actionType === 'PRIZE_PAYOUT_CONFIRMED') {
        totalPrizesPaidVes += amountVes;
      }

      accountingRows.push({
        time: act.createdAt.toISOString(),
        type: act.actionType,
        code: String(meta.ticketCode ?? act.referenceCode ?? act.id.slice(0, 8)),
        player: act.contact.fullName,
        lottery,
        method,
        currency,
        amount,
        amountVes: Number(amountVes.toFixed(2)),
        status,
      });
    }

    const netProfitVes = totalPaidSalesVes - totalPrizesPaidVes;
    const usdRate = finance.ratesToVes.USD || 52;
    const netProfitUsd = netProfitVes / usdRate;

    const ownerMessage = [
      `📊 CIERRE DIARIO DUEÑO (${targetDate})`,
      `• Ventas Confirmadas: Bs. ${totalPaidSalesVes.toFixed(2)} (≈ $${(totalPaidSalesVes / usdRate).toFixed(2)} USD)`,
      `• Premios Pagados: Bs. ${totalPrizesPaidVes.toFixed(2)}`,
      `• Utilidad Neta: Bs. ${netProfitVes.toFixed(2)} (≈ $${netProfitUsd.toFixed(2)} USD)`,
      `• Tickets: ${ticketCounts.PAGADO} Pagados · ${ticketCounts.SOLICITUD} Solicitudes · ${ticketCounts.COBRADO} Cobrados`,
      `• Pagos reportados: ${paymentCounts.APROBADO} Aprobados · ${paymentCounts.PENDIENTE} Pendientes · ${paymentCounts.RECHAZADO} Rechazados`,
    ].join('\n');

    const adminMessage = [
      `💳 CUADRE DE CAJA ADMINISTRACIÓN (${targetDate})`,
      `• Por moneda: VES ${salesByCurrency.VES?.toFixed(2) ?? '0.00'} | USD ${salesByCurrency.USD?.toFixed(2) ?? '0.00'} | COP ${salesByCurrency.COP?.toFixed(2) ?? '0.00'} | BRL ${salesByCurrency.BRL?.toFixed(2) ?? '0.00'}`,
      `• Pagos por revisar: ${paymentCounts.PENDIENTE} pendientes | ${paymentCounts.APROBADO} aprobados | ${paymentCounts.RECHAZADO} rechazados`,
      ...Object.entries(salesByMethod).map(
        ([m, v]) => `  - ${m}: ${v.count} ops · Bs. ${v.totalVes.toFixed(2)}`,
      ),
    ].join('\n');

    const accountantMessage = [
      `🧾 RESUMEN CONTABLE (${targetDate})`,
      `• Tasa referencia: 1 USD = Bs. ${usdRate.toFixed(2)} | 1 BRL = Bs. ${finance.ratesToVes.BRL.toFixed(2)} | 1 COP = Bs. ${finance.ratesToVes.COP.toFixed(4)}`,
      `• Ingresos Brutos (VES eq.): Bs. ${totalPaidSalesVes.toFixed(2)}`,
      `• Egresos Premios (VES eq.): Bs. ${totalPrizesPaidVes.toFixed(2)}`,
      `• Resultado Neto (VES eq.): Bs. ${netProfitVes.toFixed(2)}`,
      `• Total movimientos auditados: ${accountingRows.length}`,
    ].join('\n');

    return {
      date: targetDate,
      ratesToVes: finance.ratesToVes,
      totals: {
        totalPaidSalesVes: Number(totalPaidSalesVes.toFixed(2)),
        totalPaidSalesUsd: Number((totalPaidSalesVes / usdRate).toFixed(2)),
        totalPrizesPaidVes: Number(totalPrizesPaidVes.toFixed(2)),
        netProfitVes: Number(netProfitVes.toFixed(2)),
        netProfitUsd: Number(netProfitUsd.toFixed(2)),
      },
      salesByCurrency,
      salesByMethod,
      salesByLottery,
      ticketCounts,
      paymentCounts,
      messages: {
        owner: ownerMessage,
        admin: adminMessage,
        accountant: accountantMessage,
      },
      accountingRows,
    };
  }

  async getDailyCsv(dateStr?: string): Promise<string> {
    const summary = await this.getDailySummary(dateStr);
    const header = 'FechaUTC,Tipo,Codigo,Jugador,Loteria,MetodoPago,Moneda,MontoOriginal,EquivalenteVES,Estado';
    const lines = summary.accountingRows.map((r) =>
      [
        r.time,
        r.type,
        r.code,
        `"${r.player.replace(/"/g, '""')}"`,
        `"${r.lottery.replace(/"/g, '""')}"`,
        r.method,
        r.currency,
        r.amount.toFixed(2),
        r.amountVes.toFixed(2),
        r.status,
      ].join(','),
    );
    return [header, ...lines].join('\n');
  }

  async getRecipientsConfig(): Promise<ReportDispatchConfig & { hasTelegramBotToken: boolean }> {
    const env = getApiEnv();
    const row = await prisma.integrationSecret.findUnique({
      where: { provider_keyName: { provider: 'BETF4', keyName: REPORT_CONFIG_KEY } },
    });
    if (!row) {
      return { ...DEFAULT_REPORT_CONFIG, hasTelegramBotToken: false };
    }
    try {
      const payload = JSON.parse(row.encryptedValue) as EncryptedPayload;
      const parsed = JSON.parse(
        decryptAes256Gcm(payload, env.APP_ENCRYPTION_MASTER_KEY),
      ) as ReportDispatchConfig;
      return {
        scheduleTimeCaracas: parsed.scheduleTimeCaracas || '22:15',
        webhookUrl: parsed.webhookUrl || '',
        recipients:
          Array.isArray(parsed.recipients) && parsed.recipients.length > 0
            ? parsed.recipients
            : DEFAULT_REPORT_CONFIG.recipients,
        hasTelegramBotToken: Boolean(parsed.telegramBotToken && parsed.telegramBotToken.length > 10),
      };
    } catch {
      return { ...DEFAULT_REPORT_CONFIG, hasTelegramBotToken: false };
    }
  }

  private async getRawRecipientsConfig(): Promise<ReportDispatchConfig> {
    const env = getApiEnv();
    const row = await prisma.integrationSecret.findUnique({
      where: { provider_keyName: { provider: 'BETF4', keyName: REPORT_CONFIG_KEY } },
    });
    if (!row) return DEFAULT_REPORT_CONFIG;
    try {
      const payload = JSON.parse(row.encryptedValue) as EncryptedPayload;
      return JSON.parse(
        decryptAes256Gcm(payload, env.APP_ENCRYPTION_MASTER_KEY),
      ) as ReportDispatchConfig;
    } catch {
      return DEFAULT_REPORT_CONFIG;
    }
  }

  async saveRecipientsConfig(
    actorUserId: string,
    input: ReportDispatchConfig,
  ) {
    const env = getApiEnv();
    const existing = await this.getRawRecipientsConfig();
    const nextConfig: ReportDispatchConfig = {
      scheduleTimeCaracas: input.scheduleTimeCaracas || '22:15',
      telegramBotToken:
        input.telegramBotToken && input.telegramBotToken.trim().length > 5
          ? input.telegramBotToken.trim()
          : existing.telegramBotToken,
      webhookUrl: input.webhookUrl?.trim() ?? existing.webhookUrl ?? '',
      recipients: input.recipients,
    };

    const encrypted = encryptAes256Gcm(JSON.stringify(nextConfig), env.APP_ENCRYPTION_MASTER_KEY);
    await prisma.integrationSecret.upsert({
      where: { provider_keyName: { provider: 'BETF4', keyName: REPORT_CONFIG_KEY } },
      update: {
        encryptedValue: JSON.stringify(encrypted),
        iv: encrypted.iv,
        authTag: encrypted.authTag,
      },
      create: {
        provider: 'BETF4',
        keyName: REPORT_CONFIG_KEY,
        encryptedValue: JSON.stringify(encrypted),
        iv: encrypted.iv,
        authTag: encrypted.authTag,
      },
    });

    await this.auditService.record({
      actorUserId,
      action: 'reports.recipients.updated',
      resourceType: 'integration_secret',
      resourceId: REPORT_CONFIG_KEY,
      afterJson: { scheduleTimeCaracas: nextConfig.scheduleTimeCaracas },
    });

    return this.getRecipientsConfig();
  }

  async dispatchDailyReports(actorUserId: string, dateStr?: string) {
    const summary = await this.getDailySummary(dateStr);
    const config = await this.getRawRecipientsConfig();
    const deliveries: Array<{ role: string; channel: string; status: string; detail: string }> = [];

    for (const rec of config.recipients.filter((r) => r.enabled)) {
      const text =
        rec.role === 'OWNER'
          ? summary.messages.owner
          : rec.role === 'ADMIN'
            ? summary.messages.admin
            : summary.messages.accountant;

      if (config.telegramBotToken && rec.telegramChatId) {
        try {
          const res = await fetch(
            `https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chat_id: rec.telegramChatId, text }),
            },
          );
          deliveries.push({
            role: rec.label,
            channel: 'Telegram',
            status: res.ok ? 'SENT' : 'FAILED',
            detail: res.ok ? `Enviado a chat ${rec.telegramChatId}` : `HTTP ${res.status}`,
          });
        } catch {
          deliveries.push({
            role: rec.label,
            channel: 'Telegram',
            status: 'FAILED',
            detail: 'Error de red enviando a Telegram',
          });
        }
      }

      if (config.webhookUrl && (rec.email || rec.whatsappPhone)) {
        try {
          const res = await fetch(config.webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: 'daily_report.dispatch',
              date: summary.date,
              role: rec.role,
              name: rec.name,
              email: rec.email,
              whatsappPhone: rec.whatsappPhone,
              message: text,
            }),
          });
          deliveries.push({
            role: rec.label,
            channel: 'Webhook (Correo/WhatsApp)',
            status: res.ok ? 'SENT' : 'FAILED',
            detail: res.ok ? 'Entregado a n8n/SMTP' : `HTTP ${res.status}`,
          });
        } catch {
          deliveries.push({
            role: rec.label,
            channel: 'Webhook (Correo/WhatsApp)',
            status: 'FAILED',
            detail: 'Webhook no accesible',
          });
        }
      }
    }

    await this.auditService.record({
      actorUserId,
      action: 'reports.daily.dispatched',
      resourceType: 'report',
      resourceId: summary.date,
      afterJson: { deliveriesCount: deliveries.length },
    });

    return {
      date: summary.date,
      deliveries,
      note:
        deliveries.length === 0
          ? 'No hay Bot de Telegram ni Webhook configurado aún; puedes copiar los resúmenes listos o configurar los canales arriba.'
          : `Se procesaron ${deliveries.length} envíos.`,
      messages: summary.messages,
    };
  }

  /**
   * Cruza automáticamente los tickets PAGADO del día contra los resultados en vivo
   * de Triple Pirámide de Oro y Zoológico Activo.
   */
  async checkWinnersToday(actorUserId: string) {
    const today = getCaracasDateString();
    const startUtc = new Date(`${today}T04:00:00.000Z`);

    const liveNumbers: Array<{ lottery: string; draw: string; value: string }> = [];
    for (const pt of [1, 2]) {
      try {
        const res = await fetch(`https://apiweb.triplepiramidedeoro.com/api/resultados?product_type=${pt}`);
        if (!res.ok) continue;
        const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
        for (const r of json.data ?? []) {
          const val = String(r.resultado ?? r.numero ?? r.animal ?? r.triple_a ?? '').trim();
          if (val) {
            liveNumbers.push({
              lottery: pt === 1 ? 'Triple Pirámide de Oro' : 'Zoológico Activo',
              draw: String(r.hora ?? r.horario ?? r.sorteo ?? ''),
              value: val.toLowerCase(),
            });
          }
        }
      } catch {
        // continuar con siguiente API
      }
    }

    const paidTickets = await prisma.betf4ManualAction.findMany({
      where: {
        createdAt: { gte: startUtc },
        actionType: 'RECHARGE_CONFIRMED',
      },
      include: { contact: { select: { id: true, fullName: true, phoneE164: true } } },
    });

    const winners: Array<{
      ticketId: string;
      ticketCode: string;
      playerName: string;
      lotteryName: string;
      numbers: string;
      matchedResult: string;
      estimatedPrize: number;
      currency: string;
    }> = [];

    for (const t of paidTickets) {
      if (!t.notes?.startsWith('{')) continue;
      let meta: Record<string, unknown>;
      try {
        meta = JSON.parse(t.notes) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (String(meta.status ?? '').toUpperCase() !== 'PAGADO') continue;

      const lotteryName = String(meta.lotteryName ?? '');
      const numbers = String(meta.numbers ?? '').toLowerCase();
      const playMode = String(meta.playMode ?? '');

      const match = liveNumbers.find(
        (ln) =>
          lotteryName.toLowerCase().includes(ln.lottery.toLowerCase().slice(0, 8)) &&
          numbers.includes(ln.value),
      );
      if (!match) continue;

      const baseAmount = t.amount ? Number(t.amount) : 0;
      const multiplier = playMode.includes('Zodiacal')
        ? 6000
        : playMode.includes('Triple')
          ? 600
          : numbers.includes('63') || numbers.includes('comod')
            ? 120
            : 60;

      winners.push({
        ticketId: t.id,
        ticketCode: String(meta.ticketCode ?? t.referenceCode ?? t.id.slice(0, 8)),
        playerName: t.contact.fullName,
        lotteryName,
        numbers: String(meta.numbers ?? ''),
        matchedResult: `${match.draw} -> ${match.value.toUpperCase()}`,
        estimatedPrize: Number((baseAmount * multiplier).toFixed(2)),
        currency: String(meta.currency ?? t.currency ?? 'VES'),
      });
    }

    await this.auditService.record({
      actorUserId,
      action: 'reports.winners.checked',
      resourceType: 'report',
      resourceId: today,
      afterJson: { liveResultsCount: liveNumbers.length, winnersFound: winners.length },
    });

    return {
      date: today,
      liveResultsChecked: liveNumbers.length,
      paidTicketsChecked: paidTickets.length,
      winners,
    };
  }
}
