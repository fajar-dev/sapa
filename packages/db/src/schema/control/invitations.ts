import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';
import { citext } from 'drizzle-orm/pg-core/columns/citext';
import { workspaces } from './workspaces.js';

// Custom type for CITEXT (case-insensitive text)
const customCitext = citext;

export const invitations = pgTable('invitations', {
  id: uuid('id').primaryKey(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  email: customCitext('email').notNull(),
  roleId: uuid('role_id').notNull(),
  tokenHash: text('token_hash').notNull(),
  invitedBy: uuid('invited_by'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Unique constraint on (workspace_id, email)
export const invitationsWorkspaceEmailIdx = invitations.index(
  'invitations_workspace_email_idx',
  (t) => [t.workspaceId, t.email]
).unique();