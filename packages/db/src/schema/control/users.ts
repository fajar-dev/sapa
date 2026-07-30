import { pgTable, uuid, text, timestamp, boolean, bytea } from 'drizzle-orm/pg-core';
import { citext } from 'drizzle-orm/pg-core/columns/citext';

// Custom type for CITEXT (case-insensitive text)
const customCitext = citext;

export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  email: customCitext('email').notNull().unique(),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  passwordHash: text('password_hash'),
  totpSecretEnc: bytea('totp_secret_enc'),
  totpEnabled: boolean('totp_enabled')
    .notNull()
    .default(false),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
);