import { z } from 'zod';

const ApiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z
    .string()
    .regex(/^\d+[smhd]$/)
    .default('15m') as z.ZodType<`${number}${'s' | 'm' | 'h' | 'd'}`>,
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
  APP_ENCRYPTION_MASTER_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/),
  PII_HASH_SECRET: z.string().min(16),
  MFA_ISSUER: z.string().default('CRM Loterias'),
  // Chatwoot
  CHATWOOT_BASE_URL: z.string().url().optional(),
  CHATWOOT_ACCOUNT_ID: z.coerce.number().int().positive().optional(),
  CHATWOOT_API_ACCESS_TOKEN: z.string().optional(),
  CHATWOOT_WEBHOOK_HMAC_SECRET: z.string().optional(),
  // Betf4
  BETF4_ADAPTER_MODE: z.enum(['MOCK', 'HYBRID', 'API']).default('HYBRID'),
  BETF4_BASE_URL: z.string().url().optional(),
  BETF4_API_KEY: z.string().optional(),
  BETF4_PANEL_URL: z.string().url().default('https://panel.betf4.example'),
});

export type ApiEnv = z.infer<typeof ApiEnvSchema>;

let cachedEnv: ApiEnv | null = null;

export function getApiEnv(): ApiEnv {
  if (!cachedEnv) {
    const parsed = ApiEnvSchema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Variables de entorno inválidas en @crm/api: ${issues}`);
    }
    cachedEnv = parsed.data;
  }
  return cachedEnv;
}
