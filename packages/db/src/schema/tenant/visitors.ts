import { pgTable, uuid, text, timestamp, boolean, integer } from 'drizzle-orm/pg-core';
import { citext } from 'drizzle-orm/pg-core/columns/citext';

// Custom type for CITEXT (case-insensitive text)
const customCitext = citext;

export const visitors = pgTable('visitors', {
  id: uuid('id').primaryKey(),
  externalId: text('external_id'),
  name: text('name'),
  email: customCitext('email'),
  phone: text('phone'),
  firstSeenAt: timestamp('first_seen_at', { withTimezone: true })
    .notNull()
    .$defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  conversationCount: integer('conversation_count').notNull().default(0),
  attributes: text('attributes')
    .$name('attributes')
    .$type<Record<string, unknown>>()
    .$default(() => ({}) as Record<string, unknown>),
  isBlocked: boolean('is_blocked')
    .$name('is_blocked')
    .notNull()
    .$default(false),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .$defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Indexes for visitors
export const visitorsEmailIdx = visitors.index('visitors_email_idx', (t) => [t.email]);
export const visitorsLastSeenAtIdx = visitors.index(
  'visitors_last_seen_at_idx',
  (t) => [t.lastSeenAt]
);