import { pgTable, uuid, text, timestamp, integer } from 'drizzle-orm/pg-core';
import { numeric } from 'drizzle-orm/pg-core/columns/numeric';

export type LlmPurpose =
  | 'chat_answer'
  | 'query_rewrite'
  | 'guardrail'
  | 'verification'
  | 'rerank'
  | 'handoff_summary'
  | 'operator_copilot'
  | 'kb_draft'
  | 'eval_judge'
  | 'playground'
  | 'embedding';

export const llmCalls = pgTable('llm_calls', {
  id: uuid('id').primaryKey(),
  chatbotId: uuid('chatbot_id'), // REFERENCES chatbots(id) ON DELETE SET NULL
  conversationId: uuid('conversation_id')
    .$name('conversation_id')
    .$references(() => import('./conversations.js').then((m) => m.conversations), {
      onDelete: 'cascade',
    }),
  messageId: uuid('message_id'), // REFERENCES messages(id) ON DELETE SET NULL
  traceId: text('trace_id').notNull(),
  step: text('step').notNull(),
  purpose: text('purpose')
    .$type<LlmPurpose>()
    .notNull(),
  model: text('model').notNull(),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  cachedTokens: integer('cached_tokens').notNull().default(0),
  thinkingTokens: integer('thinking_tokens').notNull().default(0),
  totalTokens: integer('total_tokens').notNull().default(0),
  costUsd: numeric('cost_usd', { precision: 14, scale: 6 })
    .notNull()
    .$default(() => 0 as unknown as number),
  priceSnapshot: text('price_snapshot')
    .$name('price_snapshot')
    .$type<Record<string, unknown>>()
    .notNull(), // jsonb in SQL
  latencyMs: integer('latency_ms'),
  status: text('status').notNull().default('ok'),
  errorCode: text('error_code'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .$defaultNow(),
});

// Indexes for llm_calls
export const llmCallsCreatedAtIdx = llmCalls.index(
  'llm_calls_created_at_idx',
  (t) => [t.createdAt]
);
export const llmCallsConversationIdx = llmCalls.index(
  'llm_calls_conversation_idx',
  (t) => [t.conversationId, t.createdAt]
);
export const llmCallsTraceIdIdx = llmCalls.index('llm_calls_trace_id_idx', (t) => [
  t.traceId,
]);
export const llmCallsModelCreatedAtIdx = llmCalls.index(
  'llm_calls_model_created_at_idx',
  (t) => [t.model, t.createdAt]
);