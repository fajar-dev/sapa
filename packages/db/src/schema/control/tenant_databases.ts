import { pgTable, uuid, text, timestamp, boolean, integer, bigint } from 'drizzle-orm/pg-core';
import { workspaces } from './workspaces.js';

export const tenantDatabases = pgTable('tenant_databases', {
  workspaceId: uuid('workspace_id')
    .primaryKey()
    .references(() => workspaces.id, { onDelete: 'restrict' }),
  dbName: text('db_name').notNull().unique(), // sapa_ws_018f3c2a91d4
  host: text('host').notNull(),
  port: integer('port').notNull().default(5432),
  clusterLabel: text('cluster_label')
    .$name('cluster_label')
    .notNull()
    .default('primary'), // untuk sharding kelak
  schemaVersion: text('schema_version')
    .$name('schema_version')
    .notNull()
    .default('0000'), // migrasi tenant terakhir yang sukses
  isReady: boolean('is_ready')
    .$name('is_ready')
    .notNull()
    .default(false), // false = tolak lalu lintas
  sizeBytes: bigint('size_bytes'),
  chunkCount: integer('chunk_count').notNull().default(0),
  lastMigratedAt: timestamp('last_migrated_at', { withTimezone: true }),
  lastBackupAt: timestamp('last_backup_at', { withTimezone: true }),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Indexes for tenant_databases
export const tenantDatabasesClusterReadyIdx = tenantDatabases.index(
  'tenant_databases_cluster_ready_idx',
  (t) => [t.clusterLabel, t.isReady]
);

export const tenantDatabasesSchemaVersionIdx = tenantDatabases.index(
  'tenant_databases_schema_version_idx',
  (t) => [t.schemaVersion]
);