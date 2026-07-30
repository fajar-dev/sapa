# 08 — Rencana Implementasi

## 1. Cara memakai dokumen ini

Setiap task punya ID tetap, dependensi eksplisit, daftar berkas yang disentuh, dan kriteria
penerimaan yang bisa diuji. Agent pelaksana mengambil task yang dependensinya sudah `done`,
mengerjakan sampai kriteria terpenuhi, lalu menandainya.

Kolom **Jalur** menunjukkan track paralel:
`F` frontend admin · `B` backend Nitro · `A` agent service Python · `W` widget · `I` infra/lintas.

Task dalam jalur berbeda dan tanpa dependensi silang boleh dikerjakan **bersamaan oleh agent yang
berbeda**. Task dalam satu jalur dikerjakan berurutan kecuali ditandai `∥`.

**Estimasi** memakai satuan "sesi agent" (± satu sesi kerja terfokus), bukan jam manusia.

---

## M0 — Fondasi (blokir semua)

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-001 | I | Inisialisasi monorepo: pnpm workspace, Turborepo, TypeScript config bersama, ESLint + Prettier, Husky + lint-staged, commitlint (Conventional Commits) | — | 1 |
| T-002 | I | `docker-compose.dev.yml`: postgres (`pgvector/pgvector:pg17`), **pgbouncer mode transaction**, redis 7, minio, mailpit. Skrip `pnpm infra:up/down/reset` | T-001 | 2 |
| T-003 | I | `packages/shared`: validasi env (Zod), konstanta, tipe bersama, util id (uuid v7), `brand.ts` | T-001 | 1 |
| T-004 | B | `packages/db`: setup Drizzle **dua set** (`schema/control`, `schema/tenant`; `migrations/control`, `migrations/tenant`), bootstrap SQL per lapis, role `sapa_owner`/`sapa_app`/`sapa_agent`/`sapa_ro` | T-002, T-003 | 2 |
| T-005 | B | Skema control plane §4 `03-DATABASE.md`: workspaces, tenant_databases, provisioning_jobs, users, roles, workspace_members, invitations, sessions, api_keys, chatbot_directory, model_pricing, platform_usage_daily, platform_audit_logs | T-004 | 2 |
| T-006 | B | Skema tenant §5.1 & §5.3 (chatbot, config, KB) + migrasi tenant | T-004 | 2 |
| T-007 | B | Skema tenant §5.4–§5.6 (percakapan, biaya, eval, webhook, audit) + migrasi tenant | T-006 | 2 |
| T-007a | B | **`TenantConnectionManager`** (`03-DATABASE.md §7`): resolusi DSN + cache Redis, gerbang `is_ready` & `schema_version`, cache pool LRU, `withTenant()`, konfigurasi `prepare:false` untuk PgBouncer | T-005 | 3 |
| T-007b | B | **Job provisioning** (`§6.1`): CREATE DATABASE di luar transaksi, bootstrap extension, migrasi, grants, seed awal, sinkron `chatbot_directory`, rollback `DROP DATABASE` saat gagal, pelacakan `steps_done` | T-007a, T-007 | 3 |
| T-007c | B | **Orkestrator migrasi tenant** (`§8`): `db:migrate:tenants` dengan advisory lock, konkurensi 5, `--only`, `--dry-run`, `db:status`, penanda `-- @breaking` | T-007b | 3 |
| T-007d | B | Siklus hidup: suspend, resume, request-deletion + jendela 30 hari, eksekusi hapus (dump ke S3 → DROP), restore | T-007b | 2 |
| T-008 | B | Seed: **dua** workspace demo (`demo` dan `kedua`) masing-masing dengan database sendiri, role sistem, 3 user, chatbot + config published, 10 dokumen KB berbahasa Indonesia (min. 300 kata/dokumen), 5 percakapan dengan `llm_calls` yang angkanya konsisten | T-007b | 3 |
| T-009 | I | Seed `model_pricing` di control plane dari `seeds/model_pricing.yaml` (§5 `00-INDEX.md`) | T-005 | 1 |
| T-010 | F | Scaffold Nuxt 4: Tailwind v4, `shadcn-nuxt` (`iconLibrary: lucide`), token dari `06-DESIGN-SYSTEM.md §2`, font, plugin `provideSSRWidth`, layout `default/auth/blank`, halaman `/_design` | T-001 | 2 |
| T-010a | F | Sistem ikon (`06-DESIGN-SYSTEM.md §11`): `packages/ui-tokens/src/icons.ts`, komponen `<Icon>` dengan daftar putih, lint rule `no-direct-icon-import`, skrip inline SVG untuk widget | T-010 | 2 |
| T-011 | A | Scaffold `services/agent`: `uv`, FastAPI, pydantic-settings, struktur direktori, healthcheck, Dockerfile, ruff + mypy + pytest | T-002 | 1 |
| T-011a | I | **Fondasi E2E** (`01-PRD.md §9`): Playwright, struktur `tests/e2e/`, Page Object kosong per area, helper provisioning workspace per spec (`beforeAll`/`afterAll`), fixture `host.html` & `host-hostile.html`, mode LLM stub, skrip `e2e`/`e2e:ci`/`e2e:nightly`/`e2e:live`, generator `traceability.md`, job `e2e:cleanup` | T-007b, T-010 | 3 |
| T-012 | I | CI GitHub Actions: lint, typecheck, test, migrasi dari nol, build semua paket, **E2E P0 (Chromium)**, gerbang traceability US→E2E, artefak laporan/trace/video | T-001..T-011a | 2 |

**DoD M0:** di mesin bersih, urutan berikut berhasil tanpa intervensi:
`pnpm install` → `pnpm infra:up` → `pnpm db:migrate:control` → `pnpm db:seed:control` →
`pnpm db:provision:demo` → `pnpm db:status` (semua tenant pada versi terbaru) → `pnpm dev`.
Dua database tenant benar-benar ada di PostgreSQL, masing-masing dengan extension `vector`
dan seluruh tabel. Halaman `/_design` menampilkan token warna, skala tipe, dan seluruh peta ikon
di mode terang & gelap. `GET /health` agent 200. CI hijau.

---

## M1 — Autentikasi, RBAC, kerangka aplikasi

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-020 | B | Auth: hash Argon2id, login/logout, sesi di DB + cookie HttpOnly, rotasi token, `GET /auth/me` | T-005 | 2 |
| T-021 | B | Katalog permission + resolver role → permission; middleware `requirePermission()`; helper `assertWorkspaceScope()` | T-020 | 2 |
| T-022 | B | Middleware lintas: request-id, error handler → amplop error §1.1 `04-API-CONTRACT.md`, rate limit Redis, tenant resolver | T-021 | 2 |
| T-023 | B | Reset password + undangan tim (email lewat mailpit di dev) | T-020 | 1 |
| T-024 | B | TOTP 2FA: setup, verifikasi, enforcement per workspace | T-020 | 1 |
| T-025 | B | Audit log service + integrasi ke aksi sensitif | T-021 | 1 |
| T-026 | F | Halaman login, lupa password, terima undangan | T-010, T-020 | 2 |
| T-027 | F | App shell: sidebar, topbar, pengalih workspace, menu akun, mode gelap, `usePermissions()`, middleware rute | T-010, T-021 | 2 |
| T-028 | F | Halaman tim & role: daftar anggota, undang, ubah role, editor custom role dengan matriks permission | T-027, T-021 | 2 |
| T-029 | F | Halaman audit log dengan filter | T-027, T-025 | 1 |
| T-030 | I | Test tenancy (`tests/tenancy.spec.ts`) — seluruh 9 poin `03-DATABASE.md §12` — + lint rule `no-global-db-import` | T-021, T-007a | 3 |
| T-031 | B | Endpoint siklus hidup workspace `04-API-CONTRACT.md §3.8` + endpoint platform admin | T-007d, T-021 | 2 |
| T-032 | F | UI pembuatan workspace dengan status asinkron (Menyiapkan → Aktif / Gagal + coba lagi), halaman kesehatan workspace, banner pemeliharaan saat 423/503 | T-031, T-027 | 2 |
| T-033 | F | Halaman platform admin: daftar tenant, versi skema, ukuran, backup terakhir, tombol migrasi & backup | T-031 | 2 |
| T-034 | I | **E2E M1**: E2E-60, 61, 62, 63 (`01-PRD.md §9.3`) | T-011a, T-028, T-032 | 2 |

**DoD M1:** Login berfungsi. Operator tidak bisa membuka halaman billing (menu hilang, URL 403).
Semua perubahan role tercatat di audit log. Membuat workspace baru lewat UI menghasilkan database
baru yang siap dipakai dalam < 10 detik, dengan status yang terlihat. Seluruh test tenancy hijau.

---

## M2 — Knowledge base & pipeline ingestion

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-040 | A | Klien Gemini: wrapper `google-genai`, penghitung token, ekstraksi `usage_metadata`, retry+backoff, kalkulator biaya dari `model_pricing` | T-011, T-009 | 2 |
| T-041 | A | Modul embedding: batch, cache Redis, task type, normalisasi L2 | T-040 | 1 |
| T-042 | A | Chunking `markdown_aware` sesuai `05-AGENT-RAG.md §6.2` + unit test untuk tabel, blok kode, heading | T-011 | 2 |
| T-043 | A | Parser: md/txt, pdf (pymupdf + OCR fallback), docx, csv-faq, html/url (trafilatura), sitemap | T-042 | 3 |
| T-044 | A | Worker ingestion: konsumen Redis Stream, pipeline lengkap, tulis `kb_chunks`, lapor progres ke Nitro, idempotensi hash, retry | T-041, T-043 | 3 |
| T-045 | B | Endpoint KB: koleksi, dokumen CRUD, upload ke S3, from-url, reindex, versi, chunk listing | T-006, T-022 | 3 |
| T-046 | B | Endpoint job: daftar, retry, cancel; callback `/internal/ingest/*` dengan verifikasi HMAC | T-045, T-044 | 2 |
| T-047 | A | Hybrid search: query vektor + FTS paralel, RRF, recency boost, rerank LLM, konsolidasi konteks | T-041 | 3 |
| T-048 | B | `POST /api/v1/kb/search` yang memanggil `/internal/agent/search` | T-047, T-045 | 1 |
| T-049 | F | Halaman basis pengetahuan: tabel dokumen, filter, unggah (drag-drop), tambah dari URL, status realtime | T-027, T-045 | 3 |
| T-050 | F | Detail dokumen: editor markdown, pratinjau chunk dengan penanda batas, riwayat versi, restore | T-049 | 3 |
| T-051 | F | Halaman uji retrieval (dalam detail KB): input query → tabel skor vec/fts/fusi/rerank | T-049, T-048 | 2 |
| T-052 | I | **E2E M2**: E2E-30, 31, 32, 33 + fixture berkas uji (`tests/e2e/fixtures/kb/`) | T-049, T-050 | 2 |

**DoD M2:** Unggah PDF 20 halaman → status berubah `queued → processing → indexed` secara realtime,
chunk terlihat di UI, uji retrieval mengembalikan hasil relevan dengan skor. Ingestion ulang tanpa
perubahan isi tidak memanggil embedding (verifikasi lewat `llm_calls` kosong).

---

## M3 — Agent RAG & percakapan bot

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-060 | A | Model state `RagState` + loader konfigurasi + template prompt Jinja2 (`prompts/*.j2`) | T-040 | 2 |
| T-061 | A | Node InputGuard (deterministik + LLM opsional) | T-060 | 2 |
| T-062 | A | Node QueryUnderstanding dengan output JSON tervalidasi + retry parse | T-060 | 2 |
| T-063 | A | Node Retrieval (memakai T-047) + SufficiencyGate + siklus percobaan kedua | T-047, T-062 | 2 |
| T-064 | A | Node Answer: LLM + tools (`search_knowledge`, `get_document_section`, `check_business_hours`, `request_human_handoff`, `save_visitor_detail`), batas 4 tool call | T-063 | 3 |
| T-065 | A | Node Verifier + kebijakan pembersihan klaim tak didukung | T-064 | 2 |
| T-066 | A | EscalationDecider + FallbackNode + RefusalNode | T-065 | 1 |
| T-067 | A | Perakitan graph ADK 2.0, `POST /internal/agent/run` dengan SSE (`status`/`delta`/`citation`/`trace`/`escalated`/`done`) | T-061..T-066 | 3 |
| T-068 | A | Endpoint `/internal/agent/summarize` (ringkasan handoff & subject) | T-060 | 1 |
| T-069 | B | Klien agent di Nitro: HMAC, timeout, relay SSE, parsing event `done` | T-022 | 2 |
| T-070 | B | Service percakapan: create, kirim pesan, simpan pesan assistant + sitasi + `llm_calls` dalam satu transaksi, update agregat | T-007, T-069 | 3 |
| T-071 | B | Budget guard: cek sebelum panggilan, aksi warn/degrade/block, event `budget.alert` | T-070 | 2 |
| T-072 | B | Pencatatan `unanswered_questions` + job klasterisasi `knowledge_gaps` (embedding + threshold cosine) | T-070, T-041 | 2 |
| T-073 | I | Fixture eval regresi (`fixtures/eval/regression.json`, 50 item) + skrip CI | T-067 | 2 |
| T-074 | I | Fixture stub LLM untuk E2E (rekam sekali, putar ulang di CI) | T-067 | 2 |
| T-075 | I | **E2E M3**: E2E-03, 71, 72 | T-074, T-070 | 2 |

**DoD M3:** Lewat `curl` ke API widget, satu pertanyaan menghasilkan jawaban ber-sitasi yang
di-stream, `llm_calls` terisi untuk tiap node, `conversations.total_cost_usd` bertambah,
dan pertanyaan di luar KB menghasilkan fallback + `escalate=true`. Eval regresi lulus ambang.

---

## M4 — Widget

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-080 | W | Scaffold `apps/widget`: Vite, Vue 3, build IIFE dua chunk, Shadow DOM tertutup, CSS ter-scope, anggaran ukuran di CI | T-001 | 2 |
| T-081 | B | Endpoint widget: `bootstrap`, create conversation, get conversation, messages, typing | T-070 | 3 |
| T-082 | B | Verifikasi origin & allowlist domain, CORS dinamis, visitor JWT, rate limit widget | T-081 | 2 |
| T-083 | B | Relay SSE `GET .../stream` dengan buffer Redis untuk replay `Last-Event-ID` | T-081, T-069 | 2 |
| T-084 | W | Launcher + mesin status + pre-chat form dengan validasi Zod bersama | T-080, T-081 | 2 |
| T-085 | W | Panel percakapan: transkrip, streaming SSE, indikator status agent berlabel, chip sitasi + popover | T-084, T-083 | 3 |
| T-086 | W | Composer: auto-grow, kirim, lampiran, quick replies, batas panjang | T-085 | 2 |
| T-087 | W | Renderer markdown aman (tanpa `v-html`), autolink dengan `rel` benar | T-085 | 2 |
| T-088 | W | Reaksi pesan, CSAT akhir sesi, kirim transkrip ke email | T-085, T-081 | 2 |
| T-089 | W | API JS host (`window.Sapa`), antrian perintah, event, `identify` + verifikasi signature | T-084 | 2 |
| T-090 | W | Trigger proaktif, jam operasional, mode offline dengan form pesan | T-084 | 2 |
| T-091 | W | Aksesibilitas + `prefers-reduced-motion` + uji daftar periksa `07-WIDGET.md §11` | T-085..T-090 | 2 |
| T-092 | B | Upload lampiran: presigned URL, validasi magic bytes, batas ukuran | T-081 | 2 |
| T-093 | I | **E2E M4**: E2E-01, 02, 05, 07, 11, 12, 13 + Page Object `WidgetPage` | T-085..T-091 | 3 |

**DoD M4:** Widget dipasang di halaman HTML statis lokal, seluruh alur berjalan: form → jawaban
ber-sitasi → reaksi → CSAT. Anggaran ukuran terpenuhi. Daftar periksa §11 lulus.

---

## M5 — Realtime & inbox operator

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-100 | B | WebSocket hub: handshake token, subscribe/unsubscribe dengan validasi hak akses, adapter Redis pub/sub | T-022 | 3 |
| T-101 | B | Presence operator: heartbeat, TTL Redis, `operator_presence_state`, broadcast | T-100 | 2 |
| T-102 | B | Alur handoff: mode `queued`, ringkasan otomatis (T-068), penugasan (`claim` dengan penjagaan 409, `assign`, `transfer`, `return-to-bot`) | T-070, T-068, T-100 | 3 |
| T-103 | B | Auto-assign: round-robin & least-busy berdasarkan presence dan `max_concurrent` | T-101, T-102 | 2 |
| T-104 | B | Endpoint pesan operator, catatan internal, tag, tutup/buka kembali, CSAT | T-102 | 2 |
| T-105 | B | Endpoint copilot: `POST /conversations/{id}/copilot` (SSE), `purpose='operator_copilot'` | T-069, T-047 | 2 |
| T-106 | F | Composable `useSocket` (reconnect backoff, re-subscribe, dedup pesan) | T-027, T-100 | 2 |
| T-107 | F | Inbox: tiga kolom, daftar percakapan dengan filter & pencarian, virtual scroll | T-106, T-104 | 3 |
| T-108 | F | Thread percakapan + **conversation spine** (`06-DESIGN-SYSTEM.md §5`) dengan popover biaya per giliran | T-107 | 3 |
| T-109 | F | Composer operator: canned response `/`, lampiran, catatan internal, pintasan keyboard | T-107 | 3 |
| T-110 | F | Panel konteks pengunjung: identitas, halaman, perangkat, riwayat percakapan lalu | T-107 | 2 |
| T-111 | F | Drawer copilot: draf ber-sitasi, tombol salin ke composer (tidak pernah otomatis) | T-109, T-105 | 2 |
| T-112 | F | Halaman balasan cepat (CRUD canned responses) | T-027 | 1 |
| T-113 | B/F | Presence & status diri operator di topbar (online/sibuk/pergi, batas percakapan) | T-101, T-027 | 1 |
| T-114 | I | **E2E M5**: E2E-04, 20, 21, 22, 23, 24 + Page Object `InboxPage`; skenario dua-browser untuk klaim ganda | T-107..T-111 | 3 |

**DoD M5:** Dua browser (widget + panel operator) bertukar pesan realtime. Eskalasi memunculkan
percakapan di antrian < 1 detik dengan ringkasan siap. Klaim ganda menghasilkan 409 pada yang kedua.

---

## M6 — Manajemen chatbot & versi konfigurasi

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-120 | B | CRUD chatbot, public key, domain allowlist, jam operasional, hari libur | T-006 | 2 |
| T-121 | B | Config version: draft, patch, publish (dengan 5 validasi §3.4 `04-API-CONTRACT.md`), rollback, diff | T-120 | 3 |
| T-122 | B | Preview token + penandaan percakapan pratinjau + pembersihan 24 jam | T-121 | 1 |
| T-123 | B | Trigger proaktif CRUD | T-120 | 1 |
| T-124 | F | Halaman daftar chatbot + wizard pembuatan | T-027, T-120 | 2 |
| T-125 | F | Tab Tampilan: form + pratinjau widget hidup dalam iframe, validasi kontras aksen | T-124, T-122 | 3 |
| T-126 | F | Tab Perilaku: persona, fallback, kebijakan topik, aturan eskalasi, jam operasional | T-124, T-121 | 3 |
| T-127 | F | Tab Versi: daftar versi, diff berdampingan, terbitkan, kembalikan versi | T-124, T-121 | 2 |
| T-128 | F | Tab Pemasangan: snippet embed, salin, panduan verifikasi domain | T-124 | 1 |
| T-129 | I | **E2E M6**: E2E-40, 41, 43 | T-125..T-127 | 2 |

**DoD M6:** Mengubah warna aksen memantul ke pratinjau tanpa reload. Terbitkan versi baru →
percakapan baru memakai config baru, percakapan lama tetap tercatat memakai config lama.
Publish dengan aksen kontras rendah ditolak dengan pesan yang jelas.

---

## M7 — Uji coba (playground) & evaluasi

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-140 | A | Mode trace penuh pada `/internal/agent/run` (`options.includeTrace`), event `trace` per node | T-067 | 2 |
| T-141 | A | Runner eval: eksekusi batch, metrik `05-AGENT-RAG.md §7.1`, LLM judge, progres SSE | T-140 | 3 |
| T-142 | B | Endpoint playground: sesi, kirim pesan (SSE + trace), bandingkan dua config | T-140, T-121 | 3 |
| T-143 | B | Endpoint eval: dataset CRUD, import CSV, jalankan, hasil, ekspor, bandingkan run | T-141 | 3 |
| T-144 | F | Halaman uji coba: panel config kiri, chat kanan, tab Jejak dengan tabel retrieval & rincian biaya | T-142, T-027 | 3 |
| T-145 | F | Mode banding: dua kolom jawaban dari config A vs B untuk prompt yang sama | T-144 | 2 |
| T-146 | F | Halaman dataset eval + panduan pembuatan dataset minimum (`05-AGENT-RAG.md §7.2`) | T-143 | 3 |
| T-147 | F | Halaman hasil eval: metrik agregat, tabel per item, diff terhadap run sebelumnya | T-146 | 3 |
| T-148 | I | **E2E M7**: E2E-50, 51, 52 + Page Object `PlaygroundPage` | T-144..T-147 | 2 |

**DoD M7:** Menjalankan eval 50 item menghasilkan skor per metrik, biaya total tercatat, dan
perbandingan dengan run sebelumnya menampilkan delta. Tab Jejak memperlihatkan skor retrieval nyata.

---

## M8 — Analitik, biaya, dan celah pengetahuan

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-160 | B | Job rollup `usage_daily` (harian + rollup ulang H-1) | T-070 | 2 |
| T-161 | B | Endpoint analitik: overview, timeseries, costs (groupBy), percakapan termahal, performa KB | T-160 | 3 |
| T-162 | B | Endpoint anggaran: CRUD, pemakaian berjalan + proyeksi akhir periode | T-071 | 2 |
| T-163 | B | Endpoint celah pengetahuan: daftar, draf artikel via LLM, ubah status | T-072 | 2 |
| T-164 | F | Dashboard: kartu metrik, grafik biaya harian per model, tabel percakapan termahal | T-161 | 3 |
| T-165 | F | Halaman biaya: filter periode, grup by, drill-down ke `llm_calls` per percakapan | T-164 | 3 |
| T-166 | F | Halaman anggaran: atur batas, ambang peringatan, aksi; tampilkan proyeksi | T-162 | 2 |
| T-167 | F | Halaman celah pengetahuan: klaster, contoh pertanyaan, tombol buat draf artikel | T-163, T-049 | 2 |
| T-168 | F | Komponen `MoneyText` & `TokenText` dengan konversi IDR dan tabular figures | T-010 | 1 |
| T-169 | I | **E2E M8**: E2E-66, 67, 68 — verifikasi angka layar terhadap API `/usage`, bukan terhadap angka yang ditulis test | T-164..T-166 | 2 |

**DoD M8:** Dashboard menampilkan biaya nyata dari data seed dan trafik uji. Menetapkan anggaran
$1 dengan aksi `block` lalu melewatinya membuat percakapan baru langsung `queued`.

---

## M9 — Integrasi, kualitas, dan rilis

| ID | Jalur | Task | Dep | Est |
|----|-------|------|-----|-----|
| T-180 | B | API key: CRUD, hashing, scope, rate limit per key | T-021 | 2 |
| T-181 | B | API publik `/api/public/v1/*` | T-180 | 2 |
| T-182 | B | Webhook: CRUD, pengiriman dengan HMAC, retry berjenjang, nonaktif otomatis, halaman deliveries | T-022 | 3 |
| T-183 | B | Job retensi & ekspor data (arsip ke S3, hapus sesuai kebijakan workspace) | T-160 | 2 |
| T-184 | F | Halaman API key, webhook, pengaturan workspace (zona waktu, kurs, retensi) | T-180, T-182 | 2 |
| T-185 | I | OpenTelemetry di kedua service, korelasi `trace_id`, Sentry, dashboard Grafana dasar | T-067, T-070 | 3 |
| T-186 | I | **E2E M9**: skenario sisa (E2E-06, 08, 09, 10, 25, 26, 27, 34, 35, 42, 44, 64, 65, 70) + suite nightly 3 browser & viewport mobile + `e2e:live` terhadap staging dengan pagu biaya | M5..M8 | 3 |
| T-186a | I | Kebijakan flaky operasional: retry 1×, pelaporan flaky, label `@quarantine`, pembuatan isu otomatis, lint anti-`test.skip` tanpa isu | T-011a | 1 |
| T-187 | I | Uji beban k6: 50 percakapan bersamaan, verifikasi p95 SSE dan WS | T-186 | 2 |
| T-188 | I | Dockerfile produksi + `docker-compose.prod.yml` + konfigurasi Nginx (SSE, WS, CORS) | M0 | 2 |
| T-189 | I | Runbook operasional, panduan onboarding workspace, dokumentasi API publik (OpenAPI) | Semua | 3 |
| T-190 | I | Audit keamanan internal terhadap daftar `09-SECURITY-OPS.md §8` | Semua | 2 |

**DoD M9:** Sistem berjalan di lingkungan staging dengan TLS, monitoring aktif, E2E hijau,
dan uji beban memenuhi target p95 di `01-PRD.md §6`.

---

## 2. Urutan kerja yang disarankan untuk beberapa agent

```
Minggu 1   │ M0 seluruhnya (1 agent infra + 1 agent backend, paralel setelah T-004)
Minggu 2–3 │ M1  (B: T-020..T-025 · F: T-026..T-029) — paralel penuh setelah T-021
           │ A : mulai T-040, T-042 (tidak bergantung M1)
Minggu 4–5 │ M2  (A: T-041..T-047 · B: T-045..T-048 · F: T-049..T-051)
Minggu 6–7 │ M3  (A: T-060..T-068 · B: T-069..T-072)
           │ W : mulai T-080 paralel
Minggu 8–9 │ M4  (W penuh · B: T-081..T-083, T-092)
Minggu 10–11│ M5 (B: T-100..T-105 · F: T-106..T-113)
Minggu 12  │ M6
Minggu 13–14│ M7
Minggu 15  │ M8
Minggu 16  │ M9
```

Jalur kritis: **T-004 → T-007 → T-070 → T-102 → T-107**. Task di jalur ini tidak boleh menunggu.

## 3. Definition of Done universal

Sebuah task selesai hanya jika semuanya benar:

1. `pnpm typecheck` bersih (0 error, tidak ada `@ts-ignore` baru tanpa komentar alasan).
2. `pnpm lint` bersih.
3. Test unit untuk logika baru; test integrasi untuk endpoint baru.
4. Untuk Python: `ruff check`, `ruff format --check`, `mypy`, `pytest` bersih.
5. Migrasi (jika ada) jalan dari database kosong.
6. Endpoint baru terdaftar di `04-API-CONTRACT.md` — kalau berbeda, dokumen diperbarui di PR yang sama.
7. UI baru lulus daftar periksa `06-DESIGN-SYSTEM.md §11`.
8. Tidak ada rahasia, URL produksi, atau data pribadi di kode/komit.
9. Tidak ada `console.log` / `print()` yang tertinggal.
10. Commit message Conventional Commits dengan ID task, tanpa trailer co-author.
11. Kalau task mengubah alur yang dilindungi skenario E2E, skenario itu diperbarui di PR yang sama
    dan tetap hijau. Skenario yang di-`skip` tanpa isu tertaut membuat PR ditolak.

## 4. Test yang wajib ada di akhir setiap milestone

| Milestone | Test wajib |
|-----------|-----------|
| M0 | migrasi control & tenant dari nol; provisioning berhasil dan gagal-lalu-rollback; seed idempoten |
| M1 | 9 poin tenancy `03-DATABASE.md §12`; matriks permission (tiap role × tiap endpoint sensitif) |
| M2 | chunking (tabel/kode/heading); idempotensi ingestion; retrieval mengembalikan dokumen yang benar untuk 10 query fixture |
| M3 | jawaban ber-sitasi; fallback saat KB kosong; `llm_calls` terisi lengkap; biaya cocok dengan perhitungan manual |
| M4 | daftar periksa widget `07-WIDGET.md §11` |
| M5 | klaim ganda 409; pesan realtime dua arah; reconnect WS |
| M6 | publish menolak config tidak valid; percakapan lama tetap memakai config lama |
| M7 | eval run menghasilkan metrik; trace lengkap tiap node |
| M8 | rollup akurat vs `llm_calls`; budget block bekerja |
| M9 | seluruh katalog E2E hijau di 3 browser; beban 50 percakapan bersamaan |

Selain itu, setiap milestone punya **porsi skenario E2E** yang harus hijau sebelum milestone
dinyatakan selesai — pemetaannya di `01-PRD.md §9.7`. Milestone dengan seluruh task ditandai
selesai tapi porsi E2E-nya merah **belum selesai**.

## 5. Risiko jadwal & rencana pemangkasan

Kalau waktu menipis, pangkas dengan urutan ini (dari yang paling aman dipangkas):

1. Mode banding config A/B di playground (T-145).
2. Trigger proaktif (T-090, T-123).
3. Custom role — cukup 6 role sistem (bagian dari T-028).
4. Crawl sitemap — cukup URL tunggal (bagian dari T-043).
5. API publik & webhook (T-180..T-182).
6. Copilot operator (T-105, T-111).

**Yang tidak boleh dipangkas dengan alasan apa pun:** verifikasi groundedness (T-065),
pencatatan `llm_calls` (T-070), isolasi tenant (T-030), guard origin widget (T-082),
mekanisme eskalasi (T-102), dan **seluruh skenario E2E berprioritas P0**. Memangkas E2E P0 terasa
seperti menghemat waktu di minggu berjalan dan selalu menagihnya kembali dengan bunga di
minggu integrasi. Memangkas salah satunya menghasilkan produk yang berbahaya,
bukan produk yang lebih kecil.
