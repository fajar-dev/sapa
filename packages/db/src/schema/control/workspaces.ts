import { pgTable, uuid, text, timestamp, boolean, jsonb, customType, integer } from 'drizzle-orm/pg-core';

// Custom type for CITEXT (case-insensitive text)
const citext = customType({ dataType: () => 'citext' });

export type WorkspaceStatus = 'provisioning' | 'active' | 'suspended' | 'pending_deletion' | 'failed';

export const workspaces = pgTable('workspaces', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  slug: citext('slug').notNull().unique(),
  status: text('status')
    .$type<WorkspaceStatus>()
    .notNull()
    .default('provisioning'),
  timezone: text('timezone').notNull().default('Asia/Jakarta'),
  defaultLocale: text('default_locale').notNull().default('id'),
  usdIdrRate: integer('usd_idr_rate').notNull().default(16000),
  retentionDays: integer('retention_days').notNull().default(365),
  settings: jsonb('settings').notNull().default({} as Record<string, unknown>),
  suspendedAt: timestamp('suspended_at', { withTimezone: true }),
  deleteAfter: timestamp('delete_after', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});