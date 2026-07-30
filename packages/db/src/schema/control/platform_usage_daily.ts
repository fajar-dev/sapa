import { pgTable, uuid, text, timestamp, date, integer, bigint } from 'drizzle-orm/pg-core';
import { numeric } from 'drizzle-orm/pg-core/columns/numeric';
import { workspaces } from './workspaces.js';

export const platformUsageDaily = pgTable('platform_usage_daily', {
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  date: date('date').notNull(),
  model: text('model').notNull(),
  callCount: integer('call_count').notNull().default(0),
  inputTokens: bigint('input_tokens').notNull().default(0),
  outputTokens: bigint('output_tokens').notNull().default(0),
  costUsd: numeric('cost_usd', { precision: 14, scale: 6 }).notNull().default(0),
  conversations: integer('conversations').notNull().default(0),
  syncedAt: timestamp('synced_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Primary key on (workspace_id, date, model)
export const platformUsageDailyPk = platformUsageDaily.primaryKey(
  (t) => [t.workspaceId, t.date, t.model]
);