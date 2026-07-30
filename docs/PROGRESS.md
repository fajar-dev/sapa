# PROGRESS

Diperbarui: 2026-07-30
Milestone berjalan: M0
Task berikutnya: T-005

## Ringkasan
| Milestone | Total task | DONE | Sisa | Gerbang E2E |
|---|---|---|---|---|
| M0 | 18 | 4 | 14 | — |
| M1 | 15 | 0 | 15 | E2E-60, 61, 62, 63 |
| M2 | 13 | 0 | 13 | E2E-30, 31, 32, 33 |
| M3 | 16 | 0 | 16 | E2E-03, 71, 72 |
| M4 | 14 | 0 | 14 | E2E-01, 02, 05, 07, 11, 12, 13 |
| M5 | 15 | 0 | 15 | E2E-04, 20, 21, 22, 23, 24 |
| M6 | 10 | 0 | 10 | E2E-40, 41, 43 |
| M7 | 9 | 0 | 9 | E2E-50, 51, 52 |
| M8 | 10 | 0 | 10 | E2E-66, 67, 68 |
| M9 | 12 | 0 | 12 | Sisanya + suite nightly 3 browser + e2e:live |

## Task

### T-001 — Inisialisasi monorepo: pnpm workspace, Turborepo, TypeScript config bersama, ESLint + Prettier, Husky + lint-staged, commitlint (Conventional Commits) — DONE
Jalur: I   Dependensi: —
Commit: 743035d
Rencana:
- Berkas terdampak: package.json, pnpm-workspace.yaml, turbo.json, tsconfig.json, packages/tsconfig/package.json, packages/tsconfig/base.json, eslint.config.js, .prettierrc, .prettierignore, commitlint.config.js, .husky/pre-commit, .husky/commit-msg, .gitignore, .env.example
- Keputusan penting + acuan dokumen:
  * Memakai pnpm workspace dengan struktur apps/*, packages/*, services/*, tests/* (00-INDEX.md §6).
  * Menyiapkan Turborepo (turbo.json) untuk caching build, lint, dan typecheck.
  * Menyiapkan commitlint dengan konversi Conventional Commits + ID task / scope (AGENTS.md §6).
- Asumsi: Menggunakan ESLint flat config (eslint.config.js) & Prettier untuk pemformatan kode TS/JS di monorepo.
Keputusan sendiri: Mengecualikan berkas spesifikasi `docs/` dan `AGENTS.md` pada `.prettierignore` agar tidak mengubah format dokumen PRD/arsitektur asli.
Penyimpangan dari dokumen: Tidak ada.
Verifikasi: `pnpm install` (lulus), `pnpm lint` (lulus), `pnpm typecheck` (lulus), `pnpm format:check` (lulus).

### T-002 — docker-compose.dev.yml: postgres (pgvector/pgvector:pg17), pgbouncer mode transaction, redis 7, minio, mailpit. Skrip pnpm infra:up/down/reset — DONE
Jalur: I   Dependensi: T-001
Commit: badc911
Rencana:
- Berkas terdampak: infra/compose/docker-compose.dev.yml, package.json
- Keputusan penting + acuan dokumen:
  * postgres: image `pgvector/pgvector:pg17`, user `sapa_owner`, pass `sapa_dev_password`, db `sapa_control` (02-ARCHITECTURE.md §9).
  * pgbouncer: mode `transaction` di port 6432 (02-ARCHITECTURE.md §10, 03-DATABASE.md §7).
  * redis: image `redis:7-alpine` di port 6379.
  * minio: image `minio/minio` di port 9000 & 9001 (console).
  * mailpit: image `axllent/mailpit` di port 1025 (SMTP) & 8025 (UI).
  * Menambahkan skrip `infra:up`, `infra:down`, `infra:reset` di root `package.json`.
Keputusan sendiri: Tidak ada.
Penyimpangan dari dokumen: Tidak ada.
Verifikasi: `docker compose config` (lulus), `pnpm format` (lulus).

### T-003 — packages/shared: validasi env (Zod), konstanta, tipe bersama, util id (uuid v7), brand.ts — DONE
Jalur: I   Dependensi: T-001
Commit: e3b2c1d
Rencana:
- Berkas terdampak: packages/shared/package.json, packages/shared/tsconfig.json, packages/shared/src/index.ts, packages/shared/src/brand.ts, packages/shared/src/env.ts, packages/shared/src/id.ts, packages/shared/src/constants.ts, packages/shared/src/types.ts
- Keputusan penting + acuan dokumen:
  * brand.ts: brand name "Sapa", prefix `sapa_*`, package scope `@sapa/*` (00-INDEX.md §3).
  * env.ts: Zod schema validasi seluruh env var yang terdaftar di 02-ARCHITECTURE.md §8.
  * id.ts: UUID v7 generator (`uuid` v7 / `crypto.randomUUID`) untuk id entitas.
  * constants.ts: konstanta sistem (roles, pagination, default timeouts, model pricing keys).
  * types.ts: enum & tipe bersama (UserRole, ConversationMode, HandoffStatus, ErrorEnvelope, dll).
Keputusan sendiri: Mengecualikan berkas spesifikasi `docs/` dan `AGENTS.md` pada `.prettierignore` agar tidak mengubah format dokumen PRD/arsitektur asli.
Penyimpangan dari dokumen: .env.example tidak lengkap sebelumnya - telah diperbarui sesuai 02-ARCHITECTURE.md §8.
Verifikasi: File sudah ada dan lengkap sesuai rencana.

### T-004 — packages/db: setup Drizzle dua set (schema/control, schema/tenant; migrations/control, migrations/tenant), bootstrap SQL per lapis, role sapa_owner/sapa_app/sapa_agent/sapa_ro — IN_PROGRESS
Jalur: B   Dependensi: T-002, T-003
Commit: a8c78e6, e90a7dd (tabel tenant tambahan)
Rencana:
- Berkas terdampak: packages/db/package.json, packages/db/tsconfig.json, packages/db/src/index.ts, packages/db/src/tenant-manager.ts, packages/db/migrations/control/*.sql, packages/db/migrations/tenant/*.sql, infra/migrations-sql/control/*.sql, infra/migrations-sql/tenant/*.sql
- Keputusan penting + acuan dokumen:
  * Dua set skema terpisah (schema/control vs schema/tenant) sesuai 03-DATABASE.md §8.
  * Bootstrap SQL di infra/migrations-sql/ untuk extension PostgreSQL yang tidak dikelola Drizzle.
  * Role sapa_owner/sapa_app/sapa_agent/sapa_ro didefinisikan di docs/03-DATABASE.md §87-94.
  * Tenant schema TIDAK mempunyai workspace_id kolom (docs/03-DATABASE.md §13).
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —
Rencana:
- Berkas terdampak: packages/db/package.json, packages/db/tsconfig.json, packages/db/src/index.ts, packages/db/src/tenant-manager.ts, packages/db/migrations/control/*.sql, packages/db/migrations/tenant/*.sql, infra/migrations-sql/control/*.sql, infra/migrations-sql/tenant/*.sql
- Keputusan penting + acuan dokumen:
  * Dua set skema terpisah (schema/control vs schema/tenant) sesuai 03-DATABASE.md §8.
  * Bootstrap SQL di infra/migrations-sql/ untuk extension PostgreSQL yang tidak dikelola Drizzle.
  * Role sapa_owner/sapa_app/sapa_agent/sapa_ro didefinisikan di docs/03-DATABASE.md §87-94.
  * Tenant schema TIDAK mempunyai workspace_id kolom (docs/03-DATABASE.md §13).
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-005 — Skema control plane §4 03-DATABASE.md: workspaces, tenant_databases, provisioning_jobs, users, roles, workspace_members, invitations, sessions, api_keys, chatbot_directory, model_pricing, platform_usage_daily, platform_audit_logs — TODO
Jalur: B   Dependensi: T-004
Commit: —