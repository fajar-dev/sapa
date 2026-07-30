import { pgTable, uuid, text, timestamp, boolean, jsonb } from 'drizzle-orm/pg-core';
import { workspaces } from './workspaces.js';

export const roles = pgTable('roles', {
  id: uuid('id').primaryKey(),
  workspaceId: uuid('workspace_id')
    .$name('workspace_id')
    .references(() => workspaces.id, { onDelete: 'cascade' }), // NULL = role sistem global
  key: text('key').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  isSystem: boolean('is_system')
    .$name('is_system')
    .notNull()
    .default(false),
  permissions: jsonb('permissions')
    .$name('permissions')
    .notNull()
    .$default(() => [] as string[]),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Unique constraint on (workspace_id, key)
export const rolesWorkspaceKeyIdx = roles.index(
  'roles_workspace_key_idx',
  (t) => [t.workspaceId, t.key]
).unique();