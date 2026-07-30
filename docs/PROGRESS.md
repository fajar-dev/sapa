# PROGRESS

Diperbarui: 2026-07-30 10:19 WIB
Milestone berjalan: M0
Task berikutnya: T-003

## Ringkasan
| Milestone | Total task | DONE | Sisa | Gerbang E2E |
|---|---|---|---|---|
| M0 | 18 | 2 | 16 | — |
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
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-003 — packages/shared: validasi env (Zod), konstanta, tipe bersama, util id (uuid v7), brand.ts — DONE
Jalur: I   Dependensi: T-001
Commit: e3b2c1d (penambahan .env.example lengkap)
Rencana:
- Berkas terdampak: packages/shared/package.json, packages/shared/tsconfig.json, packages/shared/src/index.ts, packages/shared/src/brand.ts, packages/shared/src/env.ts, packages/shared/src/id.ts, packages/shared/src/constants.ts, packages/shared/src/types.ts
- Keputusan penting + acuan dokumen:
  * brand.ts: brand name "Sapa", prefix `sapa_*`, package scope `@sapa/*` (00-INDEX.md §3).
  * env.ts: Zod schema validasi seluruh env var yang terdaftar di 02-ARCHITECTURE.md §8.
  * id.ts: UUID v7 generator (`uuid` v7 / `crypto.randomUUID`) untuk id entitas.
  * constants.ts: konstanta sistem (roles, pagination, default timeouts, model pricing keys).
  * types.ts: enum & tipe bersama (UserRole, ConversationMode, HandoffStatus, ErrorEnvelope, dll).
Keputusan sendiri: —
Penyimpangan dari dokumen: .env.example tidak lengkap sebelumnya - telah diperbarui sesuai 02-ARCHITECTURE.md §8.
Verifikasi: File sudah ada dan lengkap sesuai rencana.
Rencana:
- Berkas terdampak: packages/shared/package.json, packages/shared/tsconfig.json, packages/shared/src/index.ts, packages/shared/src/brand.ts, packages/shared/src/env.ts, packages/shared/src/id.ts, packages/shared/src/constants.ts, packages/shared/src/types.ts
- Keputusan penting + acuan dokumen:
  * brand.ts: brand name "Sapa", prefix `sapa_*`, package scope `@sapa/*` (00-INDEX.md §3).
  * env.ts: Zod schema validasi seluruh env var yang terdaftar di 02-ARCHITECTURE.md §8.
  * id.ts: UUID v7 generator (`uuid` v7 / `crypto.randomUUID`) untuk id entitas.
  * constants.ts: konstanta sistem (roles, pagination, default timeouts, model pricing keys).
  * types.ts: enum & tipe bersama (UserRole, ConversationMode, HandoffStatus, ErrorEnvelope, dll).
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-004 — packages/db: setup Drizzle dua set (schema/control, schema/tenant; migrations/control, migrations/tenant), bootstrap SQL per lapis, role sapa_owner/sapa_app/sapa_agent/sapa_ro — IN_PROGRESS
Jalur: B   Dependensi: T-002, T-003
Commit: a8c78e6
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
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-005 — Skema control plane §4 03-DATABASE.md: workspaces, tenant_databases, provisioning_jobs, users, roles, workspace_members, invitations, sessions, api_keys, chatbot_directory, model_pricing, platform_usage_daily, platform_audit_logs — TODO
Jalur: B   Dependensi: T-004
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-006 — Skema tenant §5.1 & §5.3 (chatbot, config, KB) + migrasi tenant — TODO
Jalur: B   Dependensi: T-004
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-007 — Skema tenant §5.4–§5.6 (percakapan, biaya, eval, webhook, audit) + migrasi tenant — TODO
Jalur: B   Dependensi: T-006
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-007a — TenantConnectionManager (03-DATABASE.md §7): resolusi DSN + cache Redis, gerbang is_ready & schema_version, cache pool LRU, withTenant(), konfigurasi prepare:false untuk PgBouncer — TODO
Jalur: B   Dependensi: T-005
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-007b — Job provisioning (§6.1): CREATE DATABASE di luar transaksi, bootstrap extension, migrasi, grants, seed awal, sinkron chatbot_directory, rollback DROP DATABASE saat gagal, pelacakan steps_done — TODO
Jalur: B   Dependensi: T-007a, T-007
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-007c — Orkestrator migrasi tenant (§8): db:migrate:tenants dengan advisory lock, konkurensi 5, --only, --dry-run, db:status, penanda -- @breaking — TODO
Jalur: B   Dependensi: T-007b
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-007d — Siklus hidup: suspend, resume, request-deletion + jendela 30 hari, eksekusi hapus (dump ke S3 → DROP), restore — TODO
Jalur: B   Dependensi: T-007b
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-008 — Seed: dua workspace demo (demo dan kedua) masing-masing dengan database sendiri, role sistem, 3 user, chatbot + config published, 10 dokumen KB berbahasa Indonesia (min. 300 kata/dokumen), 5 percakapan dengan llm_calls yang angkanya konsisten — TODO
Jalur: B   Dependensi: T-007b
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-009 — Seed model_pricing di control plane dari seeds/model_pricing.yaml (§5 00-INDEX.md) — TODO
Jalur: I   Dependensi: T-005
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-010 — Scaffold Nuxt 4: Tailwind v4, shadcn-nuxt (iconLibrary: lucide), token dari 06-DESIGN-SYSTEM.md §2, font, plugin provideSSRWidth, layout default/auth/blank, halaman /_design — TODO
Jalur: F   Dependensi: T-001
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-010a — Sistem ikon (06-DESIGN-SYSTEM.md §11): packages/ui-tokens/src/icons.ts, komponen <Icon> dengan daftar putih, lint rule no-direct-icon-import, skrip inline SVG untuk widget — TODO
Jalur: F   Dependensi: T-010
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-011 — Scaffold services/agent: uv, FastAPI, pydantic-settings, struktur direktori, healthcheck, Dockerfile, ruff + mypy + pytest — TODO
Jalur: A   Dependensi: T-002
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-011a — Fondasi E2E (01-PRD.md §9): Playwright, struktur tests/e2e/, Page Object kosong per area, helper provisioning workspace per spec (beforeAll/afterAll), fixture host.html & host-hostile.html, mode LLM stub, skrip e2e/e2e:ci/e2e:nightly/e2e:live, generator traceability.md, job e2e:cleanup — TODO
Jalur: I   Dependensi: T-007b, T-010
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-012 — CI GitHub Actions: lint, typecheck, test, migrasi dari nol, build semua paket, E2E P0 (Chromium), gerbang traceability US→E2E, artefak laporan/trace/video — TODO
Jalur: I   Dependensi: T-001..T-011a
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-020 — Auth: hash Argon2id, login/logout, sesi di DB + cookie HttpOnly, rotasi token, GET /auth/me — TODO
Jalur: B   Dependensi: T-005
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-021 — Katalog permission + resolver role → permission; middleware requirePermission(); helper assertWorkspaceScope() — TODO
Jalur: B   Dependensi: T-020
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-022 — Middleware lintas: request-id, error handler → amplop error §1.1 04-API-CONTRACT.md, rate limit Redis, tenant resolver — TODO
Jalur: B   Dependensi: T-021
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-023 — Reset password + undangan tim (email lewat mailpit di dev) — TODO
Jalur: B   Dependensi: T-020
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-024 — TOTP 2FA: setup, verifikasi, enforcement per workspace — TODO
Jalur: B   Dependensi: T-020
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-025 — Audit log service + integrasi ke aksi sensitif — TODO
Jalur: B   Dependensi: T-021
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-026 — Halaman login, lupa password, terima undangan — TODO
Jalur: F   Dependensi: T-010, T-020
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-027 — App shell: sidebar, topbar, pengalih workspace, menu akun, mode gelap, usePermissions(), middleware rute — TODO
Jalur: F   Dependensi: T-010, T-021
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-028 — Halaman tim & role: daftar anggota, undang, ubah role, editor custom role dengan matriks permission — TODO
Jalur: F   Dependensi: T-027, T-021
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-029 — Halaman audit log dengan filter — TODO
Jalur: F   Dependensi: T-027, T-025
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-030 — Test tenancy (tests/tenancy.spec.ts) — seluruh 9 poin 03-DATABASE.md §12 — + lint rule no-global-db-import — TODO
Jalur: I   Dependensi: T-021, T-007a
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-031 — Endpoint siklus hidup workspace 04-API-CONTRACT.md §3.8 + endpoint platform admin — TODO
Jalur: B   Dependensi: T-007d, T-021
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-032 — UI pembuatan workspace dengan status asinkron (Menyiapkan → Aktif / Gagal + coba lagi), halaman kesehatan workspace, banner pemeliharaan saat 423/503 — TODO
Jalur: F   Dependensi: T-031, T-027
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-033 — Halaman platform admin: daftar tenant, versi skema, ukuran, backup terakhir, tombol migrasi & backup — TODO
Jalur: F   Dependensi: T-031
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-034 — E2E M1: E2E-60, 61, 62, 63 (01-PRD.md §9.3) — TODO
Jalur: I   Dependensi: T-011a, T-028, T-032
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-040 — Klien Gemini: wrapper google-genai, penghitung token, ekstraksi usage_metadata, retry+backoff, kalkulator biaya dari model_pricing — TODO
Jalur: A   Dependensi: T-011, T-009
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-041 — Modul embedding: batch, cache Redis, task type, normalisasi L2 — TODO
Jalur: A   Dependensi: T-040
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-042 — Chunking markdown_aware sesuai 05-AGENT-RAG.md §6.2 + unit test untuk tabel, blok kode, heading — TODO
Jalur: A   Dependensi: T-011
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-043 — Parser: md/txt, pdf (pymupdf + OCR fallback), docx, csv-faq, html/url (trafilatura), sitemap — TODO
Jalur: A   Dependensi: T-042
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-044 — Worker ingestion: konsumen Redis Stream, pipeline lengkap, tulis kb_chunks, lapor progres ke Nitro, idempotensi hash, retry — TODO
Jalur: A   Dependensi: T-041, T-043
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-045 — Endpoint KB: koleksi, dokumen CRUD, upload ke S3, from-url, reindex, versi, chunk listing — TODO
Jalur: B   Dependensi: T-006, T-022
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-046 — Endpoint job: daftar, retry, cancel; callback /internal/ingest/* dengan verifikasi HMAC — TODO
Jalur: B   Dependensi: T-045, T-044
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-047 — Hybrid search: query vektor + FTS paralel, RRF, recency boost, rerank LLM, konsolidasi konteks — TODO
Jalur: A   Dependensi: T-041
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-048 — POST /api/v1/kb/search yang memanggil /internal/agent/search — TODO
Jalur: B   Dependensi: T-047, T-045
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-049 — Halaman basis pengetahuan: tabel dokumen, filter, unggah (drag-drop), tambah dari URL, status realtime — TODO
Jalur: F   Dependensi: T-027, T-045
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-050 — Detail dokumen: editor markdown, pratinjau chunk dengan penanda batas, riwayat versi, restore — TODO
Jalur: F   Dependensi: T-049
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-051 — Halaman uji retrieval (dalam detail KB): input query → tabel skor vec/fts/fusi/rerank — TODO
Jalur: F   Dependensi: T-049, T-048
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-052 — E2E M2: E2E-30, 31, 32, 33 + fixture berkas uji (tests/e2e/fixtures/kb/) — TODO
Jalur: I   Dependensi: T-049, T-050
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-060 — Model state RagState + loader konfigurasi + template prompt Jinja2 (prompts/*.j2) — TODO
Jalur: A   Dependensi: T-040
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-061 — Node InputGuard (deterministik + LLM opsional) — TODO
Jalur: A   Dependensi: T-060
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-062 — Node QueryUnderstanding dengan output JSON tervalidasi + retry parse — TODO
Jalur: A   Dependensi: T-060
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-063 — Node Retrieval (memakai T-047) + SufficiencyGate + siklus percobaan kedua — TODO
Jalur: A   Dependensi: T-047, T-062
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-064 — Node Answer: LLM + tools (search_knowledge, get_document_section, check_business_hours, request_human_handoff, save_visitor_detail), batas 4 tool call — TODO
Jalur: A   Dependensi: T-063
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-065 — Node Verifier + kebijakan pembersihan klaim tak didukung — TODO
Jalur: A   Dependensi: T-064
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-066 — EscalationDecider + FallbackNode + RefusalNode — TODO
Jalur: A   Dependensi: T-065
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-067 — Perakitan graph ADK 2.0, POST /internal/agent/run dengan SSE (status/delta/citation/trace/escalated/done) — TODO
Jalur: A   Dependensi: T-061..T-066
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-068 — Endpoint /internal/agent/summarize (ringkasan handoff & subject) — TODO
Jalur: A   Dependensi: T-060
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-069 — Klien agent di Nitro: HMAC, timeout, relay SSE, parsing event done — TODO
Jalur: B   Dependensi: T-022
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-070 — Service percakapan: create, kirim pesan, simpan pesan assistant + sitasi + llm_calls dalam satu transaksi, update agregat — TODO
Jalur: B   Dependensi: T-007, T-069
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-071 — Budget guard: cek sebelum panggilan, aksi warn/degrade/block, event budget.alert — TODO
Jalur: B   Dependensi: T-070
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-072 — Pencatatan unanswered_questions + job klasterisasi knowledge_gaps (embedding + threshold cosine) — TODO
Jalur: B   Dependensi: T-070, T-041
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-073 — Fixture eval regresi (fixtures/eval/regression.json, 50 item) + skrip CI — TODO
Jalur: I   Dependensi: T-067
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-074 — Fixture stub LLM untuk E2E (rekam sekali, putar ulang di CI) — TODO
Jalur: I   Dependensi: T-067
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-075 — E2E M3: E2E-03, 71, 72 — TODO
Jalur: I   Dependensi: T-074, T-070
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-080 — Scaffold apps/widget: Vite, Vue 3, build IIFE dua chunk, Shadow DOM tertutup, CSS ter-scope, anggaran ukuran di CI — TODO
Jalur: W   Dependensi: T-001
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-081 — Endpoint widget: bootstrap, create conversation, get conversation, messages, typing — TODO
Jalur: B   Dependensi: T-070
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-082 — Verifikasi origin & allowlist domain, CORS dinamis, visitor JWT, rate limit widget — TODO
Jalur: B   Dependensi: T-081
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-083 — Relay SSE GET .../stream dengan buffer Redis untuk replay Last-Event-ID — TODO
Jalur: B   Dependensi: T-081, T-069
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-084 — Launcher + mesin status + pre-chat form dengan validasi Zod bersama — TODO
Jalur: W   Dependensi: T-080, T-081
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-085 — Panel percakapan: transkrip, streaming SSE, indikator status agent berlabel, chip sitasi + popover — TODO
Jalur: W   Dependensi: T-084, T-083
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-086 — Composer: auto-grow, kirim, lampiran, quick replies, batas panjang — TODO
Jalur: W   Dependensi: T-085
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-087 — Renderer markdown aman (tanpa v-html), autolink dengan rel benar — TODO
Jalur: W   Dependensi: T-085
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-088 — Reaksi pesan, CSAT akhir sesi, kirim transkrip ke email — TODO
Jalur: W   Dependensi: T-085, T-081
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-089 — API JS host (window.Sapa), antrian perintah, event, identify + verifikasi signature — TODO
Jalur: W   Dependensi: T-084
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-090 — Trigger proaktif, jam operasional, mode offline dengan form pesan — TODO
Jalur: W   Dependensi: T-084
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-091 — Aksesibilitas + prefers-reduced-motion + uji daftar periksa 07-WIDGET.md §11 — TODO
Jalur: W   Dependensi: T-085..T-090
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-092 — Upload lampiran: presigned URL, validasi magic bytes, batas ukuran — TODO
Jalur: B   Dependensi: T-081
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-093 — E2E M4: E2E-01, 02, 05, 07, 11, 12, 13 + Page Object WidgetPage — TODO
Jalur: I   Dependensi: T-085..T-091
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-100 — WebSocket hub: handshake token, subscribe/unsubscribe dengan validasi hak akses, adapter Redis pub/sub — TODO
Jalur: B   Dependensi: T-022
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-101 — Presence operator: heartbeat, TTL Redis, operator_presence_state, broadcast — TODO
Jalur: B   Dependensi: T-100
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-102 — Alur handoff: mode queued, ringkasan otomatis (T-068), penugasan (claim dengan penjagaan 409, assign, transfer, return-to-bot) — TODO
Jalur: B   Dependensi: T-070, T-068, T-100
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-103 — Auto-assign: round-robin & least-busy berdasarkan presence dan max_concurrent — TODO
Jalur: B   Dependensi: T-101, T-102
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-104 — Endpoint pesan operator, catatan internal, tag, tutup/buka kembali, CSAT — TODO
Jalur: B   Dependensi: T-102
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-105 — Endpoint copilot: POST /conversations/{id}/copilot (SSE), purpose='operator_copilot' — TODO
Jalur: B   Dependensi: T-069, T-047
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-106 — Composable useSocket (reconnect backoff, re-subscribe, dedup pesan) — TODO
Jalur: F   Dependensi: T-027, T-100
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-107 — Inbox: tiga kolom, daftar percakapan dengan filter & pencarian, virtual scroll — TODO
Jalur: F   Dependensi: T-106, T-104
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-108 — Thread percakapan + conversation spine (06-DESIGN-SYSTEM.md §5) dengan popover biaya per giliran — TODO
Jalur: F   Dependensi: T-107
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-109 — Composer operator: canned response /, lampiran, catatan internal, pintasan keyboard — TODO
Jalur: F   Dependensi: T-107
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-110 — Panel konteks pengunjung: identitas, halaman, perangkat, riwayat percakapan lalu — TODO
Jalur: F   Dependensi: T-107
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-111 — Drawer copilot: draf ber-sitasi, tombol salin ke composer (tidak pernah otomatis) — TODO
Jalur: F   Dependensi: T-109, T-105
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-112 — Halaman balasan cepat (CRUD canned responses) — TODO
Jalur: F   Dependensi: T-027
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-113 — Presence & status diri operator di topbar (online/sibuk/pergi, batas percakapan) — TODO
Jalur: B/F   Dependensi: T-101, T-027
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-114 — E2E M5: E2E-04, 20, 21, 22, 23, 24 + Page Object InboxPage; skenario dua-browser untuk klaim ganda — TODO
Jalur: I   Dependensi: T-107..T-111
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-120 — CRUD chatbot, public key, domain allowlist, jam operasional, hari libur — TODO
Jalur: B   Dependensi: T-006
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-121 — Config version: draft, patch, publish (dengan 5 validasi §3.4 04-API-CONTRACT.md), rollback, diff — TODO
Jalur: B   Dependensi: T-120
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-122 — Preview token + penandaan percakapan pratinjau + pembersihan 24 jam — TODO
Jalur: B   Dependensi: T-121
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-123 — Trigger proaktif CRUD — TODO
Jalur: B   Dependensi: T-120
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-124 — Halaman daftar chatbot + wizard pembuatan — TODO
Jalur: F   Dependensi: T-027, T-120
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-125 — Tab Tampilan: form + pratinjau widget hidup dalam iframe, validasi kontras aksen — TODO
Jalur: F   Dependensi: T-124, T-122
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-126 — Tab Perilaku: persona, fallback, kebijakan topik, aturan eskalasi, jam operasional — TODO
Jalur: F   Dependensi: T-124, T-121
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-127 — Tab Versi: daftar versi, diff berdampingan, terbitkan, kembalikan versi — TODO
Jalur: F   Dependensi: T-124, T-121
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-128 — Tab Pemasangan: snippet embed, salin, panduan verifikasi domain — TODO
Jalur: F   Dependensi: T-124
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-129 — E2E M6: E2E-40, 41, 43 — TODO
Jalur: I   Dependensi: T-125..T-127
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-140 — Mode trace penuh pada /internal/agent/run (options.includeTrace), event trace per node — TODO
Jalur: A   Dependensi: T-067
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-141 — Runner eval: eksekusi batch, metrik 05-AGENT-RAG.md §7.1, LLM judge, progres SSE — TODO
Jalur: A   Dependensi: T-140
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-142 — Endpoint playground: sesi, kirim pesan (SSE + trace), bandingkan dua config — TODO
Jalur: B   Dependensi: T-140, T-121
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-143 — Endpoint eval: dataset CRUD, import CSV, jalankan, hasil, ekspor, bandingkan run — TODO
Jalur: B   Dependensi: T-141
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-144 — Halaman uji coba: panel config kiri, chat kanan, tab Jejak dengan tabel retrieval & rincian biaya — TODO
Jalur: F   Dependensi: T-142, T-027
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-145 — Mode banding: dua kolom jawaban dari config A vs B untuk prompt yang sama — TODO
Jalur: F   Dependensi: T-144
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-146 — Halaman dataset eval + panduan pembuatan dataset minimum (05-AGENT-RAG.md §7.2) — TODO
Jalur: F   Dependensi: T-143
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-147 — Halaman hasil eval: metrik agregat, tabel per item, diff terhadap run sebelumnya — TODO
Jalur: F   Dependensi: T-146
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-148 — E2E M7: E2E-50, 51, 52 + Page Object PlaygroundPage — TODO
Jalur: I   Dependensi: T-144..T-147
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-160 — Job rollup usage_daily (harian + rollup ulang H-1) — TODO
Jalur: B   Dependensi: T-070
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-161 — Endpoint analitik: overview, timeseries, costs (groupBy), percakapan termahal, performa KB — TODO
Jalur: B   Dependensi: T-160
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-162 — Endpoint anggaran: CRUD, pemakaian berjalan + proyeksi akhir periode — TODO
Jalur: B   Dependensi: T-071
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-163 — Endpoint celah pengetahuan: daftar, draf artikel via LLM, ubah status — TODO
Jalur: B   Dependensi: T-072
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-164 — Dashboard: kartu metrik, grafik biaya harian per model, tabel percakapan termahal — TODO
Jalur: F   Dependensi: T-161
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-165 — Halaman biaya: filter periode, grup by, drill-down ke llm_calls per percakapan — TODO
Jalur: F   Dependensi: T-164
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-166 — Halaman anggaran: atur batas, ambang peringatan, aksi; tampilkan proyeksi — TODO
Jalur: F   Dependensi: T-162
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-167 — Halaman celah pengetahuan: klaster, contoh pertanyaan, tombol buat draf artikel — TODO
Jalur: F   Dependensi: T-163, T-049
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-168 — Komponen MoneyText & TokenText dengan konversi IDR dan tabular figures — TODO
Jalur: F   Dependensi: T-010
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-169 — E2E M8: E2E-66, 67, 68 — verifikasi angka layar terhadap API /usage, bukan terhadap angka yang ditulis test — TODO
Jalur: I   Dependensi: T-164..T-166
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-180 — API key: CRUD, hashing, scope, rate limit per key — TODO
Jalur: B   Dependensi: T-021
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-181 — API publik /api/public/v1/* — TODO
Jalur: B   Dependensi: T-180
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-182 — Webhook: CRUD, pengiriman dengan HMAC, retry berjenjang, nonaktif otomatis, halaman deliveries — TODO
Jalur: B   Dependensi: T-022
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-183 — Job retensi & ekspor data (arsip ke S3, hapus sesuai kebijakan workspace) — TODO
Jalur: B   Dependensi: T-160
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-184 — Halaman API key, webhook, pengaturan workspace (zona waktu, kurs, retensi) — TODO
Jalur: F   Dependensi: T-180, T-182
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-185 — OpenTelemetry di kedua service, korelasi trace_id, Sentry, dashboard Grafana dasar — TODO
Jalur: I   Dependensi: T-067, T-070
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-186 — E2E M9: skenario sisa (E2E-06, 08, 09, 10, 25, 26, 27, 34, 35, 42, 44, 64, 65, 70) + suite nightly 3 browser & viewport mobile + e2e:live terhadap staging dengan pagu biaya — TODO
Jalur: I   Dependensi: M5..M8
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-186a — Kebijakan flaky operasional: retry 1×, pelaporan flaky, label @quarantine, pembuatan isu otomatis, lint anti-test.skip tanpa isu — TODO
Jalur: I   Dependensi: T-011a
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-187 — Uji beban k6: 50 percakapan bersamaan, verifikasi p95 SSE dan WS — TODO
Jalur: I   Dependensi: T-186
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-188 — Dockerfile produksi + docker-compose.prod.yml + konfigurasi Nginx (SSE, WS, CORS) — TODO
Jalur: I   Dependensi: M0
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-189 — Runbook operasional, panduan onboarding workspace, dokumentasi API publik (OpenAPI) — TODO
Jalur: I   Dependensi: Semua
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

### T-190 — Audit keamanan internal terhadap daftar 09-SECURITY-OPS.md §8 — TODO
Jalur: I   Dependensi: Semua
Commit: —
Rencana: —
Keputusan sendiri: —
Penyimpangan dari dokumen: —
Verifikasi: —

## Temuan
Bug atau utang teknis yang ditemukan sambil jalan, dengan task asalnya.

## Keputusan menunggu manusia
Daftar BLOKIR yang belum dijawab.

## Catatan lintas sesi
Kuirk lingkungan, versi library yang berbeda dari dokumen, perintah yang gagal karena sebab di luar kode.
