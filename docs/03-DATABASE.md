# 03 — Skema Database (model *database-per-tenant*)

PostgreSQL 17. **Setiap workspace punya database sendiri.** Tidak ada tabel operasional yang
dibagi antar tenant. DDL di bawah bersifat normatif — nama tabel dan kolom harus persis.

## 0. Konvensi

- Primary key: `uuid` v7 (urut waktu), dibangkitkan aplikasi lewat `packages/shared/src/id.ts`.
- Waktu: `timestamptz`, disimpan UTC. `created_at` dan `updated_at` wajib di semua tabel.
- Soft delete hanya pada `kb_documents`, `users`, `conversations` memakai `deleted_at`.
- Uang: `numeric(14,6)` USD. Jangan pernah float.
- Enum: tipe enum PostgreSQL asli.
- **Tidak ada kolom `workspace_id` di tabel tenant.** Isolasi bersifat fisik — kolom itu jadi
  mubazir dan justru menyesatkan. Kalau Anda menemukan `workspace_id` di skema tenant, itu bug.

---

## 1. Dua lapis database

```
┌──────────────────────────────────────────────────────────────┐
│  CONTROL PLANE  —  database "sapa_control"                   │
│                                                              │
│  Identitas & routing. Dibaca sebelum tenant mana pun dibuka. │
│  · users, sessions, roles, workspace_members, invitations     │
│  · workspaces, tenant_databases, provisioning_jobs            │
│  · chatbot_directory  (routing publicKey → tenant)            │
│  · api_keys, model_pricing, platform_usage_daily              │
│  · platform_audit_logs                                        │
└───────────────────────────┬──────────────────────────────────┘
                            │ resolve workspace → DSN
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
┌───────────────┐  ┌───────────────┐  ┌───────────────┐
│ sapa_ws_a1b2  │  │ sapa_ws_c3d4  │  │ sapa_ws_e5f6  │   … satu per workspace
│               │  │               │  │               │
│ chatbots      │  │ chatbots      │  │ chatbots      │
│ kb_*          │  │ kb_*          │  │ kb_*          │
│ conversations │  │ conversations │  │ conversations │
│ messages      │  │ messages      │  │ messages      │
│ llm_calls     │  │ llm_calls     │  │ llm_calls     │
│ eval_*        │  │ eval_*        │  │ eval_*        │
│ pgvector HNSW │  │ pgvector HNSW │  │ pgvector HNSW │
└───────────────┘  └───────────────┘  └───────────────┘
```

**Aturan pembagian.** Sebuah tabel masuk control plane hanya jika salah satu benar:
1. Dibutuhkan **sebelum** kita tahu tenant mana yang harus dibuka (login, resolusi `publicKey`,
   verifikasi API key).
2. Bersifat lintas-tenant secara alami (daftar workspace, harga model, tagihan platform).

Semua yang lain masuk database tenant. Kalau ragu: **tenant**.

### 1.1 Kenapa begini

| Aspek | Dampak |
|-------|--------|
| Isolasi | Fisik, bukan bergantung pada benar-tidaknya `WHERE workspace_id = …`. Bug query tidak bisa membocorkan data tenant lain. |
| Index vektor | HNSW per tenant jadi kecil. Recall lebih baik dan `ef_search` lebih murah dibanding satu index raksasa. |
| Backup & restore | Per tenant. Satu pelanggan minta restore, tidak menyentuh yang lain. |
| Retensi & penghapusan | `DROP DATABASE` menuntaskan hak penghapusan data secara meyakinkan. |
| Kinerja | Tetangga berisik tidak mengunci tabel tenant lain; `VACUUM` terisolasi. |
| Sharding kelak | `tenant_databases` menyimpan host/port, jadi memecah ke beberapa instance Postgres adalah perubahan konfigurasi, bukan penulisan ulang. |

### 1.2 Harga yang dibayar — akui, jangan disembunyikan

| Biaya | Mitigasi wajib |
|-------|----------------|
| Migrasi harus dijalankan ke N database | Orkestrator migrasi (§8) dengan pelacakan versi per tenant dan gerbang kesiapan |
| Tekanan jumlah koneksi | PgBouncer mode transaksi + pool LRU per tenant (§7) |
| Query lintas-tenant mustahil dengan satu SQL | Rollup platform ke control plane (§6.3) |
| Provisioning butuh 2–5 detik | Dijalankan asinkron dengan status yang terlihat di UI |
| Beban operasional naik | Skrip pemeliharaan yang mengiterasi tenant; monitoring per tenant |

**Batas kapasitas desain ini: ~200 database tenant per instance PostgreSQL.** Lewat itu,
autovacuum worker, shared buffer, dan waktu `pg_dump` mulai menyakitkan. Rencana di atas 200:
tambah instance dan arahkan tenant baru ke sana lewat `tenant_databases.host`.

---

## 2. Penamaan & bootstrap

Nama database tenant: `sapa_ws_<12 hex pertama dari workspace id>` — mis. `sapa_ws_018f3c2a91d4`.
**Jangan memakai slug workspace** dalam nama database: slug bisa diubah pengguna, nama database tidak.

Role PostgreSQL:

| Role | Hak |
|------|-----|
| `sapa_owner` | Superuser terbatas untuk provisioning: `CREATEDB`, `CREATEROLE`. Hanya dipakai job provisioning. |
| `sapa_app` | Pemilik skema tenant. `SELECT/INSERT/UPDATE/DELETE` seluruh tabel tenant + seluruh control plane. Dipakai `apps/web`. |
| `sapa_agent` | `SELECT` pada `kb_documents`, `kb_chunks`, `kb_collections`, `chatbots`, `chatbot_configs`; `INSERT/DELETE` pada `kb_chunks`; `SELECT` pada `model_pricing` di control plane. Tidak punya akses ke `messages`, `visitors`, `conversations`, `users`. |
| `sapa_ro` | `SELECT` semua — untuk analitik dan debugging manusia, tidak dipakai aplikasi. |

`infra/migrations-sql/control/0000_bootstrap.sql`:
```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
```

`infra/migrations-sql/tenant/0000_bootstrap.sql` — dijalankan pada **setiap** database tenant
saat provisioning, sebelum migrasi Drizzle:
```sql
CREATE EXTENSION IF NOT EXISTS vector;      -- pgvector >= 0.8
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gin;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
```

`infra/migrations-sql/tenant/9999_grants.sql` — dijalankan setelah migrasi tenant selesai:
```sql
GRANT USAGE ON SCHEMA public TO sapa_agent;
GRANT SELECT ON kb_documents, kb_chunks, kb_collections, chatbots, chatbot_configs TO sapa_agent;
GRANT INSERT, DELETE ON kb_chunks TO sapa_agent;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO sapa_ro;
-- Default privileges agar tabel baru dari migrasi berikutnya ikut terjaga
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO sapa_ro;
```

Verifikasi wajib di CI: skrip yang membuka koneksi sebagai `sapa_agent` ke database tenant dan
memastikan `SELECT * FROM messages` **gagal** dengan `permission denied`.

---

## 3. Enum

Didefinisikan di control plane **dan** di setiap tenant, sesuai tempat pemakaiannya.

```sql
-- ── Control plane ────────────────────────────────────────────
CREATE TYPE workspace_status    AS ENUM ('provisioning','active','suspended','pending_deletion','failed');
CREATE TYPE provision_job_status AS ENUM ('queued','running','succeeded','failed','rolled_back');
CREATE TYPE member_status       AS ENUM ('active','suspended');

-- ── Tenant ───────────────────────────────────────────────────
CREATE TYPE conversation_mode   AS ENUM ('bot','queued','human','closed');
CREATE TYPE conversation_status AS ENUM ('open','pending','resolved','spam');
CREATE TYPE message_role        AS ENUM ('visitor','assistant','operator','system');
CREATE TYPE message_status      AS ENUM ('sending','sent','interrupted','failed','retracted');
CREATE TYPE channel_type        AS ENUM ('web','api','whatsapp','telegram');
CREATE TYPE kb_source_type      AS ENUM ('manual','file','url','sitemap','faq');
CREATE TYPE kb_doc_status       AS ENUM ('draft','queued','processing','indexed','failed','archived');
CREATE TYPE config_status       AS ENUM ('draft','published','archived');
CREATE TYPE llm_purpose         AS ENUM (
  'chat_answer','query_rewrite','guardrail','verification','rerank',
  'handoff_summary','operator_copilot','kb_draft','eval_judge','playground','embedding');
CREATE TYPE budget_action       AS ENUM ('warn','degrade','block');
CREATE TYPE operator_presence   AS ENUM ('online','busy','away','offline');
CREATE TYPE ingest_job_status   AS ENUM ('queued','running','succeeded','failed','cancelled');
CREATE TYPE eval_run_status     AS ENUM ('queued','running','completed','failed');
CREATE TYPE assignment_policy   AS ENUM ('manual','round_robin','least_busy');
```

---

## 4. CONTROL PLANE — skema

Berkas Drizzle: `packages/db/src/schema/control/*.ts`.

```sql
CREATE TABLE workspaces (
  id              uuid PRIMARY KEY,
  name            text NOT NULL,
  slug            citext NOT NULL UNIQUE,
  status          workspace_status NOT NULL DEFAULT 'provisioning',
  timezone        text NOT NULL DEFAULT 'Asia/Jakarta',
  default_locale  text NOT NULL DEFAULT 'id',
  usd_idr_rate    numeric(12,2) NOT NULL DEFAULT 16000,
  retention_days  integer NOT NULL DEFAULT 365,
  settings        jsonb NOT NULL DEFAULT '{}'::jsonb,
  suspended_at    timestamptz,
  delete_after    timestamptz,          -- tenggat sebelum DROP DATABASE
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Peta workspace → database fisik. Inti dari routing.
CREATE TABLE tenant_databases (
  workspace_id     uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE RESTRICT,
  db_name          text NOT NULL UNIQUE,      -- sapa_ws_018f3c2a91d4
  host             text NOT NULL,
  port             integer NOT NULL DEFAULT 5432,
  cluster_label    text NOT NULL DEFAULT 'primary',   -- untuk sharding kelak
  schema_version   text NOT NULL DEFAULT '0000',      -- migrasi tenant terakhir yang sukses
  is_ready         boolean NOT NULL DEFAULT false,    -- false = tolak lalu lintas
  size_bytes       bigint,
  chunk_count      integer NOT NULL DEFAULT 0,
  last_migrated_at timestamptz,
  last_backup_at   timestamptz,
  last_seen_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON tenant_databases (cluster_label, is_ready);
CREATE INDEX ON tenant_databases (schema_version);

CREATE TABLE provisioning_jobs (
  id             uuid PRIMARY KEY,
  workspace_id   uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind           text NOT NULL,     -- provision | migrate | backup | suspend | restore | destroy
  status         provision_job_status NOT NULL DEFAULT 'queued',
  step           text,              -- langkah terakhir yang dikerjakan, untuk diagnosa
  steps_done     text[] NOT NULL DEFAULT '{}',
  error_message  text,
  attempts       smallint NOT NULL DEFAULT 0,
  started_at     timestamptz,
  finished_at    timestamptz,
  created_by     uuid,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON provisioning_jobs (workspace_id, created_at DESC);
CREATE INDEX ON provisioning_jobs (status, created_at) WHERE status IN ('queued','running');

CREATE TABLE users (
  id               uuid PRIMARY KEY,
  email            citext NOT NULL UNIQUE,
  name             text NOT NULL,
  avatar_url       text,
  password_hash    text,
  totp_secret_enc  bytea,
  totp_enabled     boolean NOT NULL DEFAULT false,
  last_login_at    timestamptz,
  deleted_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Role & permission tinggal di control plane karena otorisasi harus selesai
-- SEBELUM koneksi tenant dibuka.
CREATE TABLE roles (
  id            uuid PRIMARY KEY,
  workspace_id  uuid REFERENCES workspaces(id) ON DELETE CASCADE,  -- NULL = role sistem global
  key           text NOT NULL,
  name          text NOT NULL,
  description   text,
  is_system     boolean NOT NULL DEFAULT false,
  permissions   text[] NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, key)
);

CREATE TABLE workspace_members (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id       uuid NOT NULL REFERENCES roles(id),
  status        member_status NOT NULL DEFAULT 'active',
  joined_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX ON workspace_members (user_id);

CREATE TABLE invitations (
  id            uuid PRIMARY KEY,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  email         citext NOT NULL,
  role_id       uuid NOT NULL REFERENCES roles(id),
  token_hash    text NOT NULL,
  invited_by    uuid REFERENCES users(id),
  expires_at    timestamptz NOT NULL,
  accepted_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, email)
);

CREATE TABLE sessions (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id  uuid REFERENCES workspaces(id) ON DELETE CASCADE,
  token_hash    text NOT NULL UNIQUE,
  ip            inet,
  user_agent    text,
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON sessions (user_id) WHERE revoked_at IS NULL;

CREATE TABLE api_keys (
  id            uuid PRIMARY KEY,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          text NOT NULL,
  prefix        text NOT NULL,
  key_hash      text NOT NULL UNIQUE,
  scopes        text[] NOT NULL DEFAULT '{}',
  rpm_limit     integer NOT NULL DEFAULT 600,
  last_used_at  timestamptz,
  expires_at    timestamptz,
  revoked_at    timestamptz,
  created_by    uuid REFERENCES users(id),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Direktori routing widget. DIDENORMALISASI dari tabel chatbots di tenant.
-- Diperlukan karena bootstrap widget hanya membawa publicKey — kita belum tahu tenantnya.
CREATE TABLE chatbot_directory (
  public_key    text PRIMARY KEY,               -- sk_pub_…
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  chatbot_id    uuid NOT NULL,
  is_active     boolean NOT NULL DEFAULT true,
  domains       text[] NOT NULL DEFAULT '{}',   -- cerminan chatbot_domains
  synced_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON chatbot_directory (workspace_id);

CREATE TABLE model_pricing (
  id                     uuid PRIMARY KEY,
  model                  text NOT NULL,
  effective_from         date NOT NULL,
  input_per_mtok         numeric(10,4) NOT NULL,
  output_per_mtok        numeric(10,4) NOT NULL,
  cached_input_per_mtok  numeric(10,4),
  long_context_threshold integer,
  long_input_per_mtok    numeric(10,4),
  long_output_per_mtok   numeric(10,4),
  retires_on             date,
  notes                  text,
  UNIQUE (model, effective_from)
);

-- Ringkasan pemakaian lintas tenant, didorong dari tiap tenant oleh job harian.
CREATE TABLE platform_usage_daily (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  date          date NOT NULL,
  model         text NOT NULL,
  call_count    integer NOT NULL DEFAULT 0,
  input_tokens  bigint NOT NULL DEFAULT 0,
  output_tokens bigint NOT NULL DEFAULT 0,
  cost_usd      numeric(14,6) NOT NULL DEFAULT 0,
  conversations integer NOT NULL DEFAULT 0,
  synced_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, date, model)
);

CREATE TABLE platform_audit_logs (
  id            uuid PRIMARY KEY,
  workspace_id  uuid REFERENCES workspaces(id) ON DELETE SET NULL,
  actor_type    text NOT NULL,
  actor_id      uuid,
  action        text NOT NULL,   -- workspace.provisioned, member.role_changed, tenant.migrated, tenant.destroyed
  target_type   text,
  target_id     uuid,
  before        jsonb,
  after         jsonb,
  ip            inet,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON platform_audit_logs (workspace_id, created_at DESC);
```

**Sinkronisasi `chatbot_directory` adalah kewajiban, bukan optimasi.** Setiap operasi yang
membuat/mengubah/menghapus chatbot atau domainnya di tenant HARUS memperbarui direktori dalam
alur yang sama. Sediakan job rekonsiliasi harian yang membandingkan direktori dengan isi tiap
tenant dan melaporkan selisih — kalau ada selisih, itu bug yang harus diperbaiki, bukan
dibiarkan diperbaiki job.

---

## 5. TENANT — skema

Berkas Drizzle: `packages/db/src/schema/tenant/*.ts`. Tidak ada `workspace_id` di sini.

### 5.1 Chatbot & konfigurasi

```sql
CREATE TABLE chatbots (
  id                 uuid PRIMARY KEY,
  name               text NOT NULL,
  public_key         text NOT NULL UNIQUE,
  is_active          boolean NOT NULL DEFAULT true,
  live_config_id     uuid,
  assignment_policy  assignment_policy NOT NULL DEFAULT 'round_robin',
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE chatbot_domains (
  id           uuid PRIMARY KEY,
  chatbot_id   uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  domain       text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chatbot_id, domain)
);

CREATE TABLE chatbot_configs (
  id            uuid PRIMARY KEY,
  chatbot_id    uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  version       integer NOT NULL,
  status        config_status NOT NULL DEFAULT 'draft',
  label         text,
  appearance    jsonb NOT NULL,
  behavior      jsonb NOT NULL,
  retrieval     jsonb NOT NULL,
  models        jsonb NOT NULL,
  published_at  timestamptz,
  published_by  uuid,                -- users.id dari control plane; TIDAK ada FK lintas database
  created_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chatbot_id, version)
);
CREATE INDEX ON chatbot_configs (chatbot_id, status, version DESC);

ALTER TABLE chatbots ADD CONSTRAINT chatbots_live_config_fk
  FOREIGN KEY (live_config_id) REFERENCES chatbot_configs(id) DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE business_hours (
  id           uuid PRIMARY KEY,
  chatbot_id   uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  day_of_week  smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  opens_at     time NOT NULL,
  closes_at    time NOT NULL,
  is_closed    boolean NOT NULL DEFAULT false,
  UNIQUE (chatbot_id, day_of_week)
);

CREATE TABLE holidays (
  id     uuid PRIMARY KEY,
  date   date NOT NULL UNIQUE,
  name   text NOT NULL
);

CREATE TABLE canned_responses (
  id           uuid PRIMARY KEY,
  shortcut     text NOT NULL UNIQUE,
  title        text NOT NULL,
  body         text NOT NULL,
  usage_count  integer NOT NULL DEFAULT 0,
  created_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE proactive_triggers (
  id          uuid PRIMARY KEY,
  chatbot_id  uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  name        text NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  conditions  jsonb NOT NULL,
  message     text NOT NULL,
  priority    integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);
```

Bentuk JSON `appearance`, `behavior`, `retrieval`, `models` — lihat §9 dokumen ini (tidak berubah
dari versi sebelumnya).

### 5.2 Referensi lintas database

Kolom seperti `chatbot_configs.published_by`, `messages.operator_id`, `conversations.assigned_to`
menyimpan `users.id` dari control plane. **Tidak ada foreign key** ke sana — PostgreSQL tidak
mendukung FK lintas database.

Konsekuensi yang harus ditangani kode:
- Integritas dijaga aplikasi, bukan database. Sebelum menulis `assigned_to`, verifikasi user itu
  memang anggota aktif workspace ini (query control plane, di-cache Redis 60 detik).
- Menampilkan nama operator butuh *join di aplikasi*: ambil ID unik dari hasil tenant, lalu satu
  query batch ke control plane, lalu gabungkan. Sediakan helper
  `hydrateUsers(rows, 'operatorId')` di `server/services/userHydration.ts` — jangan menulis
  N+1 query.
- Menghapus user di control plane tidak membersihkan referensi di tenant. Itu disengaja: riwayat
  percakapan harus tetap menunjukkan siapa yang menjawab. UI menampilkan "Pengguna dihapus"
  untuk ID yang tidak ditemukan.

### 5.3 Knowledge base

```sql
CREATE TABLE kb_collections (
  id           uuid PRIMARY KEY,
  name         text NOT NULL UNIQUE,
  description  text,
  color        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE kb_documents (
  id                uuid PRIMARY KEY,
  collection_id     uuid REFERENCES kb_collections(id) ON DELETE SET NULL,
  title             text NOT NULL,
  source_type       kb_source_type NOT NULL,
  source_url        text,
  storage_key       text,
  mime_type         text,
  content_md        text,
  content_hash      text,
  language          text NOT NULL DEFAULT 'id',
  status            kb_doc_status NOT NULL DEFAULT 'draft',
  error_message     text,
  chunk_count       integer NOT NULL DEFAULT 0,
  token_count       integer NOT NULL DEFAULT 0,
  tags              text[] NOT NULL DEFAULT '{}',
  metadata          jsonb NOT NULL DEFAULT '{}'::jsonb,
  version           integer NOT NULL DEFAULT 1,
  indexed_at        timestamptz,
  source_updated_at timestamptz,
  created_by        uuid,
  deleted_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON kb_documents (status) WHERE deleted_at IS NULL;
CREATE INDEX ON kb_documents (collection_id) WHERE deleted_at IS NULL;
CREATE INDEX kb_documents_title_trgm ON kb_documents USING gin (title gin_trgm_ops);

CREATE TABLE kb_document_versions (
  id           uuid PRIMARY KEY,
  document_id  uuid NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
  version      integer NOT NULL,
  content_md   text NOT NULL,
  title        text NOT NULL,
  changed_by   uuid,
  change_note  text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version)
);

CREATE TABLE kb_chunks (
  id             uuid PRIMARY KEY,
  document_id    uuid NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
  collection_id  uuid REFERENCES kb_collections(id) ON DELETE SET NULL,
  chunk_index    integer NOT NULL,
  content        text NOT NULL,
  heading_path   text,
  token_count    integer NOT NULL,
  embedding      vector(1536) NOT NULL,
  tsv            tsvector GENERATED ALWAYS AS (
                   to_tsvector('indonesian', coalesce(heading_path,'') || ' ' || content)
                 ) STORED,
  metadata       jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, chunk_index)
);

CREATE INDEX kb_chunks_embedding_hnsw ON kb_chunks
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX kb_chunks_tsv          ON kb_chunks USING gin (tsv);
CREATE INDEX kb_chunks_active       ON kb_chunks (is_active) WHERE is_active;
CREATE INDEX kb_chunks_document     ON kb_chunks (document_id);
CREATE INDEX kb_chunks_content_trgm ON kb_chunks USING gin (content gin_trgm_ops);

CREATE TABLE kb_ingest_jobs (
  id             uuid PRIMARY KEY,
  document_id    uuid REFERENCES kb_documents(id) ON DELETE CASCADE,
  kind           text NOT NULL,
  status         ingest_job_status NOT NULL DEFAULT 'queued',
  progress       smallint NOT NULL DEFAULT 0,
  payload        jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message  text,
  attempts       smallint NOT NULL DEFAULT 0,
  started_at     timestamptz,
  finished_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON kb_ingest_jobs (status, created_at DESC);

CREATE TABLE knowledge_gaps (
  id                uuid PRIMARY KEY,
  chatbot_id        uuid REFERENCES chatbots(id) ON DELETE CASCADE,
  cluster_label     text NOT NULL,
  representative_q  text NOT NULL,
  centroid          vector(1536),
  occurrence_count  integer NOT NULL DEFAULT 1,
  last_seen_at      timestamptz NOT NULL DEFAULT now(),
  status            text NOT NULL DEFAULT 'open',
  resolved_doc_id   uuid REFERENCES kb_documents(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON knowledge_gaps (status, occurrence_count DESC);

CREATE TABLE unanswered_questions (
  id              uuid PRIMARY KEY,
  conversation_id uuid,
  message_id      uuid,
  question        text NOT NULL,
  embedding       vector(1536),
  top_score       real,
  gap_id          uuid REFERENCES knowledge_gaps(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON unanswered_questions (created_at DESC);
```

Karena setiap tenant punya index HNSW sendiri, query retrieval kehilangan filter `workspace_id` —
tapi **tetap** harus memfilter `is_active` dan status dokumen. Perbarui SQL di
`05-AGENT-RAG.md §4.3` dengan menghapus baris `AND c.workspace_id = $2`; sisanya tidak berubah.

### 5.4 Percakapan

```sql
CREATE TABLE visitors (
  id                 uuid PRIMARY KEY,
  external_id        text,
  name               text,
  email              citext,
  phone              text,
  first_seen_at      timestamptz NOT NULL DEFAULT now(),
  last_seen_at       timestamptz NOT NULL DEFAULT now(),
  conversation_count integer NOT NULL DEFAULT 0,
  attributes         jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_blocked         boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON visitors (email);
CREATE INDEX ON visitors (last_seen_at DESC);

CREATE TABLE conversations (
  id                  uuid PRIMARY KEY,
  chatbot_id          uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  config_version_id   uuid REFERENCES chatbot_configs(id),
  visitor_id          uuid NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  channel             channel_type NOT NULL DEFAULT 'web',
  mode                conversation_mode NOT NULL DEFAULT 'bot',
  status              conversation_status NOT NULL DEFAULT 'open',
  subject             text,
  assigned_to         uuid,        -- users.id (control plane), tanpa FK
  assigned_at         timestamptz,
  queued_at           timestamptz,
  first_response_at   timestamptz,
  closed_at           timestamptz,
  closed_by           uuid,
  handoff_summary     text,
  handoff_reason      text,
  message_count       integer NOT NULL DEFAULT 0,
  bot_message_count   integer NOT NULL DEFAULT 0,
  total_input_tokens  integer NOT NULL DEFAULT 0,
  total_output_tokens integer NOT NULL DEFAULT 0,
  total_cost_usd      numeric(14,6) NOT NULL DEFAULT 0,
  csat_score          smallint,
  csat_comment        text,
  tags                text[] NOT NULL DEFAULT '{}',
  context             jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_activity_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON conversations (mode, last_activity_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX ON conversations (assigned_to, status) WHERE deleted_at IS NULL;
CREATE INDEX ON conversations (created_at DESC);
CREATE INDEX ON conversations (visitor_id, created_at DESC);
CREATE INDEX ON conversations USING gin (tags);

CREATE TABLE messages (
  id               uuid PRIMARY KEY,
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role             message_role NOT NULL,
  operator_id      uuid,
  content          text NOT NULL,
  content_redacted text,
  status           message_status NOT NULL DEFAULT 'sent',
  is_internal_note boolean NOT NULL DEFAULT false,
  confidence       real,
  metadata         jsonb NOT NULL DEFAULT '{}'::jsonb,
  reaction         smallint,
  reaction_note    text,
  client_msg_id    text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, client_msg_id)
);
CREATE INDEX ON messages (conversation_id, created_at);
CREATE INDEX ON messages (created_at DESC);

CREATE TABLE message_citations (
  id           uuid PRIMARY KEY,
  message_id   uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  chunk_id     uuid REFERENCES kb_chunks(id) ON DELETE SET NULL,
  document_id  uuid REFERENCES kb_documents(id) ON DELETE SET NULL,
  quote        text,
  score        real,
  rank         smallint,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON message_citations (message_id);

CREATE TABLE conversation_events (
  id               uuid PRIMARY KEY,
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  type             text NOT NULL,
  actor_type       text NOT NULL,
  actor_id         uuid,
  payload          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON conversation_events (conversation_id, created_at);

CREATE TABLE attachments (
  id               uuid PRIMARY KEY,
  conversation_id  uuid REFERENCES conversations(id) ON DELETE CASCADE,
  message_id       uuid REFERENCES messages(id) ON DELETE CASCADE,
  storage_key      text NOT NULL,
  filename         text NOT NULL,
  mime_type        text NOT NULL,
  size_bytes       bigint NOT NULL,
  scan_status      text NOT NULL DEFAULT 'pending',
  uploaded_by      text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE operator_presence_state (
  user_id        uuid PRIMARY KEY,     -- users.id (control plane)
  status         operator_presence NOT NULL DEFAULT 'offline',
  max_concurrent integer NOT NULL DEFAULT 8,
  active_count   integer NOT NULL DEFAULT 0,
  changed_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id           uuid PRIMARY KEY,
  actor_type   text NOT NULL,
  actor_id     uuid,
  action       text NOT NULL,
  target_type  text,
  target_id    uuid,
  before       jsonb,
  after        jsonb,
  ip           inet,
  user_agent   text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON audit_logs (created_at DESC);
CREATE INDEX ON audit_logs (action, created_at DESC);
```

Pembagian audit log: aksi yang menyangkut **isi kerja** (dokumen KB, config, percakapan) masuk
`audit_logs` tenant. Aksi yang menyangkut **identitas dan tenancy** (role, keanggotaan, provisioning,
API key) masuk `platform_audit_logs` control plane. UI menggabungkan keduanya di satu halaman.

### 5.5 Biaya & pemakaian

```sql
CREATE TABLE llm_calls (
  id               uuid PRIMARY KEY,
  chatbot_id       uuid REFERENCES chatbots(id) ON DELETE SET NULL,
  conversation_id  uuid REFERENCES conversations(id) ON DELETE CASCADE,
  message_id       uuid REFERENCES messages(id) ON DELETE SET NULL,
  trace_id         text NOT NULL,
  step             text NOT NULL,
  purpose          llm_purpose NOT NULL,
  model            text NOT NULL,
  input_tokens     integer NOT NULL DEFAULT 0,
  output_tokens    integer NOT NULL DEFAULT 0,
  cached_tokens    integer NOT NULL DEFAULT 0,
  thinking_tokens  integer NOT NULL DEFAULT 0,
  total_tokens     integer NOT NULL DEFAULT 0,
  cost_usd         numeric(14,6) NOT NULL DEFAULT 0,
  price_snapshot   jsonb NOT NULL,
  latency_ms       integer,
  status           text NOT NULL DEFAULT 'ok',
  error_code       text,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON llm_calls (created_at DESC);
CREATE INDEX ON llm_calls (conversation_id, created_at);
CREATE INDEX ON llm_calls (trace_id);
CREATE INDEX ON llm_calls (model, created_at DESC);

CREATE TABLE usage_daily (
  chatbot_id     uuid,
  date           date NOT NULL,
  model          text NOT NULL,
  purpose        llm_purpose NOT NULL,
  call_count     integer NOT NULL DEFAULT 0,
  input_tokens   bigint NOT NULL DEFAULT 0,
  output_tokens  bigint NOT NULL DEFAULT 0,
  cached_tokens  bigint NOT NULL DEFAULT 0,
  cost_usd       numeric(14,6) NOT NULL DEFAULT 0,
  PRIMARY KEY (chatbot_id, date, model, purpose)
);

CREATE TABLE budgets (
  id             uuid PRIMARY KEY,
  period         text NOT NULL DEFAULT 'monthly',
  limit_usd      numeric(12,2) NOT NULL,
  warn_at_pct    smallint NOT NULL DEFAULT 80,
  action         budget_action NOT NULL DEFAULT 'warn',
  degrade_model  text,
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period)
);
```

Rumus biaya tidak berubah:
```
billable_input = input_tokens - cached_tokens
cost = billable_input/1e6 * input_rate
     + cached_tokens/1e6  * cached_rate
     + (output_tokens + thinking_tokens)/1e6 * output_rate
```
Harga diambil dari `model_pricing` di **control plane** (dibaca sekali per proses, cache 10 menit)
dan disalin utuh ke `price_snapshot` di tenant agar biaya historis tidak berubah.

### 5.6 Playground, eval, webhook

```sql
CREATE TABLE playground_sessions (
  id             uuid PRIMARY KEY,
  chatbot_id     uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  user_id        uuid,
  config_draft   jsonb NOT NULL,
  transcript     jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_cost_usd numeric(14,6) NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE eval_datasets (
  id           uuid PRIMARY KEY,
  name         text NOT NULL UNIQUE,
  description  text,
  created_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE eval_items (
  id               uuid PRIMARY KEY,
  dataset_id       uuid NOT NULL REFERENCES eval_datasets(id) ON DELETE CASCADE,
  question         text NOT NULL,
  expected_answer  text,
  expected_doc_ids uuid[] NOT NULL DEFAULT '{}',
  should_escalate  boolean,
  should_refuse    boolean,
  tags             text[] NOT NULL DEFAULT '{}',
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE eval_runs (
  id                 uuid PRIMARY KEY,
  dataset_id         uuid NOT NULL REFERENCES eval_datasets(id) ON DELETE CASCADE,
  chatbot_id         uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  config_snapshot    jsonb NOT NULL,
  config_version_id  uuid REFERENCES chatbot_configs(id),
  status             eval_run_status NOT NULL DEFAULT 'queued',
  progress           smallint NOT NULL DEFAULT 0,
  metrics            jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_cost_usd     numeric(14,6) NOT NULL DEFAULT 0,
  compared_to_run_id uuid REFERENCES eval_runs(id),
  started_at         timestamptz,
  finished_at        timestamptz,
  created_by         uuid,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE eval_results (
  id                uuid PRIMARY KEY,
  run_id            uuid NOT NULL REFERENCES eval_runs(id) ON DELETE CASCADE,
  item_id           uuid NOT NULL REFERENCES eval_items(id) ON DELETE CASCADE,
  answer            text,
  retrieved_doc_ids uuid[] NOT NULL DEFAULT '{}',
  scores            jsonb NOT NULL DEFAULT '{}'::jsonb,
  escalated         boolean,
  refused           boolean,
  cost_usd          numeric(14,6) NOT NULL DEFAULT 0,
  latency_ms        integer,
  trace             jsonb,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, item_id)
);

CREATE TABLE webhooks (
  id         uuid PRIMARY KEY,
  url        text NOT NULL,
  secret     text NOT NULL,
  events     text[] NOT NULL,
  is_active  boolean NOT NULL DEFAULT true,
  fail_count smallint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE webhook_deliveries (
  id            uuid PRIMARY KEY,
  webhook_id    uuid NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event         text NOT NULL,
  payload       jsonb NOT NULL,
  status_code   integer,
  attempts      smallint NOT NULL DEFAULT 0,
  next_retry_at timestamptz,
  delivered_at  timestamptz,
  error         text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON webhook_deliveries (webhook_id, created_at DESC);
CREATE INDEX ON webhook_deliveries (next_retry_at) WHERE delivered_at IS NULL;
```

---

## 6. Siklus hidup tenant

### 6.1 Provisioning

Dipicu `POST /api/v1/workspaces`. Berjalan asinkron sebagai `provisioning_jobs.kind='provision'`.
Setiap langkah dicatat ke `steps_done` agar bisa dilanjutkan setelah gagal.

```
1. INSERT workspaces (status='provisioning')
2. INSERT tenant_databases (is_ready=false, db_name dihitung dari workspace id)
3. Koneksi maintenance sebagai sapa_owner ke database "postgres":
     CREATE DATABASE sapa_ws_xxx OWNER sapa_app ENCODING 'UTF8'
       LC_COLLATE 'en_US.UTF-8' LC_CTYPE 'en_US.UTF-8' TEMPLATE template0;
4. Koneksi ke database baru: jalankan tenant/0000_bootstrap.sql (extension)
5. Jalankan SELURUH migrasi tenant sampai versi terbaru
6. Jalankan tenant/9999_grants.sql
7. Seed awal: 1 koleksi KB "Umum", 1 chatbot "Chatbot Utama" + config draft default,
   balasan cepat contoh, jam operasional Sen–Jum 09:00–17:00
8. INSERT chatbot_directory untuk chatbot yang baru dibuat
9. UPDATE tenant_databases SET is_ready=true, schema_version=<terbaru>
10. UPDATE workspaces SET status='active'
11. INSERT platform_audit_logs (action='workspace.provisioned')
```

**Rollback saat gagal:** kalau langkah 3 sudah berhasil tapi langkah berikutnya gagal setelah
3 percobaan, jalankan `DROP DATABASE` dan set `workspaces.status='failed'` dengan pesan error
yang bisa dibaca. Jangan meninggalkan database setengah jadi — itu sumber kebingungan nanti.

`CREATE DATABASE` tidak bisa dijalankan di dalam transaksi. Job harus menangani ini secara
eksplisit dan tidak membungkusnya dalam transaksi aplikasi.

### 6.2 Suspend, hapus, restore

| Aksi | Yang terjadi |
|------|--------------|
| Suspend | `workspaces.status='suspended'`, `tenant_databases.is_ready=false`. Semua request ke workspace ini menjawab 423 dengan pesan berbahasa Indonesia. Database tetap ada. |
| Reaktivasi | Balikkan keduanya; jalankan migrasi tertunda dulu jika `schema_version` ketinggalan. |
| Permintaan hapus | `status='pending_deletion'`, `delete_after = now() + 30 hari`. Data masih bisa dipulihkan dalam jendela ini. |
| Eksekusi hapus | Job harian: `pg_dump` ke S3 (terenkripsi, retensi 1 tahun) → `DROP DATABASE` → hapus objek S3 milik tenant → `tenant_databases` dihapus → `workspaces` disimpan sebagai tombstone dengan `status='pending_deletion'` dan nama diganti. |
| Restore | Buat database baru, `pg_restore` dari arsip, jalankan migrasi tertunda, sinkronkan `chatbot_directory`. |

### 6.3 Rollup ke platform

Job harian mengiterasi tenant aktif, membaca `usage_daily`, dan meng-`UPSERT` ke
`platform_usage_daily` di control plane. Iterasi memakai konkurensi terbatas (maks 5 tenant
bersamaan) agar tidak menghabiskan koneksi.

Job ini juga memperbarui `tenant_databases.size_bytes` (`pg_database_size`) dan `chunk_count` —
angka yang dibutuhkan untuk memutuskan kapan sebuah tenant harus dipindah ke instance lain.

---

## 7. Routing koneksi

`packages/db/src/tenant-manager.ts`.

```ts
interface TenantConnection {
  db: DrizzleClient          // klien Drizzle terikat ke satu database tenant
  workspaceId: string
  schemaVersion: string
  lastUsedAt: number
}
```

Perilaku wajib:

1. **Resolusi.** `getTenantDb(workspaceId)` membaca `tenant_databases` (cache Redis 60 detik,
   di-invalidate saat provisioning/suspend/migrasi selesai).
2. **Gerbang kesiapan.** Kalau `is_ready = false` atau `workspaces.status != 'active'`, lempar
   `TenantUnavailableError` → HTTP 423 `TENANT_UNAVAILABLE`. Jangan pernah membuka koneksi ke
   tenant yang belum siap.
3. **Gerbang versi skema.** Kalau `schema_version` < versi yang dibutuhkan build aplikasi,
   tolak dengan 503 `TENANT_MIGRATION_PENDING`. Ini mencegah aplikasi baru menulis ke skema lama.
4. **Cache pool LRU.** Maksimal `TENANT_POOL_CACHE_SIZE` (default 50) pool aktif; pool yang tidak
   dipakai 5 menit ditutup. Tiap pool `max = TENANT_POOL_MAX` (default 4).
5. **PgBouncer.** Di produksi semua koneksi lewat PgBouncer mode `transaction`. Konsekuensi:
   `postgres.js` harus dikonfigurasi `prepare: false`, dan `SET LOCAL` hanya boleh di dalam
   transaksi. Jangan memakai `LISTEN/NOTIFY` lewat PgBouncer — pakai Redis pub/sub (sudah begitu).
6. **Helper transaksi.** Sediakan `withTenant(workspaceId, fn)` yang mengambil koneksi,
   menjalankan `fn`, dan mengembalikannya. Semua repository menerima `db` sebagai parameter
   pertama, bukan mengimpor klien global.

```ts
// Pola yang BENAR
export async function listConversations(db: TenantDb, filter: Filter) { … }

// Pola yang DILARANG — tidak ada klien database global di kode aplikasi
import { db } from '@sapa/db'
```

Lint rule `no-global-db-import` menegakkan aturan ini.

**Perhitungan koneksi.** 2 replika web × 50 pool × 4 koneksi = 400 koneksi ke PgBouncer,
yang menjadi ~40 koneksi ke PostgreSQL dalam mode transaksi. Tanpa PgBouncer, angka ini
melampaui `max_connections` default (100) — jadi PgBouncer bukan opsional di produksi.

### 7.1 Service agent

`services/agent` melakukan resolusi sendiri dengan role `sapa_agent`:
- Baca `tenant_databases` dari control plane (koneksi read-only terpisah).
- Cache DSN dalam proses, TTL 60 detik.
- Buka pool kecil per tenant (`max = 2`), LRU 20 pool.
- Kalau `is_ready = false`, tolak permintaan dengan 423 — jangan diam-diam mengembalikan hasil kosong.

---

## 8. Migrasi

Dua set migrasi yang terpisah dan tidak boleh tercampur:

```
packages/db/
├─ migrations/
│  ├─ control/        0001_initial.sql, 0002_….sql
│  └─ tenant/         0001_initial.sql, 0002_….sql
└─ src/schema/
   ├─ control/
   └─ tenant/
```

Perintah:

| Perintah | Fungsi |
|----------|--------|
| `pnpm db:generate:control` | Generate migrasi control plane dari perubahan skema |
| `pnpm db:generate:tenant` | Generate migrasi tenant |
| `pnpm db:migrate:control` | Terapkan ke control plane |
| `pnpm db:migrate:tenants` | Terapkan ke semua tenant, terurut, konkurensi 5 |
| `pnpm db:migrate:tenants --only <slug>` | Satu tenant |
| `pnpm db:migrate:tenants --dry-run` | Tampilkan rencana tanpa mengeksekusi |
| `pnpm db:status` | Tabel: tenant, versi, tertinggal berapa migrasi |

Aturan orkestrator:
1. Kunci per tenant lewat `pg_advisory_lock` di database tenant — dua orkestrator tidak bisa
   memigrasi tenant yang sama bersamaan.
2. Setiap tenant punya tabel `__drizzle_migrations` sendiri; `tenant_databases.schema_version`
   diperbarui setelah sukses.
3. Kegagalan pada satu tenant **tidak** menghentikan tenant lain, tapi orkestrator keluar dengan
   kode non-nol dan mencetak ringkasan yang gagal.
4. Selama migrasi berjalan pada sebuah tenant, `is_ready` disetel `false` **hanya** untuk migrasi
   yang memang memerlukan jeda (ditandai `-- @breaking` di baris pertama berkas migrasi).
   Migrasi aditif berjalan tanpa jeda.
5. Rilis aplikasi baru **tidak boleh** di-deploy sebelum `pnpm db:status` menunjukkan semua tenant
   berada pada versi minimum yang dibutuhkan. Ini gerbang di pipeline deploy, bukan kebiasaan.

Perubahan yang memecah tetap memakai pola tiga rilis: expand → migrate → contract.

**Mengubah dimensi embedding** tetap operasi khusus, kini per tenant: tambah kolom
`embedding_v2 vector(3072)`, backfill lewat Batch API, buat index baru, alihkan pembacaan dengan
flag di `tenant_databases.settings`, lalu hapus kolom lama. Bisa dilakukan bertahap per tenant —
salah satu keuntungan nyata model ini.

---

## 9. Bentuk JSON konfigurasi chatbot

Tidak berubah. Disalin ke sini agar dokumen tetap mandiri.

<details>
<summary><code>appearance</code></summary>

```jsonc
{
  "botName": "Sapa",
  "avatarUrl": "https://…/avatar.png",
  "logoUrl": "https://…/logo.svg",
  "accent": "#1F6F63",
  "theme": "light",
  "launcher": {
    "position": "bottom-right",
    "offsetX": 20, "offsetY": 20,
    "icon": "message-circle",        // nama ikon Lucide, lihat 06-DESIGN-SYSTEM §11
    "customIconUrl": null,
    "label": null
  },
  "greeting": "Halo. Ada yang bisa kami bantu?",
  "welcomeMessage": "Saya asisten Sapa. Tanyakan apa saja soal layanan kami.",
  "placeholder": "Tulis pertanyaan…",
  "quickReplies": ["Cara berlangganan", "Harga paket", "Gangguan layanan"],
  "showBranding": true,
  "prechatFields": [
    { "key": "name",  "label": "Nama",    "required": true,  "type": "text" },
    { "key": "email", "label": "Email",   "required": true,  "type": "email" },
    { "key": "phone", "label": "Telepon", "required": false, "type": "tel" }
  ],
  "prechatConsentText": "Dengan melanjutkan, Anda setuju data Anda diproses untuk keperluan dukungan."
}
```
</details>

<details>
<summary><code>behavior</code></summary>

```jsonc
{
  "persona": "Ramah, ringkas, memakai bahasa Indonesia formal-santai. Tidak memakai emoji.",
  "systemPromptExtra": "",
  "answerLanguage": "auto",
  "maxTurns": 40,
  "allowOutOfKnowledge": false,
  "fallbackMessage": "Saya belum menemukan jawabannya di dokumentasi kami. Mau saya hubungkan ke tim?",
  "refusalMessage": "Maaf, pertanyaan itu di luar hal yang bisa saya bantu di sini.",
  "escalation": {
    "onExplicitRequest": true,
    "onLowConfidence": true,
    "confidenceThreshold": 0.55,
    "consecutiveFallbacks": 2,
    "onNegativeSentiment": true,
    "keywords": ["komplain", "lapor", "refund", "pengacara"]
  },
  "topicPolicy": {
    "mode": "restrict",
    "allowedTopics": ["produk", "harga", "teknis", "billing"],
    "blockedTopics": ["politik", "medis", "hukum personal"]
  },
  "collectLead": true,
  "postChat": { "askCsat": true, "offerTranscriptEmail": true },
  "offlineMode": { "enabled": true, "message": "Tim kami sedang offline. Tinggalkan pesan, kami balas di jam kerja." }
}
```
</details>

<details>
<summary><code>retrieval</code> &amp; <code>models</code></summary>

```jsonc
// retrieval
{
  "topK": 8, "finalK": 5, "minVectorScore": 0.62, "rrfK": 60,
  "hybridWeights": { "vector": 0.65, "fulltext": 0.35 },
  "useRerank": true, "rerankTopN": 20,
  "collections": [],
  "recencyBoost": { "enabled": true, "halfLifeDays": 365, "maxBoost": 0.08 },
  "queryExpansion": { "enabled": true, "maxVariants": 3 },
  "contextWindowChars": 12000
}

// models
{
  "answer":    { "model": "gemini-3.6-flash",      "temperature": 0.2, "maxOutputTokens": 1024 },
  "utility":   { "model": "gemini-3.5-flash-lite", "temperature": 0.0, "maxOutputTokens": 512 },
  "rerank":    { "model": "gemini-3.5-flash-lite", "temperature": 0.0 },
  "embedding": { "model": "gemini-embedding-001",  "dimensions": 1536, "taskType": "RETRIEVAL_DOCUMENT" },
  "enableContextCache": true
}
```
</details>

---

## 10. Retensi & pemeliharaan

| Data | Retensi default | Mekanisme |
|------|-----------------|-----------|
| `messages`, `conversations` | `workspaces.retention_days` (default 365) | Job harian per tenant: arsip ke S3 lalu hapus |
| `llm_calls` | 90 hari mentah; `usage_daily` permanen | Job harian per tenant |
| `audit_logs` (tenant) | 730 hari | Job harian |
| `platform_audit_logs` | 730 hari | Job harian |
| `attachments` | Ikut percakapan | Objek S3 dihapus lebih dulu |
| `webhook_deliveries` | 30 hari | Job harian |
| `sessions` kedaluwarsa | 7 hari setelah expiry | Job harian (control plane) |
| Arsip database tenant terhapus | 1 tahun | Lifecycle policy S3 |

Pemeliharaan berkala:
- `VACUUM (ANALYZE)` pada `kb_chunks` setelah ingestion besar — per tenant.
- `REINDEX` HNSW saat penghapusan chunk > 20%.
- Rollup `usage_daily` 00:15 waktu workspace + rollup ulang H-1.
- Rekonsiliasi `chatbot_directory` harian; selisih dilaporkan sebagai alert, bukan didiamkan.
- `pg_database_size` per tenant dicatat harian untuk perencanaan kapasitas.

## 11. Backup

- **Control plane**: `pg_dump` harian penuh + WAL archiving berkelanjutan.
- **Tenant**: `pg_dump` per database harian, konkurensi terbatas (maks 3 bersamaan) di jendela
  sepi. Nama arsip `s3://sapa-backups/tenants/<db_name>/<YYYY-MM-DD>.dump.gz`.
  `tenant_databases.last_backup_at` diperbarui — dan tenant yang gagal backup 2 hari berturut-turut
  memicu alert.
- WAL archiving berlaku di level instance, jadi PITR mencakup semua tenant sekaligus.
- **Latihan restore wajib** sebelum go-live dan tiap kuartal: pulihkan satu tenant acak ke
  database sementara, jalankan smoke test, catat waktu nyata. Backup yang tidak pernah diuji
  restore-nya bukan backup.

## 12. Pengujian khusus tenancy

Wajib ada di `tests/tenancy.spec.ts`:

1. Provisioning workspace baru menghasilkan database yang benar-benar ada, dengan seluruh
   extension dan tabel, dan `is_ready=true`.
2. Provisioning yang gagal di tengah tidak meninggalkan database yatim.
3. Sesi milik workspace A tidak bisa membaca data workspace B — diuji pada setiap endpoint daftar.
4. Koneksi sebagai `sapa_agent` **gagal** membaca `messages`, `visitors`, `users`.
5. Request ke workspace berstatus `suspended` menghasilkan 423.
6. Request ke tenant dengan `schema_version` tertinggal menghasilkan 503.
7. Cache pool LRU tidak pernah mengembalikan koneksi tenant yang salah, termasuk di bawah
   konkurensi (uji dengan 100 permintaan paralel ke 10 tenant berbeda, verifikasi setiap respons).
8. `chatbot_directory` tetap konsisten setelah membuat, mengubah, dan menghapus chatbot.
9. `DROP DATABASE` pada penghapusan benar-benar menghapus, dan arsipnya bisa di-restore.
