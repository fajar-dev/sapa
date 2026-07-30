# Sapa — aturan agent

Platform live chat + agentic RAG. Nuxt 4 (Nitro) + Python FastAPI/Google ADK 2.0 +
PostgreSQL/pgvector (satu database per tenant) + Gemini.

---

## 1. Protokol membaca dokumen

Spesifikasi lengkap ada di `docs/`. **Baca `docs/00-INDEX.md` lengkap sebelum menulis kode apa pun.**

Setelah itu baca **hanya** dokumen yang relevan dengan task. Jangan menyapu seluruh `docs/` —
itu memboroskan jendela konteks dan menurunkan kualitas hasil.

| Kalau task menyentuh… | Baca |
|---|---|
| Skema DB, tenancy, migrasi, provisioning, routing koneksi | `docs/03-DATABASE.md` |
| Endpoint REST, SSE, WebSocket, amplop error, kontrak internal | `docs/04-API-CONTRACT.md` |
| Agent ADK, node graph, prompt, retrieval, ingestion, eval | `docs/05-AGENT-RAG.md` |
| Warna, tipografi, komponen, ikon, tata letak, copy UI | `docs/06-DESIGN-SYSTEM.md` |
| Widget embeddable, Shadow DOM, `window.Sapa`, performa | `docs/07-WIDGET.md` |
| Definisi task, dependensi, kriteria selesai | `docs/08-IMPLEMENTATION-PLAN.md` |
| RBAC, keamanan, observability, strategi test, runbook | `docs/09-SECURITY-OPS.md` |
| Skenario E2E, prioritas P0/P1, kebijakan flaky | `docs/01-PRD.md §9` |
| Persona, user story, metrik, lingkup | `docs/01-PRD.md` |
| Topologi service, alur data, ADR, env var | `docs/02-ARCHITECTURE.md` |

Dokumen bersifat **normatif**. "HARUS" berarti harus.

---

## 2. Larangan keras

- **Jangan ubah kontrak yang sudah ada**: nama tabel, nama kolom, path endpoint, nama event
  WebSocket/SSE, nama CSS variable, nama permission. Boleh **menambah**; catat penambahan di
  `docs/CHANGELOG-CONTRACT.md`.
- **Jangan tambah dependensi baru tanpa bertanya lebih dulu.**
- **Jangan sentuh berkas di luar cakupan task.**
- **Jangan tinggalkan placeholder**: `// TODO: implement`, `pass  # later`, fungsi kosong,
  data dummy yang di-hardcode, atau komentar "akan diisi nanti".
- **Jangan pakai** `v-html`, `innerHTML`, `eval`, `new Function`.
- **Jangan query database tenant di luar `withTenant()`**. Tidak ada klien database global.
- **Jangan pakai kolom `workspace_id` di skema tenant** — isolasi bersifat fisik (satu database
  per workspace). Kalau kamu merasa butuh kolom itu, kamu salah baca `docs/03-DATABASE.md`.
- **Jangan pakai emoji atau karakter ASCII sebagai ikon** (`▸ ● ◦ ✓ × → ↓ ★ ⚠`). Ikon hanya
  dari Lucide, lewat komponen `<Icon>`. Lihat `docs/06-DESIGN-SYSTEM.md §11`.
- **Jangan pakai palet warna bawaan Tailwind** (`slate-500`, `blue-600`, dst) di kode aplikasi.
  Hanya token di `docs/06-DESIGN-SYSTEM.md §2`.
- **Jangan pakai radius > 8px** (kecuali avatar dan titik status) dan **jangan pakai gradien**.
- **Jangan panggil Gemini dari Nitro.** Semua LLM lewat `services/agent`.
- **Jangan tulis panggilan LLM yang tidak menghasilkan baris `llm_calls`.**
- **Jangan hardcode nama model atau harga model.** Keduanya dari tabel `model_pricing`.
- **Jangan hardcode secret.** Semua lewat env var yang terdaftar di `docs/02-ARCHITECTURE.md §8`.
- **Jangan `test.skip`** untuk membuat CI hijau. Kalau test harus dinonaktifkan, laporkan.

---

## 3. Penamaan yang tidak boleh salah

Produk ini punya "agen manusia" DAN "AI agent". Untuk menghindari tabrakan istilah:

- **`operator`** = manusia yang membalas chat. Dipakai di seluruh kode, tabel, dan API.
- **`assistant`** = AI. Dipakai untuk `message_role`, nama node, dan variabel.
- Di UI berbahasa Indonesia, `operator` ditampilkan sebagai **"Agen"**.

Tidak ada pengecualian.

---

## 4. Bahasa

- Semua teks yang **dilihat pengguna** (label, tombol, empty state, pesan error, `message` di
  amplop error API): **bahasa Indonesia**, sentence case, tanpa tanda seru, tanpa emoji.
- Nama variabel, nama fungsi, komentar kode, pesan log, dan pesan commit: **bahasa Inggris**.
- String UI wajib lewat i18n (`id` default, `en` kedua). Tidak ada teks tertanam di komponen.
- Glosarium istilah tetap ada di `docs/06-DESIGN-SYSTEM.md §9` — pakai persis.

---

## 5. Perintah

```bash
# Verifikasi TypeScript / Nuxt / widget
pnpm typecheck
pnpm lint
pnpm test
pnpm e2e:ci

# Verifikasi Python (services/agent)
cd services/agent && ruff check . && ruff format --check . && mypy . && pytest

# Database
pnpm db:generate:control        # generate migrasi control plane
pnpm db:generate:tenant         # generate migrasi tenant
pnpm db:migrate:control
pnpm db:migrate:tenants         # semua tenant, konkurensi 5
pnpm db:migrate:tenants --only <slug>
pnpm db:migrate:tenants --dry-run
pnpm db:status                  # versi skema tiap tenant

# Infra lokal
pnpm infra:up / infra:down / infra:reset
pnpm db:seed:control
pnpm db:provision:demo

# Jalankan
pnpm dev                        # web + widget + agent bersamaan
```

---

## 6. Cara kerja

1. **Rencana dulu, kode kemudian.** Untuk task apa pun yang menyentuh lebih dari satu berkas:
   tulis rencana, sebutkan bagian dokumen yang jadi acuan tiap keputusan, sebutkan hal yang
   ambigu, lalu **berhenti dan tunggu persetujuan**. Jangan menulis kode di tahap ini.

2. **Sebutkan ambiguitas, jangan tambal sendiri.** Kalau dokumen tidak mengatur sesuatu,
   katakan. Jangan mengambil keputusan diam-diam.

3. **Kalau dokumen bertentangan dengan kenyataan** — API library berubah, nama kelas ADK berbeda,
   nama ikon Lucide sudah diganti — **BERHENTI dan laporkan**. Jangan diam-diam mengubah desain.
   Verifikasi versi library sebelum memakainya; dokumen ini disusun Juli 2026.

4. **Verifikasi sendiri sampai hijau.** Jalankan perintah di §5 yang relevan. Perbaiki sampai
   bersih. **Tempelkan keluaran perintahnya di laporan** — jangan hanya menulis "sudah lulus".

5. **Laporkan dalam format ini:**
   - Apa yang dibuat/diubah (daftar berkas)
   - Keputusan yang kamu ambil sendiri karena dokumen tidak menyebutkannya
   - Penyimpangan dari dokumen, beserta alasannya
   - Keluaran perintah verifikasi
   - Apa yang perlu diverifikasi manusia secara manual

6. **Satu task, satu commit.** Conventional Commits + ID task. Tanpa trailer co-author.
   Contoh: `feat(kb): tambah worker ingestion Redis Stream (TASK-044)`

---

## 7. Definition of Done

Task belum selesai sampai **semuanya** benar:

1. `pnpm typecheck` bersih — tanpa `@ts-ignore` baru tanpa komentar alasan.
2. `pnpm lint` bersih.
3. `pnpm test` bersih; ada test unit untuk logika baru dan test integrasi untuk endpoint baru.
4. `pnpm e2e:ci` bersih.
5. Untuk Python: `ruff check`, `ruff format --check`, `mypy`, `pytest` bersih.
6. Migrasi (jika ada) jalan dari database kosong.
7. Endpoint/skema/event baru sudah sesuai `docs/04-API-CONTRACT.md`. Kalau berbeda, dokumennya
   diperbarui di commit yang sama.
8. UI baru lulus 12 poin daftar periksa `docs/06-DESIGN-SYSTEM.md §12` — termasuk empty state,
   loading state, error state, mode gelap, dan navigasi keyboard.
9. Kriteria selesai task di `docs/08-IMPLEMENTATION-PLAN.md` terpenuhi.
10. Tidak ada `console.log` / `print()` yang tertinggal, tidak ada secret, tidak ada data pribadi.
11. Kalau task mengubah alur yang dilindungi skenario E2E, skenario itu diperbarui dan tetap hijau.

Milestone punya porsi skenario E2E sendiri (`docs/01-PRD.md §9.7`). Task teknis selesai tapi
porsi E2E-nya merah = **milestone belum selesai**.

---

## 8. Yang paling sering salah di proyek ini

Periksa lima hal ini sebelum melapor selesai:

1. Ada query ke tabel tenant yang tidak lewat `withTenant()`?
2. Ada panggilan LLM yang tidak tercatat di `llm_calls`?
3. Ada teks bahasa Inggris yang bocor ke UI?
4. Ada ikon yang bukan Lucide, atau emoji, atau glyph ASCII?
5. Ada verifikasi yang kamu klaim lulus tapi tidak kamu jalankan?
