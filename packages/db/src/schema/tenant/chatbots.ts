import { pgTable, uuid, text, boolean, timestamp } from 'drizzle-orm/pg-core';

export type ChatbotStatus = 'active' | 'inactive';
export type AssignmentPolicy = 'manual' | 'round_robin' | 'least_busy';

export const chatbots = pgTable('chatbots', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  publicKey: text('public_key')
    .notNull()
    .unique(), // sk_pub_…
  isActive: boolean('is_active')
    .$name('is_active')
    .notNull()
    .default(true),
  liveConfigId: uuid('live_config_id'),
  assignmentPolicy: text('assignment_policy')
    .$type<AssignmentPolicy>()
    .notNull()
    .$default(() => 'round_robin' as const),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});