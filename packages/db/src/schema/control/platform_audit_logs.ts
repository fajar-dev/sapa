import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';
import { jsonb } from 'drizzle-orm/pg-core/columns/jsonb';

export const platformAuditLogs = pgTable('platform_audit_logs', {
  id: uuid('id').primaryKey(),
  workspaceId: uuid('workspace_id'),
  actorType: text('actor_type').notNull(),
  actorId: uuid('actor_id'),
  action: text('action').notNull(), // workspace.provisioned, member.role_changed, tenant.migrated, tenant.destroyed
  targetType: text('target_type'),
  targetId: uuid('target_id'),
  before: jsonb('before'),
  after: jsonb('after'),
  ip: text('ip'), // inet type not well supported by Drizzle
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Indexes for platform_audit_logs
export const platformAuditLogsWorkspaceCreatedAtIdx = platformAuditLogs.index(
  'platform_audit_logs_workspace_created_at_idx',
  (t) => [t.workspaceId, t.createdAt]
  .desc()
);