import { pgTable, uuid, text, timestamp, date, integer } from 'drizzle-orm/pg-core';
import { numeric } from 'drizzle-orm/pg-core/columns/numeric';

export const modelPricing = pgTable('model_pricing', {
  id: uuid('id').primaryKey(),
  model: text('model').notNull(),
  effectiveFrom: date('effective_from').notNull(),
  inputPerMtok: numeric('input_per_mtok', { precision: 10, scale: 4 }).notNull(),
  outputPerMtok: numeric('output_per_mtok', { precision: 10, scale: 4 }).notNull(),
  cachedInputPerMtok: numeric('cached_input_per_mtok', { precision: 10, scale: 4 }),
  longContextThreshold: integer('long_context_threshold'),
  longInputPerMtok: numeric('long_input_per_mtok', { precision: 10, scale: 4 }),
  longOutputPerMtok: numeric('long_output_per_mtok', { precision: 10, scale: 4 }),
  retiresOn: date('retires_on'), // typo di dokumen, harusnya "retires_on"
  notes: text('notes'),
});

// Unique constraint on (model, effective_from)
export const modelPricingModelEffectiveIdx = modelPricing.index(
  'model_pricing_model_effective_idx',
  (t) => [t.model, t.effectiveFrom]
).unique();