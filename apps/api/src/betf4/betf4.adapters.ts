import type { Betf4PlayerSummary, IBetf4PlayerGateway } from '@crm/contracts';

/**
 * Modo 1: Mock para desarrollo y pruebas QA sin depender de Betf4.
 */
export class MockBetf4Adapter implements IBetf4PlayerGateway {
  readonly mode = 'MOCK' as const;

  async findPlayerByPhoneOrDoc(query: {
    phoneE164?: string;
    documentNumber?: string;
  }): Promise<Betf4PlayerSummary | null> {
    const seed = query.phoneE164 ?? query.documentNumber ?? '0000';
    return {
      externalId: `B4-MOCK-${seed.slice(-4)}`,
      fullName: 'Jugador Demo Betf4',
      status: 'ACTIVE',
      currency: 'VES',
      availableBalance: 1450.5,
      totalVolume30d: 12800.0,
      lastActivityAt: new Date().toISOString(),
      syncedAt: new Date().toISOString(),
      source: 'MOCK',
    };
  }

  async getPlayerSummary(externalId: string): Promise<Betf4PlayerSummary | null> {
    return {
      externalId,
      fullName: 'Jugador Demo Betf4',
      status: 'ACTIVE',
      currency: 'VES',
      availableBalance: 1450.5,
      totalVolume30d: 12800.0,
      lastActivityAt: new Date().toISOString(),
      syncedAt: new Date().toISOString(),
      source: 'MOCK',
    };
  }
}

/**
 * Modo 2: Híbrido / Manual (mientras Betf4 entrega las API Keys).
 * No realiza llamadas externas; el CRM muestra el snapshot local y acciones auditadas.
 */
export class HybridManualBetf4Adapter implements IBetf4PlayerGateway {
  readonly mode = 'HYBRID' as const;

  async findPlayerByPhoneOrDoc(): Promise<Betf4PlayerSummary | null> {
    return null;
  }

  async getPlayerSummary(): Promise<Betf4PlayerSummary | null> {
    return null;
  }
}

/**
 * Modo 3: Producción REST API con API Key de Betf4 (se activa al recibir credenciales).
 */
export class RestApiBetf4Adapter implements IBetf4PlayerGateway {
  readonly mode = 'API' as const;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
  ) {}

  private async requestJson<T>(path: string): Promise<T | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (res.status === 404) return null;
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      // Circuit-breaker pasivo: nunca tumba el CRM si Betf4 está lento o en mantenimiento
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async findPlayerByPhoneOrDoc(query: {
    phoneE164?: string;
    documentNumber?: string;
  }): Promise<Betf4PlayerSummary | null> {
    const params = new URLSearchParams();
    if (query.phoneE164) params.set('phone', query.phoneE164);
    if (query.documentNumber) params.set('document', query.documentNumber);
    const data = await this.requestJson<Betf4PlayerSummary>(`/players/search?${params.toString()}`);
    if (!data) return null;
    return { ...data, source: 'API', syncedAt: new Date().toISOString() };
  }

  async getPlayerSummary(externalId: string): Promise<Betf4PlayerSummary | null> {
    const data = await this.requestJson<Betf4PlayerSummary>(
      `/players/${encodeURIComponent(externalId)}/summary`,
    );
    if (!data) return null;
    return { ...data, source: 'API', syncedAt: new Date().toISOString() };
  }
}
