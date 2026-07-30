import { z } from 'zod';

export const envSchema = z.object({
  // Umum
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  WIDGET_CDN_URL: z.string().url().default('http://localhost:3000/embed'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),

  // Database Control Plane
  CONTROL_DATABASE_URL: z
    .string()
    .default('postgresql://sapa_owner:sapa_dev_password@localhost:5432/sapa_control'),
  CONTROL_DATABASE_URL_AGENT: z.string().optional(),
  CONTROL_POOL_MAX: z.coerce.number().positive().default(10),

  // Database Tenant Defaults
  TENANT_DB_USER: z.string().default('sapa_app'),
  TENANT_DB_PASSWORD: z.string().default(''),
  TENANT_DB_USER_AGENT: z.string().default('sapa_agent'),
  TENANT_DB_PASSWORD_AGENT: z.string().default(''),
  TENANT_DB_DEFAULT_HOST: z.string().default('localhost'),
  TENANT_DB_DEFAULT_PORT: z.coerce.number().default(6432),
  TENANT_POOL_MAX: z.coerce.number().default(4),
  TENANT_POOL_CACHE_SIZE: z.coerce.number().default(50),
  TENANT_POOL_IDLE_MS: z.coerce.number().default(300000),
  TENANT_DSN_CACHE_TTL_MS: z.coerce.number().default(60000),

  // Provisioning
  MAINTENANCE_DATABASE_URL: z.string().optional(),
  PROVISION_CLUSTER_LABEL: z.string().default('primary'),
  PROVISION_MAX_CONCURRENCY: z.coerce.number().default(3),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379/0'),

  // Object Storage (S3 / MinIO)
  S3_ENDPOINT: z.string().default('http://localhost:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('sapa'),
  S3_ACCESS_KEY_ID: z.string().default('minioadmin'),
  S3_SECRET_ACCESS_KEY: z.string().default('minioadmin'),
  S3_FORCE_PATH_STYLE: z.coerce.boolean().default(true),

  // Sesi & Keamanan
  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET minimal 32 karakter')
    .default('development-session-secret-at-least-32-chars!'),
  VISITOR_JWT_SECRET: z
    .string()
    .min(32, 'VISITOR_JWT_SECRET minimal 32 karakter')
    .default('development-visitor-jwt-secret-at-least-32!'),
  INTERNAL_HMAC_SECRET: z.string().min(16).default('development-internal-hmac-secret-16chars'),
  ENCRYPTION_KEY: z.string().default('development-encryption-key-32ch!'),
  TRUSTED_PROXY_IPS: z.string().optional(),

  // Service AI Agent
  AGENT_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  AGENT_SERVICE_TIMEOUT_MS: z.coerce.number().default(60000),

  // Gemini API
  GOOGLE_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GOOGLE_GENAI_USE_VERTEXAI: z.coerce.boolean().default(false),
  GOOGLE_CLOUD_PROJECT: z.string().optional(),
  GOOGLE_CLOUD_LOCATION: z.string().default('asia-southeast1'),

  // Email
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().default('Sapa <no-reply@example.com>'),

  // Observability
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(processEnv: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(processEnv);
  if (!result.success) {
    console.error('❌ Gagal memvalidasi variabel lingkungan:', result.error.format());
    throw new Error('Konfigurasi environment variable tidak valid');
  }
  return result.data;
}
