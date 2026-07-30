import { pgTable, uuid, text, boolean, timestamp } from 'drizzle-orm/pg-core';
import { workspaces } from './workspaces.js';

/**
 * Direktori routing widget. DIDENORMALISASI dari tabel chatbots di tenant.
 * Diperlukan karena bootstrap widget hanya membawa publicKey — kita belum tahu tenantnya.
 */
export const chatbotDirectory = pgTable('chatbot_directory', {
  publicKey: text('public_key').notNull().primaryKey(), // sk_pub_…
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  chatbotId: uuid('chatbot_id').notNull(),
  isActive: boolean('is_active')
    .$name('is_active')
    .notNull()
    .default(true),
  domains: text('domains')
    .$name('domains')
    .$type<string[]>()
    .notNull()
    .$default(() => [] as string[]), // cerminan chatbot_domains
  syncedAt: timestamp('synced_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Index for workspace_id lookups
export const chatbotDirectoryWorkspaceIdx = chatbotDirectory.index(
  'chatbot_directory_workspace_idx',
  (t) => [t.workspaceId]
);