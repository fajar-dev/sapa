import { pgTable, uuid, text, timestamp, boolean, integer, smallint } from 'drizzle-orm/pg-core';
import { numeric } from 'drizzle-orm/pg-core/columns/numeric';

export type ConversationMode = 'bot' | 'queued' | 'human' | 'closed';
export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'spam';

export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey(),
  chatbotId: uuid('chatbot_id')
    .notNull()
    .references(() => import('./chatbots.js').then((m) => m.chatbots), {
      onDelete: 'cascade',
    }),
  configVersionId: uuid('config_version_id'),
  visitorId: uuid('visitor_id').notNull(),
  channel: text('channel')
    .$type<'web' | 'api' | 'whatsapp' | 'telegram'>()
    .notNull()
    .$default(() => 'web' as const),
  mode: text('mode')
    .$type<ConversationMode>()
    .notNull()
    .$default(() => 'bot' as const),
  status: text('status')
    .$type<ConversationStatus>()
    .notNull()
    .$default(() => 'open' as const),
  subject: text('subject'),
  assignedTo: uuid('assigned_to'), // users.id (control plane), tanpa FK
  assignedAt: timestamp('assigned_at', { withTimezone: true }),
  queuedAt: timestamp('queued_at', { withTimezone: true }),
  firstResponseAt: timestamp('first_response_at', { withTimezone: true }),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  closedBy: uuid('closed_by'),
  handoffSummary: text('handoff_summary'),
  handoffReason: text('handoff_reason'),
  messageCount: integer('message_count').notNull().default(0),
  botMessageCount: integer('bot_message_count').notNull().default(0),
  totalInputTokens: integer('total_input_tokens').notNull().default(0),
  totalOutputTokens: integer('total_output_tokens').notNull().default(0),
  totalCostUsd: numeric('total_cost_usd', { precision: 14, scale: 6 })
    .notNull()
    .$default(() => 0 as unknown as number),
  csatScore: smallint('csat_score'),
  csatComment: text('csat_comment'),
  tags: text('tags')
    .$type<string[]>()
    .$default(() => [] as string[]),
  context: text('context')
    .$name('context')
    .$type<Record<string, unknown>>()
    .$default(() => ({}) as Record<string, unknown>),
  lastActivityAt: timestamp('last_activity_at', { withTimezone: true })
    .notNull()
    .$defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});