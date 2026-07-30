import { pgTable, uuid, text, timestamp, integer, boolean } from 'drizzle-orm/pg-core';

export const kbChunks = pgTable('kb_chunks', {
  id: uuid('id').primaryKey(),
  documentId: uuid('document_id')
    .notNull()
    .$name('document_id')
    .$references(() => import('./kb_documents.js').then((m) => m.kbDocuments), {
      onDelete: 'cascade',
    }),
  collectionId: uuid('collection_id'), // REFERENCES kb_collections(id) ON DELETE SET NULL
  chunkIndex: integer('chunk_index').notNull(),
  content: text('content').notNull(),
  headingPath: text('heading_path'),
  tokenCount: integer('token_count').notNull(),
  embedding: text('embedding')
    .$name('embedding')
    .$type<`vector(${number})`>(), // Will be vector(1536) in PostgreSQL
  tsv: text('tsv')
    .$name('tsv')
    .$type<string | null>(), // tsvector generated column
  metadata: text('metadata')
    .$name('metadata')
    .$type<Record<string, unknown>>()
    .$default(() => ({}) as Record<string, unknown>),
  isActive: boolean('is_active')
    .$name('is_active')
    .notNull()
    .$default(true),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .$defaultNow(),
});

// Unique constraint on (document_id, chunk_index)
export const kbChunksDocumentIdx = kbChunks.index(
  'kb_chunks_document_idx',
  (t) => [t.documentId, t.chunkIndex]
).unique();