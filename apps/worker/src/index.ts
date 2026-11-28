import { Worker } from 'bullmq';
import { QUEUE_NAMES } from './queues.js';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379/0';

function parseRedisConnection(urlStr: string): { host: string; port: number; password?: string; db?: number } {
  const parsed = new URL(urlStr);
  const dbPath = parsed.pathname.replace('/', '');
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    password: parsed.password || undefined,
    db: dbPath ? Number(dbPath) : 0,
  };
}

const connection = parseRedisConnection(redisUrl);

// Workers base de Fase 0 (los procesadores de negocio se conectan en Fase 1 y Fase 2)
const chatwootWorker = new Worker(
  QUEUE_NAMES.CHATWOOT_WEBHOOKS,
  async (job) => {
    console.log(`[worker:${QUEUE_NAMES.CHATWOOT_WEBHOOKS}] Evento recibido jobId=${job.id}`);
  },
  { connection, concurrency: 10 },
);

const workflowWorker = new Worker(
  QUEUE_NAMES.WORKFLOWS,
  async (job) => {
    console.log(`[worker:${QUEUE_NAMES.WORKFLOWS}] Ejecutando paso jobId=${job.id}`);
  },
  { connection, concurrency: 5 },
);

async function shutdown(): Promise<void> {
  await Promise.all([chatwootWorker.close(), workflowWorker.close()]);
  process.exit(0);
}

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());

console.log('Worker BullMQ (@crm/worker) iniciado correctamente.');
