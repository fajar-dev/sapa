import { pgTable, uuid, timestamp } from 'drizzle-orm/pg-core';
import { workspaces } from './workspaces.js';
import { users } from './users.js';
import { roles } from './roles.js';

export const memberStatus = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
} as const;

export type MemberStatus = (typeof memberStatus)[keyof typeof memberStatus];

export const workspaceMembers = pgTable('workspace_members', {
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  roleId: uuid('role_id')
    .notNull()
    .references(() => roles.id),
  status: pgTable.column('status', memberStatus)
    .$type<MemberStatus>()
    .notNull()
    .$default(() => 'active' as const),
  joinedAt: timestamp('joined_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Primary key dan index
export const workspaceMembersPk = workspaceMembers.primaryKey(
  (t) => [t.workspaceId, t.userId]
);

export const workspaceMembersUserIdIdx = workspaceMembers.index(
  'workspace_members_user_id_idx',
  (t) => [t.userId]
);