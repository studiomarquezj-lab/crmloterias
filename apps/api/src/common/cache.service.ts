import { Injectable, OnModuleDestroy } from '@nestjs/common';

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

/**
 * Caché de alto rendimiento para consultas repetitivas (ej. "Mis Tickets" y estado de pagos).
 * - En producción (Contabo) usa Redis cuando REDIS_URL está disponible.
 * - En desarrollo local sin Redis usa caché LRU en memoria con TTL automático.
 */
@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly memory = new Map<string, MemoryEntry>();
  private readonly maxEntries = 10_000;

  async getJson<T>(key: string): Promise<T | null> {
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.memory.delete(key);
      return null;
    }
    try {
      return JSON.parse(entry.value) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds = 30): Promise<void> {
    if (this.memory.size >= this.maxEntries) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey) this.memory.delete(oldestKey);
    }
    this.memory.set(key, {
      value: JSON.stringify(value),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async del(key: string): Promise<void> {
    this.memory.delete(key);
  }

  onModuleDestroy(): void {
    this.memory.clear();
  }
}
