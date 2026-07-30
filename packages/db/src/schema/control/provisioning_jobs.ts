import { pgTable, uuid, text, timestamp, boolean, integer, smallint, jsonb } from 'drizzle-orm/pg-core';
import { workspaces } from './workspaces.js';

export type ProvisionJobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'rolled_back';

export const provisioningJobs = pgTable('provisioning_jobs', {
  id: uuid('id').primaryKey(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(), // provision | migrate | backup | suspend | restore | destroy
  status: text('status')
    .$type<ProvisionJobStatus>()
    .notNull()
    .default('queued'),
  step: text('step'), // langkah terakhir yang dikerjakan, untuk diagnosa
  stepsDone: text('steps_done')
    .$name('steps_done')
    .notNull()
    .$default(() => [] as string[]),
  errorMessage: text('error_message'),
  attempts: smallint('attempts').notNull().default(0),
  startedAt: timestamp('started_at', { withTimezone: true }),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Indexes for provisioning_jobs
export const provisioningJobsWorkspaceCreatedAtIdx = provisioningJobs.index(
  'provisioning_jobs_workspace_created_at_idx',
  (t) => [t.workspaceId, t.createdAt]
);

export const provisioningJobsStatusCreatedAtIdx = provisioningJobs.index(
  'provisioning_jobs_status_created_at_idx',
  (t) => [t.status, t.createdAt],
  { where: t.status.in(['queued', 'running']) }
);