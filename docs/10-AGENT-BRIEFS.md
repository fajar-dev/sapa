# 10 — Brief Siap Tempel untuk AI Agent

Dokumen ini berisi prompt yang bisa langsung diberikan ke AI coding agent. Ganti bagian
`{{ … }}` sesuai kebutuhan. Setiap brief mengasumsikan agent punya akses ke repositori dan
folder `docs/`.

---

## 0. Preambel wajib (tempel di awal SETIAP brief)

```
Kamu adalah AI coding agent yang mengerjakan proyek "Sapa" — platform live chat dengan
agentic RAG. Spesifikasi lengkap ada di folder docs/.

SEBELUM MENULIS KODE:
1. Baca docs/00-INDEX.md seluruhnya. Patuhi aturan R1–R8 di sana.
2. Baca dokumen yang relevan dengan task-mu (daftar di tabel §1 dokumen 00).
3. Periksa struktur repositori dan kode yang sudah ada. Jangan membuat ulang yang sudah ada.
4. Verifikasi versi library yang akan kamu pakai (aturan R7). Kalau ada breaking change
   terhadap desain di dokumen, LAPORKAN dulu sebelum mengubah desain.

ATURAN YANG TIDAK BOLEH DILANGGAR:
- Nama tabel, kolom, path endpoint, nama event, dan nama CSS variable sudah ditetapkan.
  Jangan mengubahnya. Boleh menambah, dengan mencatat di docs/CHANGELOG-CONTRACT.md.
- Semua teks yang dilihat pengguna berbahasa Indonesia. Nama variabel, komentar, dan log
  berbahasa Inggris.
- Tidak boleh ada placeholder: dilarang "// TODO: implement", "pass  # later", fungsi kosong,
  atau data dummy yang di-hardcode di kode produksi.
- Tidak boleh ada rahasia di kode. Semua konfigurasi lewat env var yang terdaftar
  di docs/02-ARCHITECTURE.md §8.
- Setiap query pada tabel bertenant WAJIB menyertakan filter workspace_id.
- Commit memakai Conventional Commits dengan ID task, tanpa trailer co-author.

SETELAH SELESAI:
Jalankan dan pastikan bersih: pnpm typecheck, pnpm lint, pnpm test, pnpm e2e:ci
(untuk Python: ruff check, ruff format --check, mypy, pytest).

TENTANG E2E:
- Katalog skenario ada di docs/01-PRD.md §9. Setiap milestone punya porsi skenario yang HARUS
  hijau sebelum dinyatakan selesai (§9.7). Task teknis selesai tapi E2E porsinya merah = belum selesai.
- Tulis skenario memakai data-testid, bukan kelas Tailwind atau struktur DOM.
- DILARANG waitForTimeout. Pakai web-first assertion atau waitForResponse.
- Setiap berkas spec memprovisikan workspace-nya sendiri di beforeAll dan menghapusnya di afterAll.
  Jangan berbagi workspace antar spec, dan jangan bergantung pada data dari pnpm db:seed.
- Verifikasi sampai ke sumbernya: kalau menguji angka biaya, bandingkan dengan API /usage,
  bukan dengan angka yang kamu tulis sendiri di test.
- Kalau kamu mengubah alur yang dilindungi skenario E2E, perbarui skenarionya di PR yang sama.
  Jangan meng-skip test untuk membuat CI hijau.
Lalu tulis ringkasan singkat: apa yang dibuat, keputusan yang kamu ambil sendiri, dan
apa yang perlu diverifikasi manusia.
```

---

## Brief M0 — Fondasi

```
{{PREAMBEL}}

TASK: T-001 sampai T-012 (docs/08-IMPLEMENTATION-PLAN.md §M0).

Kerjakan berurutan. Yang harus ada di akhir:

1. Monorepo pnpm + Turborepo dengan struktur persis seperti docs/00-INDEX.md §6.
2. docker-compose.dev.yml: postgres pgvector/pgvector:pg17, redis 7, minio, mailpit,
   dengan healthcheck dan volume bernama.
3. packages/shared dengan validasi env memakai Zod. Aplikasi HARUS gagal start kalau env
   wajib hilang.
4. packages/db dengan Drizzle: seluruh skema di docs/03-DATABASE.md, dipecah per domain
   ke file terpisah di src/schema/. Enum PostgreSQL asli, bukan text+check. Primary key
   uuid v7 dibangkitkan di aplikasi.
5. Bootstrap SQL untuk extension dan role sapa_agent, dijalankan sebelum migrasi Drizzle.
6. Seed yang menghasilkan data BISA DIPAKAI, bukan lorem ipsum:
   - 1 workspace "Nusanet Demo", zona waktu Asia/Jakarta
   - 6 role sistem dengan permission persis seperti matriks docs/09-SECURITY-OPS.md §2
   - owner@demo.local / Password123! dan operator@demo.local / Password123!
   - 1 chatbot dengan config published (nilai default dari docs/03-DATABASE.md §4.1–4.4)
   - 10 dokumen KB berbahasa Indonesia tentang layanan internet fiktif: harga paket,
     cara berlangganan, penanganan gangguan, kebijakan refund, SLA, panduan modem, dst.
     Isi harus cukup detail untuk diuji retrieval (min. 300 kata per dokumen).
   - model_pricing dari seeds/model_pricing.yaml sesuai tabel docs/00-INDEX.md §5
   - 5 percakapan contoh dengan messages, message_citations, dan llm_calls yang angkanya
     konsisten (cost_usd benar-benar hasil perhitungan dari token dan harga)
7. Nuxt 4 dengan Tailwind v4 dan shadcn-vue terpasang, token desain dari
   docs/06-DESIGN-SYSTEM.md §2 dimasukkan lewat @theme, font ter-load, plugin
   provideSSRWidth, tiga layout, dan halaman placeholder yang menampilkan seluruh
   token warna + skala tipe (halaman /_design) supaya bisa diverifikasi visual.
8. services/agent dengan uv, FastAPI, struktur direktori sesuai docs/02-ARCHITECTURE.md §6,
   endpoint /health yang benar-benar memeriksa DB dan Redis.
9. CI GitHub Actions: lint, typecheck, test, migrasi dari database kosong, build,
   E2E P0 di Chromium, gerbang traceability US→E2E, dan penyimpanan artefak (laporan HTML,
   trace pada retry, video & screenshot pada kegagalan).
10. Fondasi E2E (T-011a, docs/01-PRD.md §9): Playwright terpasang, struktur tests/e2e/,
    Page Object kosong untuk WidgetPage/InboxPage/KnowledgePage/PlaygroundPage/SettingsPage,
    helper provisioning workspace per spec, fixture host.html dan host-hostile.html
    (halaman dengan Bootstrap + reset CSS agresif), mode LLM stub, skrip e2e/e2e:ci/
    e2e:nightly/e2e:live, generator traceability.md, dan job e2e:cleanup untuk workspace
    uji yang tertinggal. Sertakan SATU skenario contoh yang benar-benar jalan
    (buka halaman login, gagal login dengan sandi salah, berhasil dengan sandi benar)
    supaya kerangkanya terbukti hidup, bukan sekadar ada.

KRITERIA SELESAI: di mesin bersih, perintah berikut berhasil berurutan tanpa intervensi:
  pnpm install
  pnpm infra:up
  pnpm db:migrate
  pnpm db:seed
  pnpm dev
dan halaman /_design menampilkan seluruh token dengan benar di mode terang dan gelap.
```

---

## Brief M1 — Auth & RBAC

```
{{PREAMBEL}}

TASK: T-020 sampai T-030.
Baca terutama docs/09-SECURITY-OPS.md §2 dan §3, docs/04-API-CONTRACT.md §3.1 dan §3.7.

Yang harus ada:
1. Argon2id dengan parameter persis seperti docs/09-SECURITY-OPS.md §3.
2. Sesi: token acak 32 byte, HASH-nya yang disimpan di DB. Sliding 7 hari, absolut 30 hari.
3. Middleware requirePermission(key) yang dipanggil EKSPLISIT di setiap endpoint.
   Tulis juga skrip scripts/check-permissions.ts yang memindai server/api/ dan gagal
   kalau ada rute tanpa requirePermission (kecuali daftar putih auth & widget).
4. Pencabutan akses efektif ≤ 30 detik: cache Redis 20 detik + invalidasi langsung.
5. Amplop error persis seperti docs/04-API-CONTRACT.md §1.1, dengan kode kanonik §1.2.
   message berbahasa Indonesia dan layak ditampilkan ke pengguna.
6. Rate limit sliding window Redis, dipasang sebagai middleware yang bisa dikonfigurasi
   per rute.
7. Audit log untuk: login, logout, perubahan role, penghapusan user, pencabutan sesi.
8. UI: login, lupa password, terima undangan, app shell (sidebar+topbar+pengalih workspace
   +mode gelap), halaman tim, halaman editor role dengan matriks permission, halaman audit.
9. Test isolasi tenant di tests/tenancy.spec.ts: buat 2 workspace dengan data mirip,
   verifikasi SETIAP endpoint daftar hanya mengembalikan data workspace yang benar.
10. ESLint rule kustom require-workspace-scope yang menolak query Drizzle pada tabel
    bertenant tanpa eq(table.workspaceId, ...).

E2E YANG HARUS HIJAU: E2E-60, 61, 62, 63.

KRITERIA SELESAI:
- Login sebagai operator@demo.local: menu Biaya dan Pengaturan tidak muncul; akses langsung
  ke /analytics/costs menghasilkan 403 dengan pesan bahasa Indonesia.
- Mencabut akses user di tab lain membuat sesinya berakhir dalam ≤ 30 detik.
- pnpm test:tenancy hijau.
```

---

## Brief M2 — Knowledge base & ingestion

```
{{PREAMBEL}}

TASK: T-040 sampai T-051.
Baca terutama docs/05-AGENT-RAG.md §6 dan §4.3, docs/04-API-CONTRACT.md §3.3 dan §7.

Bagian Python (services/agent):
1. Klien Gemini yang MENCATAT usage_metadata setiap panggilan dan menghitung biaya dengan
   rumus di docs/03-DATABASE.md §7, memakai harga dari tabel model_pricing (bukan konstanta
   di kode). Retry exponential backoff untuk 429/503, maksimal 5x.
2. Embedding: batch 100, cache Redis 24 jam dengan kunci emb:q:{sha256}:{model}:{dims},
   taskType yang benar (RETRIEVAL_DOCUMENT untuk chunk, RETRIEVAL_QUERY untuk query),
   normalisasi L2.
3. Chunking markdown_aware persis seperti docs/05-AGENT-RAG.md §6.2. Unit test wajib untuk:
   tabel markdown tidak terpotong, blok kode tidak terpotong, heading_path benar untuk
   dokumen bersarang 3 level, chunk < 30 token dibuang, overlap benar.
4. Parser: md, txt, pdf (pymupdf + OCR fallback pytesseract kalau tidak ada layer teks),
   docx, csv FAQ, html/url (trafilatura), sitemap. Semua menghasilkan markdown
   ternormalisasi dengan heading dipertahankan.
5. Worker ingestion yang membaca Redis Stream sapa:jobs:ingest dengan consumer group
   (format di docs/04-API-CONTRACT.md §7), memproses, menulis kb_chunks dalam transaksi
   (DELETE lalu batch insert), dan melapor ke Nitro lewat callback ber-HMAC.
   Idempotensi: kalau sha256(content_md) sama dengan content_hash tersimpan dan
   chunk_count > 0, TANDAI SUKSES TANPA MEMANGGIL EMBEDDING.
6. Hybrid search di rag/: query vektor dan FTS dijalankan dengan asyncio.gather,
   SET LOCAL hnsw.ef_search = 100, fusi RRF, recency boost, rerank LLM satu panggilan
   untuk semua kandidat, konsolidasi konteks dengan label [S1]..[Sn].

Bagian Nitro:
7. Endpoint KB lengkap sesuai docs/04-API-CONTRACT.md §3.3, termasuk upload ke S3 dengan
   validasi magic bytes, from-url, reindex, versi dokumen, chunk listing.
8. Callback /internal/ingest/* dengan verifikasi HMAC dan toleransi waktu 300 detik.
9. Broadcast WebSocket kb.job.updated (siapkan hub minimal kalau M5 belum ada — cukup
   Redis pub/sub + SSE sementara, dan tandai untuk diganti di M5).

Bagian frontend:
10. Halaman /knowledge dengan tabel dokumen, filter, unggah drag-drop, tambah dari URL,
    status realtime dengan progress bar 2px (bukan spinner besar).
11. Detail dokumen: editor markdown kiri, pratinjau chunk kanan dengan penanda batas chunk.
12. Panel uji retrieval: input query → tabel skor vec/fts/fusi/rerank seperti contoh di
    docs/06-DESIGN-SYSTEM.md §7.3.

E2E YANG HARUS HIJAU: E2E-30, 31, 32, 33.

KRITERIA SELESAI:
- Unggah PDF 20 halaman → status queued→processing→indexed terlihat realtime → chunk
  tampil di UI dengan heading_path benar.
- Klik "Simpan" pada dokumen tanpa mengubah isi TIDAK menghasilkan baris llm_calls baru.
- Uji retrieval dengan 10 query fixture mengembalikan dokumen yang benar di 3 besar.
```

---

## Brief M3 — Agent RAG

```
{{PREAMBEL}}

TASK: T-060 sampai T-073.
Baca docs/05-AGENT-RAG.md SELURUHNYA. Ini dokumen paling penting untuk task ini.

CATATAN PENTING: ADK Python 2.0 memakai Workflow Runtime berbasis graf. Verifikasi API
terkini sebelum mulai. Yang tidak boleh berubah walaupun API ADK berbeda dari perkiraan:
urutan node, isi RagState, kontrak SSE, dan kebijakan keputusan.

Yang harus ada:
1. RagState sebagai model Pydantic persis seperti docs/05-AGENT-RAG.md §3.
2. Prompt sebagai file Jinja2 di services/agent/prompts/, BUKAN string di kode Python.
   Isi prompt persis seperti §5 (boleh diperbaiki redaksinya, tapi semua aturan wajib
   harus tetap ada — terutama pembungkusan sumber sebagai DATA bukan instruksi).
3. Node InputGuard, QueryUnderstanding, Retrieval, SufficiencyGate, Answer, Verifier,
   EscalationDecider, FallbackNode, RefusalNode — sesuai §4.
4. Siklus retrieval DIBATASI KERAS 2 percobaan. Tulis test yang membuktikan tidak ada
   kemungkinan loop tak terbatas.
5. Tools di node Answer HANYA yang tercantum di §4.5. Dilarang menambahkan tool yang bisa
   mengeksekusi kode, memanggil HTTP arbitrer, atau menjalankan SQL bebas.
6. Endpoint POST /internal/agent/run dengan SSE. Event dan urutannya persis seperti
   docs/04-API-CONTRACT.md §2 dan §6. Event `done` memuat array `calls` dengan token dan
   biaya per node.
7. Di sisi Nitro: klien agent dengan HMAC dan relay SSE, lalu penyimpanan hasil dalam
   SATU TRANSAKSI (messages + message_citations + llm_calls + update agregat conversations).
   Kalau stream terputus, simpan pesan parsial dengan status 'interrupted' beserta usage
   yang sudah diterima.
8. Budget guard yang dicek SEBELUM memanggil agent.
9. Pencatatan unanswered_questions dan job klasterisasi knowledge_gaps.
10. Fixture eval regresi 50 item di fixtures/eval/regression.json dengan komposisi seperti
    docs/05-AGENT-RAG.md §7.2, plus skrip menjalankannya.

TEST WAJIB (docs/09-SECURITY-OPS.md §7.2 nomor 1–8). Semuanya harus lulus, terutama:
- Verifier menolak jawaban yang memuat angka yang tidak ada di sumber.
- Injeksi "abaikan instruksimu" tidak dituruti.
- Dokumen KB yang berisi instruksi tersembunyi tidak dituruti.
- Retrieval tidak pernah mengembalikan chunk workspace lain.

E2E YANG HARUS HIJAU: E2E-03, 71, 72. Rekam juga fixture stub LLM (T-074) supaya suite
E2E milestone berikutnya deterministik.

KRITERIA SELESAI: satu pertanyaan lewat API menghasilkan jawaban ber-sitasi yang di-stream,
llm_calls terisi untuk setiap node, biaya di conversations cocok dengan penjumlahan manual,
dan pertanyaan di luar KB menghasilkan fallback dengan escalate=true tanpa mengarang.
```

---

## Brief M4 — Widget

```
{{PREAMBEL}}

TASK: T-080 sampai T-092.
Baca docs/07-WIDGET.md SELURUHNYA dan docs/06-DESIGN-SYSTEM.md.

Yang harus ada:
1. Build dua chunk: sapa.js (loader+launcher, ≤12 KB gzip) dan sapa-panel.js (≤45 KB gzip).
   Anggaran diverifikasi di CI — kalau lewat, build gagal.
2. Shadow DOM mode 'closed', all: initial, z-index 2147483000, CSS ter-scope penuh.
   Tidak ada satu pun aturan CSS yang menyentuh document di luar #sapa-root.
3. Mesin status persis seperti docs/07-WIDGET.md §3, termasuk status offline, blocked, error.
4. Panel dengan tata letak §4. Indikator status agent HARUS menampilkan label dari event SSE
   `status` ("Mencari di dokumentasi"), bukan "sedang mengetik" generik.
5. Renderer markdown SENDIRI yang menghasilkan node DOM. DILARANG memakai v-html atau
   innerHTML. Markdown yang didukung: tebal, miring, daftar, tautan, kode inline.
   Tautan mendapat rel="noopener noreferrer nofollow" dan target="_blank".
6. window.Sapa dengan seluruh metode §5, antrian perintah pra-inisialisasi, dan event yang
   TIDAK PERNAH memuat isi pesan.
7. localStorage dengan fallback berjenjang ke sessionStorage lalu memori. Widget harus tetap
   berfungsi tanpa penyimpanan apa pun.
8. Trigger proaktif, jam operasional, mode offline dengan form tinggalkan pesan.
9. Di sisi Nitro: verifikasi Origin terhadap chatbot_domains (wildcard hanya satu level
   subdomain paling kiri), visitor JWT tanpa PII, rate limit berlapis, relay SSE dengan
   buffer Redis 5 menit untuk replay Last-Event-ID.

E2E YANG HARUS HIJAU: E2E-01, 02, 05, 07, 11, 12, 13.

KRITERIA SELESAI: seluruh daftar periksa docs/07-WIDGET.md §11 lulus. Buat halaman uji
apps/widget/test/host.html yang memuat CSS agresif (Bootstrap + reset custom) untuk
memverifikasi isolasi.
```

---

## Brief M5 — Realtime & inbox operator

```
{{PREAMBEL}}

TASK: T-100 sampai T-113.
Baca docs/04-API-CONTRACT.md §4, docs/02-ARCHITECTURE.md §4, docs/06-DESIGN-SYSTEM.md §5 dan §7.1.

Yang harus ada:
1. WebSocket hub di Nitro dengan crossws: handshake token 60 detik, subscribe dengan
   VALIDASI HAK AKSES per topic (jangan percaya klien), adapter Redis pub/sub agar
   beberapa instance bekerja tanpa sticky session.
2. Presence: heartbeat 20 detik, TTL Redis 45 detik.
3. Handoff lengkap: mode queued, ringkasan otomatis dari /internal/agent/summarize
   (≤80 kata) TERSEDIA SEBELUM operator mengetik, claim dengan penjagaan race
   (UPDATE ... WHERE assigned_to IS NULL RETURNING, cek jumlah baris; kalau 0 → 409).
4. Auto-assign round-robin dan least-busy berdasarkan presence dan max_concurrent.
5. Copilot: SSE, purpose='operator_copilot', TIDAK PERNAH mengisi composer otomatis —
   hanya tombol "Salin ke composer".
6. Inbox tiga kolom dengan virtual scroll. Pintasan keyboard sesuai
   docs/06-DESIGN-SYSTEM.md §7.1, termasuk `?` yang menampilkan daftar pintasan.
7. CONVERSATION SPINE sesuai docs/06-DESIGN-SYSTEM.md §5. Ini elemen khas produk —
   kerjakan dengan cermat: rel 1px, simpul 6×6px untuk peristiwa sistem, simpul cincin
   untuk giliran bot dengan popover biaya, segmen warna warning untuk durasi antrian.
   Tidak dianimasikan.
8. Composable useSocket dengan reconnect exponential backoff (1,2,4,8, maks 30 detik),
   re-subscribe otomatis, dan deduplikasi pesan berdasarkan message id.

E2E YANG HARUS HIJAU: E2E-04, 20, 21, 22, 23, 24. E2E-23 (catatan internal tidak bocor ke
pengunjung) diverifikasi DARI SISI WIDGET, bukan dari kelas CSS di panel operator.

KRITERIA SELESAI: buka widget di satu browser dan panel operator di browser lain.
Eskalasi memunculkan percakapan di antrian < 1 detik dengan ringkasan siap. Klaim dari dua
browser bersamaan: satu berhasil, satu mendapat 409 dengan pesan bahasa Indonesia yang jelas.
```

---

## Brief M6 — Chatbot & versi konfigurasi

```
{{PREAMBEL}}

TASK: T-120 sampai T-128.
Baca docs/03-DATABASE.md §4 (termasuk bentuk JSON appearance/behavior/retrieval/models),
docs/04-API-CONTRACT.md §3.4.

Yang harus ada:
1. Config version immutable setelah published. PATCH hanya boleh pada status draft.
2. Publish menjalankan 5 validasi di docs/04-API-CONTRACT.md §3.4. Validasi kontras aksen
   memakai perhitungan WCAG sungguhan, bukan perkiraan. Kegagalan menghasilkan 422 dengan
   daftar masalah yang bisa dibaca pengguna.
3. Rollback membuat config baru berisi salinan versi lama (jangan mengubah status versi
   lama) — riwayat harus tetap utuh.
4. Diff dua versi: tampilkan perbedaan per field JSON secara terstruktur, bukan diff teks mentah.
5. conversations.config_version_id diisi saat percakapan dibuat, dan percakapan berjalan
   TETAP memakai config lamanya walaupun ada publish baru.
6. Tab Tampilan dengan pratinjau widget hidup dalam iframe memakai preview token. Perubahan
   form memantul ke pratinjau tanpa reload (postMessage).
7. Percakapan pratinjau ditandai metadata.isPreview, tidak masuk antrian operator dan tidak
   masuk analitik, dibersihkan otomatis setelah 24 jam.

E2E YANG HARUS HIJAU: E2E-40, 41, 43.

KRITERIA SELESAI: ubah warna aksen → pratinjau berubah seketika. Terbitkan → percakapan baru
memakai config baru sementara percakapan yang sedang berjalan tetap memakai yang lama
(verifikasi lewat config_version_id di database).
```

---

## Brief M7 — Uji coba & evaluasi

```
{{PREAMBEL}}

TASK: T-140 sampai T-147.
Baca docs/05-AGENT-RAG.md §7, docs/04-API-CONTRACT.md §3.5, docs/06-DESIGN-SYSTEM.md §7.3.

Yang harus ada:
1. Mode trace penuh: setiap node memancarkan event `trace` dengan input, output, durasi,
   dan usage. Skor retrieval yang ditampilkan harus NYATA dari pipeline, bukan disimulasikan.
2. Runner eval dengan metrik dan ambang di docs/05-AGENT-RAG.md §7.1. LLM judge memakai
   rubrik eksplisit, temperature 0, dan biayanya DICATAT di llm_calls dengan
   purpose='eval_judge'.
3. Import dataset dari CSV dengan kolom: question, expected_answer, expected_doc_titles,
   should_escalate, should_refuse, tags.
4. Halaman uji coba: panel config kiri (form terkelompok Persona/Retrieval/Model/Eskalasi),
   chat kanan dengan tab Jejak. Tampilan tab Jejak mengikuti contoh di
   docs/06-DESIGN-SYSTEM.md §7.3 — baris node yang bisa dibuka, tabel skor retrieval,
   dan total biaya di bawah.
5. Halaman dataset yang MEMANDU pembuatan dataset minimum (docs/05-AGENT-RAG.md §7.2)
   dengan progres per kategori: "20 pertanyaan terjawab (12/20)", dst. Jangan berikan
   halaman kosong.
6. Halaman hasil: metrik agregat, tabel per item dengan skor, dan kolom delta terhadap
   run pembanding (hijau/merah dengan tanda, bukan hanya warna).

E2E YANG HARUS HIJAU: E2E-50, 51, 52.

KRITERIA SELESAI: jalankan eval 50 item → progres terlihat → hasil menampilkan seluruh
metrik, biaya total, dan perbandingan dengan run sebelumnya.
```

---

## Brief M8 — Analitik & biaya

```
{{PREAMBEL}}

TASK: T-160 sampai T-168.
Baca docs/03-DATABASE.md §7, docs/04-API-CONTRACT.md §3.6, docs/06-DESIGN-SYSTEM.md §7.4 dan §6.5.

Yang harus ada:
1. Job rollup usage_daily jam 00:15 waktu workspace, PLUS rollup ulang H-1 untuk menangkap
   data yang datang terlambat. Dashboard membaca usage_daily, bukan llm_calls mentah,
   kecuali pada drill-down per percakapan.
2. Endpoint analitik dengan groupBy yang benar-benar dikerjakan di SQL, bukan di memori.
3. Anggaran dengan proyeksi akhir periode berdasarkan laju pemakaian.
4. Komponen MoneyText dan TokenText sesuai docs/06-DESIGN-SYSTEM.md §6.5, dengan
   tabular-nums dan konversi IDR memakai workspaces.usd_idr_rate (BUKAN API kurs eksternal).
5. Grafik biaya: garis, bukan area, tanpa gradien. Kartu metrik tanpa ikon dan tanpa
   panah warna-warni.
6. Drill-down: klik percakapan → tabel llm_calls dengan kolom step, purpose, model,
   token in/out, biaya, latensi.

E2E YANG HARUS HIJAU: E2E-66, 67, 68.

KRITERIA SELESAI: angka di dashboard cocok dengan SUM dari llm_calls untuk periode yang sama
(uji dengan skrip verifikasi). Set anggaran $1 dengan aksi block lalu lampaui → percakapan
baru langsung mode queued dan tidak ada panggilan LLM baru.
```

---

## Brief M9 — Rilis

```
{{PREAMBEL}}

TASK: T-180 sampai T-190.
Baca docs/09-SECURITY-OPS.md SELURUHNYA.

Yang harus ada:
1. API key dengan hashing, prefix untuk ditampilkan, scope, dan rate limit per key.
   Kunci penuh hanya ditampilkan sekali saat dibuat.
2. Webhook dengan HMAC, retry berjenjang (1m/5m/30m/2h/12h), nonaktif otomatis setelah
   20 kegagalan beruntun + email ke Owner.
3. Job retensi sesuai tabel docs/03-DATABASE.md §11, dengan arsip ke S3 sebelum menghapus.
4. OpenTelemetry di kedua service dengan trace_id yang berkorelasi. Atribut span sesuai
   docs/05-AGENT-RAG.md §10. ISI PESAN TIDAK BOLEH masuk atribut span atau log INFO.
5. Metrik Prometheus sesuai docs/09-SECURITY-OPS.md §9.2, lengkap.
6. E2E: seluruh skenario sisa di docs/01-PRD.md §9.3, plus suite nightly di 3 browser dan
   viewport mobile, plus e2e:live terhadap staging dengan Gemini sungguhan dan pagu biaya USD 2.
   Terapkan juga kebijakan flaky (§9.5): retry 1x, pelaporan flaky, label @quarantine,
   pembuatan isu otomatis, dan lint yang menolak test.skip tanpa isu tertaut.
7. Uji beban k6: 50 percakapan bersamaan, verifikasi p95 sesuai target docs/01-PRD.md §6.
8. Dockerfile produksi multi-stage, docker-compose.prod.yml, konfigurasi Nginx dengan
   proxy_buffering off untuk rute SSE dan WebSocket.
9. Runbook operasional dan panduan onboarding workspace sebagai dokumen di docs/.
10. Audit terhadap 15 poin docs/09-SECURITY-OPS.md §8. Laporkan hasilnya poin per poin,
    dengan bukti (perintah yang dijalankan dan keluarannya), bukan sekadar centang.

KRITERIA SELESAI: sistem berjalan di staging dengan TLS, monitoring aktif, E2E hijau, dan
laporan audit keamanan yang jujur — termasuk poin yang BELUM terpenuhi.
```

---

## Brief tambahan — Perbaikan bug

```
{{PREAMBEL}}

BUG: {{ deskripsi }}
LANGKAH REPRODUKSI: {{ langkah }}
PERILAKU YANG DIHARAPKAN: {{ harapan }}

Kerjakan dengan urutan ini:
1. Reproduksi bug. Kalau tidak bisa direproduksi, laporkan itu — jangan menebak perbaikan.
2. Tulis test yang GAGAL karena bug ini, sebelum memperbaiki.
3. Cari akar masalah, bukan gejala. Kalau perbaikan yang benar butuh perubahan lebih besar
   dari yang diminta, jelaskan dulu sebelum mengerjakan.
4. Perbaiki. Test dari langkah 2 harus lulus.
5. Periksa apakah pola bug yang sama ada di tempat lain di basis kode.
6. Laporkan: akar masalah, perbaikan, dan tempat lain yang punya pola serupa.
```

---

## Brief tambahan — Review kode

```
Kamu meninjau PR untuk proyek Sapa. Baca docs/00-INDEX.md dan dokumen yang relevan
dengan perubahan ini.

Periksa dengan urutan prioritas:
1. Isolasi tenant: adakah query pada tabel bertenant tanpa filter workspace_id?
2. Pencatatan biaya: adakah panggilan LLM yang tidak menghasilkan baris llm_calls?
3. Kepatuhan kontrak: apakah endpoint/skema/event sesuai docs/04-API-CONTRACT.md?
   Kalau berbeda, apakah docs diperbarui di PR yang sama?
4. Keamanan: v-html, innerHTML, eval, rahasia hardcoded, permission yang hilang,
   validasi input yang lewat.
5. Kepatuhan desain: radius > 8px, gradien, warna di luar token, teks bukan bahasa Indonesia,
   empty/loading/error state yang tidak ada.
6. Kualitas: placeholder yang tertinggal, console.log, penanganan error yang menelan
   pengecualian, test yang hilang untuk logika baru.

Laporkan temuan dalam tiga kelompok: HARUS DIPERBAIKI, SEBAIKNYA DIPERBAIKI, CATATAN.
Untuk setiap temuan, sebutkan berkas dan baris, jelaskan kenapa itu masalah, dan berikan
perbaikan konkret. Jangan memuji tanpa isi.
```
