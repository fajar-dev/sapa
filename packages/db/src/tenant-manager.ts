import { Pool } from 'pg';
import Redis from 'ioredis';

export interface TenantConnection {
  db: unknown; // DrizzleClient type
  workspaceId: string;
  schemaVersion: string;
  lastUsedAt: number;
}

interface TenantDatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export class TenantConnectionManager {
  private poolCache: Map<string, Pool> = new Map();
  private redis: Redis | null = null;
  private cacheSize: number;
  private idleTimeoutMs: number;
  private dsnCacheTtlMs: number;

  constructor(options?: {
    cacheSize?: number;
    idleTimeoutMs?: number;
    dsnCacheTtlMs?: number;
  }) {
    this.cacheSize = options?.cacheSize ?? 50;
    this.idleTimeoutMs = options?.idleTimeoutMs ?? 300000; // 5 menit
    this.dsnCacheTtlMs = options?.dsnCacheTtlMs ?? 60000; // 60 detik

    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
      this.redis = new Redis(redisUrl);
    }
  }

  async getTenantDb(workspaceId: string): Promise<{ db: unknown; workspaceId: string }> {
    // TODO: Implement tenant resolution from control plane with caching
    throw new Error('Not implemented - T-004 in progress');
  }

  async closeAllPools(): Promise<void> {
    for (const pool of this.poolCache.values()) {
      await pool.end();
    }
    this.poolCache.clear();

    if (this.redis) {
      this.redis.disconnect();
    }
  }
}

// Helper function to build DSN from tenant config
export function buildTenantDsn(config: TenantDatabaseConfig): string {
  return `postgresql://${config.user}:${config.password}@${config.host}:${config.port}/${config.database}`;
}