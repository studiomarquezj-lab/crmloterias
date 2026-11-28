import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import argon2 from 'argon2';
import { prisma } from '@crm/database';
import { decryptAes256Gcm, encryptAes256Gcm, type EncryptedPayload } from '@crm/security';
import { AuditService } from '../audit/audit.service';
import { getApiEnv } from '../common/env';

export interface ReceivingAccountConfig {
  id: string;
  title: string;
  currency: 'VES' | 'USD' | 'COP' | 'BRL';
  copyText: string;
  details: string;
}

export interface FinanceSettingsConfig {
  ratesToVes: {
    USD: number;
    COP: number;
    BRL: number;
  };
  bcvSource?: string;
  bcvUpdatedAt?: string;
  autoSyncBcv?: boolean;
  receivingAccounts: ReceivingAccountConfig[];
  updatedAt: string;
}

const FINANCE_SECRET_KEY = 'finance_settings_v1';

const DEFAULT_FINANCE_SETTINGS: FinanceSettingsConfig = {
  ratesToVes: {
    USD: 926.36,
    COP: 0.2591,
    BRL: 165.89,
  },
  bcvSource: 'BCV Oficial',
  bcvUpdatedAt: new Date().toISOString(),
  autoSyncBcv: true,
  receivingAccounts: [
    {
      id: 'ves',
      title: 'Pago Móvil (Bolívares VES)',
      currency: 'VES',
      copyText: 'Banco: Banesco (0134) | Teléfono: 0412-7786726 | RIF: J-00000000-0',
      details: 'Banesco (0134) · 0412-7786726 · RIF J-00000000-0',
    },
    {
      id: 'usd_zelle',
      title: 'Zelle (Dólares USD)',
      currency: 'USD',
      copyText: 'Zelle: pagos@triplepiramidedeoro.com | Titular: Operadora Oficial',
      details: 'pagos@triplepiramidedeoro.com · Operadora Oficial',
    },
    {
      id: 'usd_binance',
      title: 'Binance Pay (USDT / USD)',
      currency: 'USD',
      copyText: 'Binance Pay ID: 482910384 | Alias: TaquillaOficial',
      details: 'Binance ID: 482910384 · TaquillaOficial',
    },
    {
      id: 'cop',
      title: 'Nequi / Daviplata (Pesos COP)',
      currency: 'COP',
      copyText: 'Nequi Colombia: +57 300 000 0000 | Titular: Taquilla Oficial',
      details: 'Nequi +57 300 000 0000 · Taquilla Oficial',
    },
    {
      id: 'brl',
      title: 'PIX (Reales BRL)',
      currency: 'BRL',
      copyText: 'Clave PIX: pix@triplepiramidedeoro.com | Titular: Taquilla Oficial',
      details: 'PIX: pix@triplepiramidedeoro.com',
    },
  ],
  updatedAt: new Date().toISOString(),
};

@Injectable()
export class SettingsService {
  private bcvCache: {
    rates: { USD: number; COP: number; BRL: number };
    updatedAt: string;
    fetchedAtMs: number;
  } | null = null;

  constructor(private readonly auditService: AuditService) {}

  async fetchLiveBcvRates(): Promise<{
    rates: { USD: number; COP: number; BRL: number };
    updatedAt: string;
    source: string;
  }> {
    const now = Date.now();
    if (this.bcvCache && now - this.bcvCache.fetchedAtMs < 15 * 60 * 1000) {
      return {
        rates: this.bcvCache.rates,
        updatedAt: this.bcvCache.updatedAt,
        source: 'BCV Oficial (dolarapi.com)',
      };
    }

    let usdVes = DEFAULT_FINANCE_SETTINGS.ratesToVes.USD;
    let updatedAt = new Date().toISOString();

    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(t);
      if (res.ok) {
        const data = (await res.json()) as { promedio?: number; fechaActualizacion?: string };
        if (typeof data.promedio === 'number' && data.promedio > 0) {
          usdVes = Number(data.promedio.toFixed(4));
        }
        if (data.fechaActualizacion) {
          updatedAt = data.fechaActualizacion;
        }
      }
    } catch {
      // fallback seguro al último valor
    }

    let copPerUsd = 3600;
    let brlPerUsd = 5.6;
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 3500);
      const fxRes = await fetch('https://open.er-api.com/v6/latest/USD', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(t);
      if (fxRes.ok) {
        const fx = (await fxRes.json()) as { rates?: { COP?: number; BRL?: number } };
        if (fx.rates?.COP && fx.rates.COP > 0) copPerUsd = fx.rates.COP;
        if (fx.rates?.BRL && fx.rates.BRL > 0) brlPerUsd = fx.rates.BRL;
      }
    } catch {
      // usar paridades base
    }

    const rates = {
      USD: Number(usdVes.toFixed(2)),
      COP: Number((usdVes / copPerUsd).toFixed(4)),
      BRL: Number((usdVes / brlPerUsd).toFixed(2)),
    };

    this.bcvCache = { rates, updatedAt, fetchedAtMs: now };
    return { rates, updatedAt, source: 'BCV Oficial (dolarapi.com)' };
  }

  async syncOfficialBcvRates(actorUserId: string): Promise<FinanceSettingsConfig> {
    this.bcvCache = null; // forzar recarga en vivo
    const current = await this.getFinanceSettings(false);
    const live = await this.fetchLiveBcvRates();
    return this.saveFinanceSettings(actorUserId, {
      ratesToVes: live.rates,
      receivingAccounts: current.receivingAccounts,
      bcvSource: live.source,
      bcvUpdatedAt: live.updatedAt,
      autoSyncBcv: true,
    });
  }

  async getFinanceSettings(useLiveBcv = true): Promise<FinanceSettingsConfig> {
    const env = getApiEnv();
    const row = await prisma.integrationSecret.findUnique({
      where: { provider_keyName: { provider: 'BETF4', keyName: FINANCE_SECRET_KEY } },
    });

    let base: FinanceSettingsConfig = DEFAULT_FINANCE_SETTINGS;
    if (row) {
      try {
        const payload = JSON.parse(row.encryptedValue) as EncryptedPayload;
        const plain = decryptAes256Gcm(payload, env.APP_ENCRYPTION_MASTER_KEY);
        const parsed = JSON.parse(plain) as Partial<FinanceSettingsConfig>;
        base = {
          ratesToVes: {
            USD: Number(parsed.ratesToVes?.USD ?? DEFAULT_FINANCE_SETTINGS.ratesToVes.USD),
            COP: Number(parsed.ratesToVes?.COP ?? DEFAULT_FINANCE_SETTINGS.ratesToVes.COP),
            BRL: Number(parsed.ratesToVes?.BRL ?? DEFAULT_FINANCE_SETTINGS.ratesToVes.BRL),
          },
          bcvSource: parsed.bcvSource ?? 'BCV Oficial',
          bcvUpdatedAt: parsed.bcvUpdatedAt ?? row.updatedAt.toISOString(),
          autoSyncBcv: parsed.autoSyncBcv ?? true,
          receivingAccounts:
            Array.isArray(parsed.receivingAccounts) && parsed.receivingAccounts.length > 0
              ? parsed.receivingAccounts
              : DEFAULT_FINANCE_SETTINGS.receivingAccounts,
          updatedAt: parsed.updatedAt ?? row.updatedAt.toISOString(),
        };
      } catch {
        base = DEFAULT_FINANCE_SETTINGS;
      }
    }

    if (useLiveBcv && base.autoSyncBcv !== false) {
      const live = await this.fetchLiveBcvRates();
      return {
        ...base,
        ratesToVes: live.rates,
        bcvSource: live.source,
        bcvUpdatedAt: live.updatedAt,
      };
    }

    return base;
  }

  async saveFinanceSettings(
    actorUserId: string,
    input: {
      ratesToVes: { USD: number; COP: number; BRL: number };
      receivingAccounts: ReceivingAccountConfig[];
      bcvSource?: string;
      bcvUpdatedAt?: string;
      autoSyncBcv?: boolean;
    },
  ): Promise<FinanceSettingsConfig> {
    const env = getApiEnv();
    const nextConfig: FinanceSettingsConfig = {
      ratesToVes: input.ratesToVes,
      receivingAccounts: input.receivingAccounts,
      bcvSource: input.bcvSource ?? 'Manual / BCV',
      bcvUpdatedAt: input.bcvUpdatedAt ?? new Date().toISOString(),
      autoSyncBcv: input.autoSyncBcv ?? false,
      updatedAt: new Date().toISOString(),
    };
    const encrypted = encryptAes256Gcm(JSON.stringify(nextConfig), env.APP_ENCRYPTION_MASTER_KEY);

    await prisma.integrationSecret.upsert({
      where: { provider_keyName: { provider: 'BETF4', keyName: FINANCE_SECRET_KEY } },
      update: {
        encryptedValue: JSON.stringify(encrypted),
        iv: encrypted.iv,
        authTag: encrypted.authTag,
      },
      create: {
        provider: 'BETF4',
        keyName: FINANCE_SECRET_KEY,
        encryptedValue: JSON.stringify(encrypted),
        iv: encrypted.iv,
        authTag: encrypted.authTag,
      },
    });

    await this.auditService.record({
      actorUserId,
      action: 'settings.finance.updated',
      resourceType: 'integration_secret',
      resourceId: FINANCE_SECRET_KEY,
      afterJson: { ratesToVes: input.ratesToVes, accountsCount: input.receivingAccounts.length },
    });

    return nextConfig;
  }

  async listRoles() {
    return prisma.role.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true },
    });
  }

  async listUsers() {
    const users = await prisma.user.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        mfaEnabled: true,
        lastLoginAt: true,
        createdAt: true,
        roles: {
          include: {
            role: { select: { code: true, name: true } },
          },
        },
      },
    });
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      status: u.isActive ? 'ACTIVE' : 'INACTIVE',
      mfaEnabled: u.mfaEnabled,
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      createdAt: u.createdAt.toISOString(),
      roles: u.roles.map((ur) => ur.role),
    }));
  }

  async createUser(
    actorUserId: string,
    input: { email: string; fullName: string; password: string; roleCode: string },
  ) {
    const cleanEmail = input.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      throw new ConflictException('Ya existe un usuario con ese correo electrónico');
    }
    const role = await prisma.role.findUnique({ where: { code: input.roleCode } });
    if (!role) {
      throw new NotFoundException(`Rol no encontrado: ${input.roleCode}`);
    }

    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        fullName: input.fullName.trim(),
        passwordHash,
        isActive: true,
        roles: {
          create: { roleId: role.id },
        },
      },
      select: { id: true, email: true, fullName: true, isActive: true, createdAt: true },
    });

    await this.auditService.record({
      actorUserId,
      action: 'users.created',
      resourceType: 'user',
      resourceId: user.id,
      afterJson: { email: user.email, roleCode: role.code },
    });

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.isActive ? 'ACTIVE' : 'INACTIVE',
      createdAt: user.createdAt.toISOString(),
      role: { code: role.code, name: role.name },
    };
  }

  async listAuditLogs(limit = 60) {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 10), 200),
      include: {
        actor: { select: { fullName: true, email: true } },
      },
    });
    return logs.map((l) => ({
      id: String(l.id),
      action: l.action,
      entityType: l.resourceType,
      entityId: l.resourceId,
      actorName: l.actor?.fullName ?? 'Sistema',
      actorEmail: l.actor?.email ?? 'system@loterias.local',
      metadata: l.afterJson,
      createdAt: l.createdAt.toISOString(),
    }));
  }
}
