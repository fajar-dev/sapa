import { pgTable, uuid, text, timestamp, boolean, integer } from 'drizzle-orm/pg-core';
import { citext } from 'drizzle-orm/pg-core/columns/citext';

// Custom type for CITEXT (case-insensitive text)
const customCitext = citext;

export type KbDocStatus = 'draft' | 'queued' | 'processing' | 'indexed' | 'failed' | 'archived';
export type KbSourceType = 'manual' | 'file' | 'url' | 'sitemap' | 'faq';

export const kbDocuments = pgTable('kb_documents', {
  id: uuid('id').primaryKey(),
  collectionId: uuid('collection_id'),
  title: text('title').notNull(),
  sourceType: customCitext('source_type')
    .$name('source_type')
    .$type<KbSourceType>()
    .notNull()
    .$default(() => 'manual' as const),
  sourceUrl: text('source_url'),
  storageKey: text('storage_key'),
  mimeType: text('mime_type'),
  contentMd: text('content_md'),
  contentHash: text('content_hash'),
  language: text('language').notNull().default('id'),
  status: customCitext('status')
    .$type<KbDocStatus>()
    .notNull()
    .$default(() => 'draft' as const),
  errorMessage: text('error_message'),
  chunkCount: integer('chunk_count').notNull().default(0),
  tokenCount: integer('token_count').notNull().default(0),
  tags: text('tags')
    .$name('tags')
    .$type<string[]>()
    .notNull()
    .$default(() => [] as string[]),
  metadata: text('metadata')
    .$name('metadata')
    .$type<Record<string, unknown>>()
    .notNull()
    .$default(() => ({}) as Record<string, unknown>),
  version: integer('version').notNull().default(1),
  indexedAt: timestamp('indexed_at', { withTimezone: true }),
  sourceUpdatedAt: timestamp('source_updated_at', { withTimezone: true }),
  createdBy: uuid('created_by'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});