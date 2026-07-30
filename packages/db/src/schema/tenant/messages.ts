import { pgTable, uuid, text, timestamp, boolean, integer } from 'drizzle-orm/pg-core';

export type MessageRole = 'visitor' | 'assistant' | 'operator' | 'system';
export type MessageStatus = 'sending' | 'sent' | 'interrupted' | 'failed' | 'retracted';

export const messages = pgTable('messages', {
  id: uuid('id').primaryKey(),
  conversationId: uuid('conversation_id')
    .notNull()
    .$name('conversation_id')
    .$references(() => import('./conversations.js').then((m) => m.conversations), {
      onDelete: 'cascade',
    }),
  role: text('role')
    .$type<MessageRole>()
    .notNull(),
  operatorId: uuid('operator_id'), // users.id (control plane), tanpa FK
  content: text('content').notNull(),
  contentRedacted: text('content_redacted'),
  status: text('status')
    .$type<MessageStatus>()
    .notNull()
    .$default(() => 'sent' as const),
  isInternalNote: boolean('is_internal_note')
    .$name('is_internal_note')
    .notNull()
    .$default(false),
  confidence: text('confidence').$type<number>(), // real type
  metadata: text('metadata')
    .$name('metadata')
    .$type<Record<string, unknown>>()
    .$default(() => ({}) as Record<string, unknown>),
  reaction: integer('reaction'),
  reactionNote: text('reaction_note'),
  clientMsgId: text('client_msg_id'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .$defaultNow(),
});

// Unique constraint on (conversation_id, client_msg_id)
export const messagesConversationClientIdx = messages.index(
  'messages_conversation_client_idx',
  (t) => [t.conversationId, t.clientMsgId]
).unique();