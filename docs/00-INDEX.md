# Sapa — Paket Dokumen Perancangan & Implementasi

> **Sapa** adalah nama kode produk (bahasa Indonesia: "menyapa"). Ganti nama produk cukup di
> `packages/shared/src/brand.ts` dan `docs/06-DESIGN-SYSTEM.md`. Semua identifier teknis
> (`sapa_*`, `@sapa/*`) boleh diganti massal, tapi lakukan sekali di awal M0.

Paket ini ditulis untuk **dieksekusi oleh AI coding agent**, bukan dibaca sekilas oleh manusia.
Setiap dokumen bersifat normatif: kalau ada instruksi "HARUS", itu bukan saran.

---

## 1. Urutan baca wajib

Sebelum menulis baris kode apa pun, agent HARUS membaca berurutan:

| # | File | Isi | Wajib dibaca oleh |
|---|------|-----|-------------------|
| 00 | `00-INDEX.md` | Konvensi, glosarium, aturan kerja agent | Semua agent |
| 01 | `01-PRD.md` | Produk, persona, user story, scope, non-goals | Semua agent |
| 02 | `02-ARCHITECTURE.md` | Topologi service, monorepo, realtime, deployment | Semua agent |
| 03 | `03-DATABASE.md` | DDL lengkap, index, migrasi, multi-tenancy | Backend, Agent-service |
| 04 | `04-API-CONTRACT.md` | Kontrak REST/SSE/WebSocket, error envelope | Backend, Frontend, Widget |
| 05 | `05-AGENT-RAG.md` | Desain ADK, tools, prompt, ingestion, eval | Agent-service |
| 06 | `06-DESIGN-SYSTEM.md` | Token visual, komponen, aturan "tidak seperti vibe coding" | Frontend, Widget |
| 07 | `07-WIDGET.md` | Spesifikasi widget embeddable | Widget |
| 08 | `08-IMPLEMENTATION-PLAN.md` | Milestone, task breakdown, DoD, urutan kerja | Semua agent |
| 09 | `09-SECURITY-OPS.md` | RBAC matrix, keamanan, observability, testing, deploy | Semua agent |
| 10 | `10-AGENT-BRIEFS.md` | Prompt siap tempel per task | Orkestrator |

---

## 2. Aturan kerja untuk agent pelaksana

**R1 — Jangan berimprovisasi pada kontrak.** Nama tabel, nama kolom, path endpoint, nama event,
dan nama CSS variable sudah ditetapkan. Kalau butuh yang baru, tambahkan; jangan ubah yang ada.
Perubahan kontrak HARUS ditulis ke `docs/CHANGELOG-CONTRACT.md` dengan alasan.

**R2 — Satu task = satu PR.** Setiap task di `08-IMPLEMENTATION-PLAN.md` punya ID (`TASK-###`).
Commit message pakai Conventional Commits, dan referensikan ID task:
```
feat(kb): tambah pipeline chunking dokumen (TASK-042)
```
Jangan sertakan trailer co-author.

**R3 — Definition of Done tidak boleh dilewati.** Task dianggap selesai hanya jika:
migrasi jalan bersih dari nol, `pnpm typecheck` + `pnpm lint` + `pnpm test` hijau,
`ruff check` + `mypy` + `pytest` hijau untuk service Python, **`pnpm e2e:ci` hijau**, dan
acceptance criteria task terpenuhi. Milestone punya porsi skenario E2E sendiri
(`01-PRD.md §9.7`) yang harus hijau sebelum milestone dinyatakan selesai.

**R4 — Semua teks UI berbahasa Indonesia.** Copy default aplikasi (label, tombol, empty state,
pesan error yang dilihat pengguna) HARUS bahasa Indonesia, sentence case, tanpa tanda seru.
Struktur i18n tetap disiapkan (`id` default, `en` sebagai second locale) — lihat `06-DESIGN-SYSTEM.md §9`.
Nama variabel, komentar kode, dan log tetap bahasa Inggris.

**R5 — Jangan hardcode secret.** Semua konfigurasi lewat env var yang terdaftar di
`02-ARCHITECTURE.md §8`. Kalau butuh env baru, tambahkan ke `.env.example` dan ke tabel itu.

**R6 — Tulis kode lengkap.** Tidak boleh ada `// TODO: implement`, `pass  # later`, atau
placeholder fungsi kosong pada file yang di-deliver. Kalau sebuah fitur di luar scope milestone,
jangan buat file-nya sama sekali.

**R7 — Verifikasi versi library sebelum pakai.** Dokumen ini disusun 29 Juli 2026. ADK, SDK
`google-genai`, dan model Gemini bergerak cepat. Sebelum implementasi, agent HARUS menjalankan
`pnpm outdated` / `pip index versions google-adk` dan membaca changelog rilis terbaru.
Jika ada breaking change terhadap desain di `05-AGENT-RAG.md`, laporkan sebelum mengubah desain.

**R8 — Migrasi database hanya maju.** Tidak ada `drizzle-kit push` di lingkungan selain lokal.
Semua perubahan skema lewat file migrasi bernomor yang ter-commit.

---

## 3. Glosarium

| Istilah | Arti dalam dokumen ini |
|---------|------------------------|
| **Workspace** | Unit tenant. Satu perusahaan/produk. **Setiap workspace punya database PostgreSQL sendiri.** |
| **Control plane** | Database bersama `sapa_control` — identitas, keanggotaan, routing, harga model. Satu-satunya database yang dibagi. |
| **Tenant DB** | Database milik satu workspace, `sapa_ws_<id>`. Berisi seluruh data operasional. |
| **Chatbot** | Satu konfigurasi bot yang dipasang di satu atau beberapa domain. Satu workspace boleh punya banyak chatbot. |
| **Visitor** | Pengunjung anonim/teridentifikasi di sisi widget. |
| **Conversation** | Satu sesi percakapan. Punya `mode`: `bot`, `queued`, `human`, `closed`. |
| **Operator / Agent manusia** | Staf yang membalas chat. Dalam kode selalu disebut **operator** untuk menghindari tabrakan istilah dengan *AI agent*. |
| **AI agent** | Agent ADK. Dalam kode disebut **assistant** atau `adk_agent`. |
| **KB** | Knowledge base. |
| **Chunk** | Potongan dokumen yang di-embed dan disimpan di pgvector. |
| **Config version** | Snapshot konfigurasi chatbot yang immutable dan bisa di-publish/rollback. |
| **Handoff** | Perpindahan percakapan dari bot ke operator. |
| **Grounding** | Klaim jawaban bot yang punya sitasi ke chunk KB. |

> **Konvensi penamaan penting:** karena produk ini punya "agent manusia" DAN "AI agent",
> seluruh kode, tabel, dan API HARUS memakai kata **operator** untuk manusia dan
> **assistant** untuk AI. Tidak ada pengecualian.

---

## 4. Ringkasan tumpukan teknologi (final)

| Lapis | Pilihan | Versi target |
|-------|---------|--------------|
| Frontend admin | Nuxt (SSR) + Vue 3 + TypeScript | Nuxt 4.x |
| Server API admin | Nitro (bawaan Nuxt) | — |
| UI kit | shadcn-vue (`shadcn-nuxt`) di atas Reka UI + Tailwind CSS v4 | Tailwind 4.x |
| Widget | Vue 3 + Vite, dibundel jadi IIFE mandiri, Shadow DOM | — |
| Service AI | Python 3.12 + FastAPI + **Google ADK 2.0 (Python)** | `google-adk~=2.0` |
| LLM | Gemini via `google-genai` SDK | lihat §5 |
| Database | PostgreSQL 17 + `pgvector` ≥ 0.8 + `pg_trgm`, **satu database per tenant** + satu control plane | — |
| Connection pooler | PgBouncer mode `transaction` (wajib di produksi) | 1.2x |
| Ikon | `lucide-vue-next` | — |
| ORM/migrasi | Drizzle ORM (TS) untuk app; SQLAlchemy Core read-only untuk service AI | — |
| Cache/PubSub/Queue | Redis 7 + BullMQ | — |
| Object storage | S3-compatible (MinIO on-prem) | — |
| Auth admin | Session cookie + Argon2id, opsional OIDC | — |
| Realtime | Nitro WebSocket (crossws) + Redis pub/sub adapter | — |
| Observability | OpenTelemetry → Grafana/Tempo/Loki, Sentry | — |
| Container | Docker + Docker Compose (dev), Compose/Swarm atau K8s (prod) | — |

**Kenapa ADK Python, bukan ADK TypeScript?** ADK Python 2.0 sudah GA (Mei 2026) dengan Workflow
Runtime berbasis graf; SDK TypeScript (`@google/adk`) masih lebih muda dan repo resminya masih
memberi peringatan kesiapan produksi. Untuk sistem yang menanggung trafik pelanggan, ambil yang GA.
Konsekuensinya: **dua bahasa dalam satu monorepo** — itu disengaja dan dibatasi ketat oleh kontrak
HTTP di `04-API-CONTRACT.md §6`.

---

## 5. Kebijakan model (WAJIB dibaca sebelum menulis kode LLM)

Harga dan nama model per **Juli 2026**. Nilai ini TIDAK boleh di-hardcode di kode — semuanya
disimpan di tabel `model_pricing` (lihat `03-DATABASE.md`) dan di-seed dari
`services/agent/seeds/model_pricing.yaml`.

| Peran | Model default | Harga input / output (USD per 1 juta token) |
|-------|---------------|---------------------------------------------|
| Jawaban utama & tool calling | `gemini-3.6-flash` | 1.50 / 7.50 |
| Klasifikasi, rewrite query, guardrail, ringkasan | `gemini-3.5-flash-lite` | 0.30 / 2.50 |
| Playground "quality mode", eval judge, rerank sulit | `gemini-3.1-pro` | 2.00 / 12.00 (naik ke 4.00 / 18.00 di atas 200K token prompt) |
| Embedding | `gemini-embedding-001`, dimensi **1536** (MRL truncation) | 0.15 (input saja) |

Catatan operasional yang HARUS dipatuhi:
- Keluarga **Gemini 2.5 dijadwalkan pensiun 16 Oktober 2026** — jangan dipakai sebagai default.
- Gemini 2.0 sudah dimatikan (1 Juni 2026). Jangan pernah menulis string model `gemini-2.0-*`.
- Batch API memberi diskon 50% — dipakai untuk backfill embedding & eval, bukan untuk trafik chat.
- Context caching menghemat 90% pada input yang dipakai ulang, tapi ada biaya penyimpanan per jam.
  Aktifkan hanya untuk system prompt + KB pinned yang stabil (lihat `05-AGENT-RAG.md §8`).
- Pilihan dimensi embedding 1536 adalah trade-off sadar: 3072 memberi ~2–5 poin MTEB lebih baik
  tapi 2x biaya penyimpanan & memori index. Kolom vektor didesain agar bisa dinaikkan (§ migrasi).

---

## 6. Struktur repositori

```
sapa/
├─ apps/
│  ├─ web/                    # Nuxt 4 — admin panel + Nitro API + WebSocket
│  └─ widget/                 # Vite — bundle widget embeddable
├─ services/
│  └─ agent/                  # FastAPI + Google ADK 2.0
├─ packages/
│  ├─ db/                     # Drizzle: schema/control + schema/tenant, migrasi terpisah
│  ├─ shared/                 # Tipe TS, skema Zod, konstanta, brand
│  └─ ui-tokens/              # Token desain (CSS vars, preset Tailwind, daftar putih ikon)
├─ tests/
│  └─ e2e/                    # Playwright: spec, page object, fixture host & berkas KB
├─ docs/                      # dokumen ini
├─ infra/
│  ├─ docker/                 # Dockerfile per service
│  ├─ compose/                # docker-compose.dev.yml, .prod.yml
│  └─ migrations-sql/         # extension & bootstrap SQL yang tidak dikelola Drizzle
├─ .env.example
├─ pnpm-workspace.yaml
├─ turbo.json
└─ package.json
```

---

## 7. Prinsip produk yang mengikat semua keputusan

1. **Bot yang jujur lebih berharga daripada bot yang pintar.** Kalau confidence rendah, bot
   mengaku tidak tahu dan menawarkan operator. Tidak ada jawaban tanpa grounding.
2. **Setiap rupiah bisa dilacak.** Tidak boleh ada panggilan LLM yang tidak tercatat di `llm_calls`.
3. **Handoff harus mulus.** Operator menerima percakapan lengkap dengan ringkasan otomatis,
   bukan mulai dari nol.
4. **Widget harus ringan.** Anggaran: initial payload ≤ 45 KB gzip, tidak memblokir render halaman host.
5. **Isolasi tenant bersifat fisik.** Satu workspace = satu database. Bukan `WHERE workspace_id = …`
   yang bisa lupa ditulis, melainkan koneksi yang memang tidak bisa melihat data tenant lain.
6. **Alur yang tidak diuji end-to-end dianggap belum ada.** Beberapa agent mengerjakan bagian
   yang berbeda tanpa saling melihat; suite E2E adalah satu-satunya bukti bahwa sambungannya
   benar. Katalog dan gerbangnya di `01-PRD.md §9`.
7. **Ikon selalu Lucide.** Tidak ada emoji, tidak ada karakter ASCII yang dipakai sebagai ikon
   (`▸`, `●`, `◦`, `✓`, `×`) di antarmuka mana pun. Lihat `06-DESIGN-SYSTEM.md §11`.
