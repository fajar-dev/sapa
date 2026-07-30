# 02 — Arsitektur Sistem

## 1. Diagram komponen

```
                    ┌──────────────────────────────┐
  Situs pelanggan   │  <script src=".../sapa.js">  │
  (domain klien)    │   Shadow DOM · Vue 3 · IIFE  │
                    └───────┬──────────────┬───────┘
                            │ HTTPS/SSE    │ WSS
                            ▼              ▼
┌────────────────────────────────────────────────────────────────┐
│  apps/web  —  Nuxt 4 (SSR) + Nitro                             │
│  ┌──────────────┐ ┌───────────────┐ ┌────────────────────────┐ │
│  │ Admin SPA/SSR│ │ /api/v1 (adm) │ │ /api/widget/v1 (public)│ │
│  └──────────────┘ └───────────────┘ └────────────────────────┘ │
│  ┌──────────────────────────┐  ┌──────────────────────────┐    │
│  │ WebSocket hub (crossws)  │  │ BullMQ producers         │    │
│  └──────────────────────────┘  └──────────────────────────┘    │
└──────┬───────────────┬───────────────────┬─────────────────────┘
       │ SQL           │ Redis             │ HTTP + SSE (internal)
       ▼               ▼                   ▼
┌──────────────────────┐
│      PgBouncer       │  mode transaction
│  (wajib di produksi) │
└──────────┬───────────┘
           ▼
┌─────────────────────────────┐
│ PostgreSQL 17 + pgvector    │
│                             │
│  sapa_control   ← identitas, keanggotaan, routing, harga model
│  sapa_ws_a1b2   ← tenant 1  (chatbots, KB, percakapan, biaya)
│  sapa_ws_c3d4   ← tenant 2
│  sapa_ws_e5f6   ← tenant 3  … satu database per workspace
└─────────────────────────────┘
                  ┌───────────┐   ┌─────────────────────────────────┐
                  │  Redis 7  │   │ services/agent — FastAPI        │
                  │ pubsub    │   │ ┌─────────────────────────────┐ │
│             │  │ queue     │   │ │ Google ADK 2.0 Runner       │ │
│             │  │ cache     │   │ │  root → guard → understand  │ │
└─────────────┘  └─────┬─────┘   │ │  → retrieve → answer → verify│ │
       ▲               │         │ └─────────────────────────────┘ │
       │               │         │ ┌─────────────────────────────┐ │
       │               │         │ │ Ingestion worker (ARQ)      │ │
       │               │         │ └─────────────────────────────┘ │
       └───────────────┴─────────┴──────────────┬──────────────────┘
                                                │ HTTPS
                                                ▼
                              ┌────────────────────────────────┐
                              │ Gemini API (google-genai SDK)  │
                              │  generateContent · embedContent│
                              └────────────────────────────────┘
       ┌──────────────┐
       │ MinIO (S3)   │  lampiran, file KB mentah, ekspor
       └──────────────┘
```

## 2. Tanggung jawab tiap service

### 2.1 `apps/web` (Nuxt 4 + Nitro) — **satu-satunya yang menulis ke DB dari sisi aplikasi**
- Render panel admin (SSR untuk halaman awal, client-side setelahnya).
- Semua endpoint HTTP publik & admin.
- AuthN/AuthZ, session, RBAC enforcement.
- WebSocket hub untuk realtime (operator ↔ pengunjung ↔ notifikasi).
- Menulis pesan, percakapan, event, dan hasil ingestion ke Postgres.
- Memproduksi job ke BullMQ.
- **Tidak pernah** memanggil Gemini langsung. Semua LLM lewat `services/agent`.

Alasan aturan terakhir: satu titik pencatatan token/biaya, satu tempat guardrail, satu tempat
konfigurasi model. Kalau Nitro boleh memanggil Gemini "sekali-sekali", pencatatan biaya bocor.

### 2.2 `services/agent` (FastAPI + ADK 2.0) — **stateless terhadap chat, punya akses baca DB**
- Menjalankan graph agent ADK dan men-stream hasil sebagai SSE.
- Melakukan embedding & retrieval hybrid (baca `kb_chunks` langsung lewat SQLAlchemy Core, read-only).
- Menjalankan pipeline ingestion (parse → chunk → embed) sebagai worker.
- Menjalankan playground run & eval run.
- Mengembalikan telemetri lengkap (token, biaya, langkah) di akhir stream; **`apps/web` yang menyimpannya.**
- Akses DB dibatasi role Postgres `sapa_agent` yang hanya `SELECT` pada tabel KB & config, plus
  `INSERT/DELETE` pada `kb_chunks` saat ingestion. Hak baca ke `messages`, `visitors`,
  `conversations`, dan `users` memang tidak diberikan di setiap database tenant.
  (Ringkasan riwayat percakapan dikirim `apps/web` di body request, bukan dibaca sendiri.)
- Melakukan resolusi tenant sendiri: baca `tenant_databases` di control plane, lalu buka pool
  kecil ke database tenant yang dituju. Detail di `03-DATABASE.md §7.1`.

### 2.3 `apps/widget` (Vite → IIFE)
- Bundle mandiri yang di-host di CDN/`apps/web/public/embed/`.
- Menyuntikkan Shadow DOM ke halaman host.
- Tidak punya dependensi ke kode admin.

## 3. Alur data kunci

### 3.1 Pengunjung mengirim pesan (jalur panas)

```
widget ──POST /api/widget/v1/conversations/{id}/messages──▶ Nitro
  Nitro:
    1. verifikasi visitor JWT + rate limit (Redis)
    2. INSERT messages (role='visitor')
    3. broadcast WS ke operator yang memantau
    4. cek budget guard workspace
    5. jika mode != 'bot' → selesai (operator yang balas)
    6. ambil config version aktif + ringkasan riwayat
    7. POST /internal/agent/run (SSE) ke services/agent
         ├─ stream chunk teks ──▶ relay SSE ke widget
         │                    └─▶ broadcast WS ke operator (live preview)
         └─ event akhir: {answer, citations, usage[], decision}
    8. INSERT messages (role='assistant') + message_citations
    9. INSERT llm_calls (satu baris per panggilan model)
   10. UPDATE conversations (token & cost akumulatif, last_activity_at)
   11. jika decision.escalate → set mode='queued', emit event, notifikasi operator
```

**Aturan mutlak:** langkah 8–10 dieksekusi dalam satu transaksi Postgres. Kalau stream terputus di
tengah, simpan pesan parsial dengan `messages.status='interrupted'` beserta usage yang sudah diterima.

### 3.2 Ingestion dokumen

```
admin upload ──▶ Nitro simpan ke S3 + INSERT kb_documents(status='queued')
             ──▶ BullMQ job 'kb.ingest'
                   ▼
   worker (services/agent) tarik job lewat Redis:
     parse (tipe file) → normalisasi markdown → chunk → embed batch
       → INSERT kb_chunks (embedding, tsv, metadata)
       → PATCH /internal/documents/{id}/status ke Nitro
             ▼
   Nitro update status, broadcast WS ke halaman KB
```

Worker Python mengonsumsi BullMQ? **Tidak.** Dua bahasa, dua library queue = sumber bug.
Keputusan: **Nitro menaruh job di Redis Stream** (`sapa:jobs:ingest`) dengan format JSON sederhana,
dan worker Python membaca stream itu dengan consumer group. BullMQ hanya dipakai untuk job internal
TypeScript (kirim email, rollup harian, retensi). Spesifikasi format stream ada di `04-API-CONTRACT.md §7`.

### 3.3 Handoff bot → operator

```
agent decision.escalate=true (atau visitor klik tombol)
  → conversations.mode = 'queued', queued_at = now()
  → INSERT conversation_events(type='escalated', reason=...)
  → services/agent dipanggil sekali lagi dengan purpose='handoff_summary'
      (model flash-lite, output ≤ 80 kata + daftar poin)
  → simpan ke conversations.handoff_summary
  → publish Redis: workspace:{id}:queue  → WS ke semua operator online
  → auto-assign jika kebijakan workspace = 'round_robin' dan ada operator idle
```

### 3.4 Resolusi tenant pada setiap permintaan

Setiap permintaan melewati urutan yang sama sebelum menyentuh data operasional:

```
permintaan masuk
  1. identifikasi aktor  → sesi (admin) | visitor JWT (widget) | API key (integrasi)
                           semuanya dibaca dari CONTROL PLANE
  2. tentukan workspace  → sessions.workspace_id
                           | chatbot_directory[publicKey].workspace_id
                           | api_keys.workspace_id
  3. otorisasi           → workspace_members + roles (control plane)
  4. gerbang tenant      → tenant_databases: is_ready? schema_version cukup?
                           tidak → 423 TENANT_UNAVAILABLE / 503 TENANT_MIGRATION_PENDING
  5. ambil koneksi       → getTenantDb(workspaceId) dari cache pool LRU
  6. jalankan handler    → semua repository menerima `db` sebagai parameter pertama
```

Langkah 1–4 memakai control plane dan **selalu** di-cache di Redis (60 detik) supaya tidak
menambah satu round-trip database pada setiap permintaan. Cache di-invalidasi langsung saat
provisioning, suspend, pencabutan akses, atau migrasi selesai.

Untuk widget, langkah 2 adalah alasan `chatbot_directory` ada: permintaan `bootstrap` hanya
membawa `publicKey`, dan pemeriksaan origin harus terjadi sebelum database tenant mana pun dibuka.

## 4. Model realtime

**Transport:** WebSocket tunggal per klien, di `wss://<host>/ws`. Autentikasi lewat query param
token berumur pendek yang ditukar dari sesi (jangan kirim cookie sesi ke WS di cross-origin).

**Kanal (topic):**

| Topic | Subscriber | Isi |
|-------|-----------|-----|
| `conv:{conversationId}` | Pengunjung terkait + operator yang membuka | `message.created`, `message.delta`, `typing`, `mode.changed`, `operator.joined` |
| `ws:{workspaceId}:queue` | Semua operator online | `conversation.queued`, `conversation.assigned`, `conversation.closed` |
| `ws:{workspaceId}:presence` | Semua operator | `operator.online/offline/busy` |
| `ws:{workspaceId}:kb` | Halaman KB terbuka | `document.status_changed` |
| `user:{userId}` | Satu user | notifikasi personal |

**Skala horizontal:** setiap instance Nitro subscribe ke Redis pub/sub channel yang sama dan
me-relay ke koneksi WS lokalnya. Tidak ada sticky session yang diperlukan.

**Presence:** Redis key `presence:{workspaceId}:{userId}` dengan TTL 45 detik, di-refresh heartbeat
tiap 20 detik dari klien. Operator dianggap offline kalau key hilang.

**Typing indicator:** hanya lewat Redis pub/sub, tidak pernah masuk Postgres.

**Fallback:** kalau WebSocket gagal 3x, widget turun ke long-polling `GET /api/widget/v1/conversations/{id}/events?since=`.
Streaming jawaban bot TETAP lewat SSE (bukan WS) agar sederhana dan tahan proxy.

## 5. Monorepo & build

```jsonc
// pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

Turborepo pipeline:
```jsonc
{
  "tasks": {
    "build":     { "dependsOn": ["^build"], "outputs": [".output/**", "dist/**"] },
    "typecheck": { "dependsOn": ["^build"] },
    "lint":      {},
    "test":      { "dependsOn": ["^build"] },
    "db:generate": { "cache": false },
    "db:migrate":  { "cache": false }
  }
}
```

`services/agent` di luar pnpm workspace (Python). Dikelola `uv` dengan `pyproject.toml`.
Skrip root menjembatani: `pnpm agent:dev`, `pnpm agent:test`, `pnpm agent:lint`.

**Sumber kebenaran skema:** `packages/db`, dengan dua set terpisah yang tidak boleh tercampur —
`src/schema/control/` dan `src/schema/tenant/`, masing-masing dengan folder migrasinya sendiri
(`migrations/control/`, `migrations/tenant/`). Service Python TIDAK mendefinisikan model ORM sendiri;
ia membaca lewat SQL eksplisit + `sqlalchemy.Table` yang di-reflect saat startup, dan sebuah test
kontrak (`test_schema_contract.py`) memverifikasi kolom yang dipakai memang ada.

## 6. Struktur direktori detail

```
apps/web/
├─ app/
│  ├─ layouts/            default.vue, auth.vue, blank.vue
│  ├─ pages/
│  │  ├─ index.vue                     → redirect ke /inbox
│  │  ├─ login.vue, forgot-password.vue
│  │  ├─ inbox/[[id]].vue              → konsol operator
│  │  ├─ knowledge/index.vue, [id].vue, gaps.vue
│  │  ├─ playground/index.vue, evals/[id].vue
│  │  ├─ chatbots/index.vue, [id]/appearance.vue, [id]/behavior.vue,
│  │  │   [id]/versions.vue, [id]/install.vue
│  │  ├─ analytics/index.vue, costs.vue, conversations.vue
│  │  └─ settings/team.vue, roles.vue, api-keys.vue, webhooks.vue,
│  │      audit.vue, workspace.vue
│  ├─ components/
│  │  ├─ ui/              ← shadcn-vue (generated, jangan diedit manual)
│  │  ├─ inbox/           ConversationList, MessageThread, ComposerBox, VisitorPanel,
│  │  │                     HandoffSummary, CopilotDrawer, CannedResponseMenu
│  │  ├─ kb/              DocumentTable, DocumentEditor, IngestStatusBadge, ChunkInspector
│  │  ├─ playground/      ConfigEditor, TraceInspector, RetrievalTable, VersionDiff, EvalRunTable
│  │  ├─ chatbot/         AppearanceForm, WidgetPreview, InstallSnippet, BusinessHoursEditor
│  │  ├─ analytics/       CostChart, MetricCard, ConversationCostTable
│  │  └─ common/          PageHeader, DataTable, EmptyState, ConfirmDialog, MoneyText, TokenText
│  ├─ composables/        useSocket, useConversation, useAuth, usePermissions, useToast
│  ├─ middleware/         auth.global.ts, permission.ts
│  └─ assets/css/tailwind.css
├─ server/
│  ├─ api/
│  │  ├─ v1/…             endpoint admin
│  │  ├─ widget/v1/…      endpoint publik widget
│  │  └─ internal/…       callback dari services/agent (dilindungi HMAC)
│  ├─ routes/ws.ts        handler WebSocket
│  ├─ middleware/         auth, rate-limit, tenant, request-id
│  ├─ services/           conversation, kb, chatbot, billing, usage, audit, agentClient
│  ├─ repositories/       satu file per agregat, SEMUA menerima workspaceId
│  ├─ jobs/               bullmq workers
│  └─ utils/              hmac, cursor, sse, redaction
└─ nuxt.config.ts

services/agent/
├─ sapa_agent/
│  ├─ main.py                 FastAPI app
│  ├─ api/                    routes: run, playground, embed, ingest, eval, health
│  ├─ agents/
│  │  ├─ root.py              graph workflow ADK
│  │  ├─ guardrail.py
│  │  ├─ query_understanding.py
│  │  ├─ retrieval.py
│  │  ├─ answer.py
│  │  └─ verifier.py
│  ├─ tools/                  search_knowledge, request_human_handoff, dst
│  ├─ rag/                    chunking, embedding, hybrid_search, rerank, fusion
│  ├─ ingestion/              parsers/, pipeline.py, worker.py
│  ├─ eval/                   runner.py, metrics.py
│  ├─ llm/                    client.py, usage.py, pricing.py, cache.py
│  ├─ db/                     engine.py, queries.py
│  └─ config.py               pydantic-settings
├─ seeds/model_pricing.yaml
├─ tests/
└─ pyproject.toml
```

## 7. Keputusan arsitektur yang dicatat (ADR ringkas)

**ADR-001 — ADK Python terpisah, bukan ADK TypeScript di Nitro.**
Konsekuensi: satu hop HTTP tambahan (~5–15 ms internal), dua toolchain. Diterima demi kematangan
runtime GA dan ekosistem parsing dokumen Python yang jauh lebih baik.

**ADR-002 — SSE untuk streaming jawaban, WebSocket untuk sisanya.**
SSE lolos proxy korporat lebih andal, punya reconnect bawaan, dan sederhana untuk relay.
WebSocket dipakai untuk hal yang dua arah dan sering (typing, presence, antrian).

**ADR-003 — Retrieval hybrid, bukan vektor saja.**
Dokumentasi teknis penuh istilah eksak (nama paket, kode error, nomor produk) yang buruk di
pencarian semantik murni. Kombinasi `pgvector` + `tsvector` bahasa Indonesia + fusi RRF.

**ADR-004 — pgvector di dalam Postgres, tanpa vector DB terpisah.**
Pada skala target, pgvector dengan HNSW cukup, dan menghapus satu sistem yang harus dijaga
konsistensinya. Batas: kalau `kb_chunks` > 5 juta baris pada satu tenant, evaluasi ulang.

**ADR-007 — Satu database PostgreSQL per tenant, bukan satu database bersama.**
Isolasi menjadi properti infrastruktur, bukan hasil disiplin menulis `WHERE workspace_id = …`.
Index HNSW per tenant jadi kecil sehingga retrieval lebih akurat dan murah; backup, restore, dan
penghapusan data bisa dilakukan per pelanggan; tetangga berisik tidak mengunci tabel tenant lain.
Harga yang dibayar: migrasi harus diorkestrasi ke N database, jumlah koneksi harus dikelola lewat
PgBouncer, dan analitik lintas tenant butuh rollup terpisah. Batas kapasitas desain ini ±200
database per instance PostgreSQL; `tenant_databases.host` sudah menyiapkan jalan untuk sharding.
Rincian lengkap di `03-DATABASE.md`.

**ADR-008 — Identitas dan routing tinggal di control plane.**
`users`, `sessions`, `roles`, `workspace_members`, `api_keys`, dan `chatbot_directory` berada di
database bersama karena semuanya dibutuhkan **sebelum** kita tahu tenant mana yang harus dibuka
(login, verifikasi API key, resolusi `publicKey` widget). Konsekuensinya tidak ada foreign key
lintas database untuk kolom seperti `conversations.assigned_to` — integritas dijaga aplikasi,
dan penggabungan nama pengguna dilakukan lewat helper batch, bukan join SQL.

**ADR-005 — Konfigurasi chatbot bersifat versioned & immutable.**
Draft di `chatbot_configs` dengan `status='draft'`; publish membuat baris baru `status='published'`.
Percakapan menyimpan `config_version_id` yang dipakai — sehingga analitik bisa membandingkan versi.

**ADR-006 — Biaya dihitung di sisi kita, bukan dari billing Google.**
`llm_calls` menyimpan token dari `usage_metadata` respons + harga dari `model_pricing` pada saat itu
(`price_snapshot`), sehingga tagihan historis tidak berubah ketika harga model berubah.

## 8. Variabel lingkungan

`.env.example` (root) — semua wajib ada, tanpa nilai default rahasia.

```bash
# ── Umum ──────────────────────────────────────────────
NODE_ENV=development
APP_URL=http://localhost:3000
WIDGET_CDN_URL=http://localhost:3000/embed
LOG_LEVEL=info

# ── Database: control plane ───────────────────────────
CONTROL_DATABASE_URL=postgresql://sapa_app:***@localhost:6432/sapa_control
CONTROL_DATABASE_URL_AGENT=postgresql://sapa_agent:***@localhost:6432/sapa_control
CONTROL_POOL_MAX=10

# ── Database: tenant (DSN dirakit saat runtime dari tenant_databases) ──
TENANT_DB_USER=sapa_app
TENANT_DB_PASSWORD=
TENANT_DB_USER_AGENT=sapa_agent
TENANT_DB_PASSWORD_AGENT=
TENANT_DB_DEFAULT_HOST=localhost
TENANT_DB_DEFAULT_PORT=6432          # port PgBouncer
TENANT_POOL_MAX=4                    # koneksi per pool tenant
TENANT_POOL_CACHE_SIZE=50            # jumlah pool tenant yang di-cache (LRU)
TENANT_POOL_IDLE_MS=300000           # tutup pool yang menganggur 5 menit
TENANT_DSN_CACHE_TTL_MS=60000

# ── Provisioning (hanya dipakai job, bukan proses web) ─
MAINTENANCE_DATABASE_URL=postgresql://sapa_owner:***@localhost:5432/postgres  # LANGSUNG, bukan lewat PgBouncer
PROVISION_CLUSTER_LABEL=primary
PROVISION_MAX_CONCURRENCY=3

# ── Redis ─────────────────────────────────────────────
REDIS_URL=redis://localhost:6379/0

# ── Objek storage ─────────────────────────────────────
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_BUCKET=sapa
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_FORCE_PATH_STYLE=true

# ── Sesi & keamanan ───────────────────────────────────
SESSION_SECRET=                 # ≥ 32 byte acak
VISITOR_JWT_SECRET=             # ≥ 32 byte acak, berbeda dari SESSION_SECRET
INTERNAL_HMAC_SECRET=           # untuk web ↔ agent
ENCRYPTION_KEY=                 # AES-256-GCM untuk kolom terenkripsi (API key pihak ketiga)
TRUSTED_PROXY_IPS=

# ── Service AI ────────────────────────────────────────
AGENT_SERVICE_URL=http://localhost:8080
AGENT_SERVICE_TIMEOUT_MS=60000

# ── Gemini ────────────────────────────────────────────
GOOGLE_API_KEY=                        # jalur Gemini Developer API
GOOGLE_GENAI_USE_VERTEXAI=false        # true untuk Vertex AI
GOOGLE_CLOUD_PROJECT=
GOOGLE_CLOUD_LOCATION=asia-southeast1

# ── Email ─────────────────────────────────────────────
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
MAIL_FROM="Sapa <no-reply@example.com>"

# ── Observability ─────────────────────────────────────
OTEL_EXPORTER_OTLP_ENDPOINT=
SENTRY_DSN=
```

Validasi env memakai Zod (`packages/shared/src/env.ts`) di sisi TS dan `pydantic-settings` di sisi
Python. Aplikasi HARUS gagal start kalau env wajib hilang — bukan berjalan dengan nilai kosong.

## 9. Lingkungan pengembangan

`infra/compose/docker-compose.dev.yml` menyediakan: `postgres` (image `pgvector/pgvector:pg17`),
`redis`, `minio`, `mailpit`. Aplikasi dijalankan di host (bukan container) agar HMR cepat.

Perintah bootstrap yang HARUS berhasil di mesin bersih:
```bash
pnpm install
docker compose -f infra/compose/docker-compose.dev.yml up -d
pnpm db:migrate:control     # buat & migrasi sapa_control
pnpm db:seed:control        # role sistem, harga model, 2 user demo
pnpm db:provision:demo      # buat 2 database tenant demo + migrasi + seed isi
pnpm db:status              # verifikasi semua tenant pada versi terbaru
cd services/agent && uv sync && cd -
pnpm dev                # menjalankan apps/web + apps/widget + services/agent bersamaan
```

Seed HARUS membuat **dua** workspace demo, masing-masing dengan database sendiri:
- `demo` — 1 owner (`owner@demo.local` / `Password123!`), 1 operator, 1 chatbot dengan config
  published, 10 dokumen KB terindeks, 5 percakapan contoh dengan biaya.
- `kedua` — data berbeda dan lebih sedikit, dipakai untuk menguji isolasi tenant secara manual
  maupun otomatis.

Dua workspace adalah keharusan, bukan kemewahan: tanpa itu, bug routing koneksi tidak akan
terlihat sampai produksi. Tanpa seed yang benar, agent frontend tidak bisa mengerjakan UI.

## 10. Strategi deployment (produksi)

- Semua service dikemas jadi image Docker. `apps/web` memakai output Nitro `node-server`.
- Reverse proxy Nginx: TLS, HTTP/2, `proxy_buffering off` untuk lokasi `/api/widget/v1/*/stream`
  dan `/ws` (kalau tidak, SSE tertahan di buffer).
- Header wajib di Nginx untuk endpoint widget: CORS dinamis berdasarkan allowlist domain
  (dievaluasi di Nitro, Nginx hanya meneruskan `Origin`).
- Minimal 2 replika `apps/web` di belakang load balancer; `services/agent` 2 replika + 1 worker ingestion.
- **PgBouncer wajib** di depan PostgreSQL, mode `transaction`. Tanpa itu, jumlah koneksi dari
  pool per tenant melampaui `max_connections`. Klien `postgres.js` dikonfigurasi `prepare: false`.
- Migrasi dijalankan sebagai job terpisah sebelum rollout, bukan di entrypoint aplikasi, dan
  berurutan: `db:migrate:control` → `db:migrate:tenants` → gerbang `db:status` harus hijau →
  baru rollout aplikasi. Deploy yang melewati gerbang ini akan membuat aplikasi baru menulis ke
  skema tenant lama.
- Job provisioning memakai koneksi **langsung** ke PostgreSQL (bukan lewat PgBouncer), karena
  `CREATE DATABASE` tidak bisa berjalan di mode transaksi.
- Healthcheck: `GET /api/health` (web) dan `GET /health` (agent) mengembalikan status DB, Redis,
  dan konektivitas Gemini (dengan cache 30 detik agar tidak membakar kuota).
