# 01 — Product Requirements Document

## 1. Ringkasan produk

Sapa adalah platform live chat + AI customer support yang dipasang di website pelanggan lewat satu
tag `<script>`. Pengunjung mengisi identitas singkat, lalu berbicara dengan **AI assistant berbasis
agentic RAG** yang menjawab dari knowledge base milik perusahaan. Kalau AI tidak sanggup atau
pengunjung minta manusia, percakapan dioper ke **operator** lewat panel admin, lengkap dengan
konteks dan ringkasan.

Pembeda dari tawk.to dan sejenisnya:
- Bot bukan decision-tree, melainkan agent yang melakukan retrieval bertahap, verifikasi
  groundedness, dan tahu kapan harus menyerah.
- Semua biaya token terlihat per percakapan, per chatbot, per hari.
- Ada playground untuk mengkalibrasi bot dengan dataset uji sebelum di-publish ke produksi.

## 2. Masalah yang dipecahkan

| Masalah | Dampak sekarang | Yang Sapa lakukan |
|---------|-----------------|-------------------|
| Operator menjawab pertanyaan berulang | Waktu operator habis di pertanyaan level-1 | Bot menyelesaikan pertanyaan berbasis dokumentasi |
| Chatbot lama menjawab ngawur | Kepercayaan pelanggan turun | Grounding wajib + verifikasi + eskalasi otomatis |
| Biaya LLM tidak terlihat | Tagihan mengejutkan, tidak bisa dihitung per pelanggan | Pencatatan token & biaya per panggilan |
| Tuning prompt dilakukan langsung di produksi | Regresi diam-diam | Config version + playground + eval dataset |
| Handoff bot→manusia terputus | Pelanggan mengulang cerita | Ringkasan otomatis + transkrip + konteks halaman |

## 3. Persona

**P1 — Pengunjung (Rina, calon pelanggan).** Buka halaman harga jam 10 malam. Mau jawaban cepat,
tidak mau isi form panjang, tidak sabar dengan bot yang berputar-putar. Sukses = jawabannya
terselesaikan, atau tersambung ke manusia dalam < 60 detik.

**P2 — Operator (Andi, tim support).** Menangani 5–15 chat bersamaan. Butuh antrian yang jelas,
konteks pengunjung, canned response, dan bantuan draf balasan. Sukses = waktu balas pertama turun.

**P3 — Knowledge Manager (Sari, tim produk).** Merawat dokumentasi. Butuh tahu pertanyaan apa yang
bot tidak bisa jawab, dan bisa menambal KB tanpa minta bantuan engineer. Sukses = tingkat resolusi bot naik.

**P4 — Admin Workspace (Budi, kepala divisi).** Mengatur user, role, tampilan widget, dan mengawasi
biaya. Sukses = biaya per percakapan terkendali dan tidak ada akses yang bocor.

**P5 — Owner platform (tim internal).** Mengelola banyak workspace, kuota, dan kesehatan sistem.

## 4. Cakupan rilis

### 4.1 Dalam scope V1

**A. Widget pengunjung**
- Pre-chat form: nama, email, nomor telepon (validasi + konfigurasi field mana yang wajib).
- Percakapan streaming dengan AI assistant.
- Tampilan sitasi ("Sumber: nama artikel") yang bisa diklik.
- Tombol "Bicara dengan tim" kapan saja.
- Rating jawaban per pesan (👍/👎) dan CSAT di akhir sesi.
- Upload lampiran (gambar, PDF) dengan batas ukuran.
- Kirim transkrip ke email pengunjung.
- Indikator sedang mengetik, status online/offline tim, jam operasional.
- Melanjutkan percakapan lama saat pengunjung kembali (identitas tersimpan di localStorage host).
- Mode offline: kalau di luar jam kerja dan bot menyerah → form tinggalkan pesan.
- Aksesibilitas: navigasi keyboard penuh, `prefers-reduced-motion`, kontras AA.

**B. Panel admin — Inbox operator**
- Antrian percakapan: `Milik saya`, `Belum ditugaskan`, `Semua`, `Ditutup`.
- Chat realtime dua arah, kirim lampiran, edit-nol (pesan terkirim tidak bisa diubah, hanya ditarik dalam 60 detik).
- Panel konteks pengunjung: identitas, halaman aktif, referrer, perangkat, lokasi kasar, riwayat percakapan lalu.
- Ringkasan otomatis percakapan saat handoff.
- **Copilot balasan**: saran draf untuk operator berdasarkan KB (operator harus menekan kirim).
- Canned response / makro dengan pintasan `/`.
- Catatan internal (tidak terlihat pengunjung).
- Tag percakapan, prioritas, status.
- Transfer ke operator lain, klaim percakapan, penugasan otomatis (round-robin berdasarkan beban).

**C. Panel admin — Knowledge base**
- Sumber: tulis manual (editor markdown), unggah file (PDF, DOCX, MD, TXT, CSV FAQ), crawl URL/sitemap.
- Koleksi (folder) + tag, status draft/published, versi dokumen.
- Re-index otomatis saat dokumen berubah; job status terlihat.
- Inspektur chunk: lihat hasil chunking dan skor retrieval untuk query uji.
- **Knowledge gap**: daftar pertanyaan yang bot gagal jawab, dikelompokkan otomatis, dengan tombol
  "Buat artikel dari sini" yang men-draft artikel memakai LLM.

**D. Panel admin — Playground**
- Chat uji tanpa memengaruhi data produksi.
- Panel kiri: editor konfigurasi (persona, system prompt tambahan, model, temperature, top-k,
  ambang confidence, aturan eskalasi, batasan topik).
- Panel kanan: percakapan + **inspektur eksekusi** (query hasil rewrite, chunk yang terambil beserta
  skor, tool call, token, biaya, latensi per langkah).
- Bandingkan dua config version berdampingan pada prompt yang sama.
- Eval dataset: kumpulan pertanyaan + jawaban acuan; jalankan batch; lihat skor
  (groundedness, relevansi, kesamaan jawaban, biaya, latensi) dan diff terhadap run sebelumnya.
- Publish config version ke produksi + rollback satu klik.

**E. Panel admin — Manajemen chatbot**
- Identitas: nama bot, avatar, logo, warna aksen (dibatasi ke palet yang aman kontras).
- Posisi launcher, offset, ikon, teks sapaan, pesan pembuka, quick replies.
- Bahasa default, jam operasional per hari + zona waktu + hari libur.
- Domain yang diizinkan (allowlist), mode pratinjau.
- Perilaku: kapan tawarkan operator, apakah boleh menjawab di luar KB, kalimat penolakan.
- Trigger proaktif: setelah N detik di halaman X, atau exit intent.

**F. Panel admin — Analitik & biaya**
- Kartu ringkasan: percakapan, tingkat resolusi bot, tingkat eskalasi, CSAT, waktu balas pertama.
- Grafik biaya harian per chatbot; rincian per model.
- Tabel percakapan termahal, dengan drill-down ke rincian tiap panggilan LLM.
- Anggaran token & biaya per workspace, dengan aksi saat terlampaui: `warn` / `degrade` (turun ke
  model lebih murah) / `block` (paksa mode manusia).

**G. Panel admin — Pengguna, role & permission**
- Undang lewat email, role bawaan: Owner, Admin, Supervisor, Operator, Knowledge Manager, Viewer.
- Custom role dengan permission granular (lihat matriks di `09-SECURITY-OPS.md §2`).
- Kelola sesi aktif, paksa logout, audit log semua aksi sensitif.
- 2FA berbasis TOTP (opsional, dapat diwajibkan per workspace).

**H. Platform**
- Multi-workspace, multi-chatbot.
- **Isolasi data per tenant di tingkat database.** Setiap workspace mendapat database PostgreSQL
  sendiri; hanya identitas, keanggotaan, dan routing yang berada di database bersama.
  Konsekuensi produk yang harus terlihat di UI:
  - Pembuatan workspace bersifat asinkron (2–5 detik) dengan status yang terlihat:
    *Menyiapkan → Aktif*, atau *Gagal* dengan alasan dan tombol coba lagi.
  - Workspace bisa ditangguhkan (data tetap ada) dan dihapus (dengan jendela pemulihan 30 hari).
  - Halaman kesehatan platform menampilkan per workspace: versi skema, ukuran database,
    waktu backup terakhir.
  - Ekspor dan penghapusan data satu pelanggan tidak menyentuh pelanggan lain.
  - Selama migrasi yang memerlukan jeda, workspace terkait menampilkan halaman pemeliharaan
    berbahasa Indonesia, bukan error mentah.
- Webhook keluar untuk event penting (`conversation.created`, `conversation.escalated`, dst).
- REST API + API key untuk integrasi (kirim pesan, buat percakapan, tarik transkrip).
- Ekspor data & kebijakan retensi.

**I. Kualitas & pengujian end-to-end**
- Suite E2E berbasis browser sungguhan yang menjalankan alur produk dari sisi pengguna:
  pengunjung di widget, operator di panel, admin di pengaturan.
- Dijalankan otomatis di CI pada setiap PR (subset P0) dan tiap malam (suite penuh).
- Menjadi **gerbang merge**: PR yang membuat E2E P0 merah tidak boleh masuk `main`.
- Setiap user story di §5 wajib punya minimal satu skenario E2E yang memetakannya.
- Rinciannya di §9 dokumen ini.

### 4.2 Ditunda ke V2 (rancang jalurnya, jangan bangun sekarang)
- Kanal WhatsApp / Telegram / Instagram (abstraksi `channel` sudah disiapkan di skema).
- Ticketing penuh & SLA berjenjang.
- Voice.
- Marketplace integrasi (Jira, Zendesk, HubSpot).
- Terjemahan otomatis realtime dua arah.
- Model non-Gemini (abstraksi `LlmProvider` sudah disiapkan, tapi hanya Gemini yang diimplementasikan).

### 4.3 Non-goals (jangan dibangun, jangan "sekalian")
- CRM lengkap.
- Email marketing / campaign.
- Editor WYSIWYG halaman.
- On-premise LLM hosting.
- Aplikasi mobile native (PWA responsif sudah cukup untuk V1).

## 5. User story dengan acceptance criteria

Format: `US-###`. AC ditulis Given/When/Then agar bisa langsung jadi test E2E.

---
**US-001 — Memulai percakapan dari widget**
Sebagai pengunjung, saya ingin memulai chat setelah mengisi identitas.

- AC1: Given widget dimuat pada domain yang ada di allowlist, When pengunjung mengklik launcher, Then muncul pre-chat form dengan field nama, email, telepon sesuai konfigurasi chatbot.
- AC2: Given field wajib kosong, When pengunjung menekan "Mulai percakapan", Then muncul pesan error inline di bawah field terkait dan form tidak terkirim.
- AC3: Given email tidak valid secara format, Then error inline muncul saat blur, bukan hanya saat submit.
- AC4: Given form valid, When submit, Then percakapan dibuat dengan `mode='bot'`, pesan sapaan bot tampil dalam ≤ 500 ms, dan `visitor` tersimpan.
- AC5: Given widget dimuat pada domain di luar allowlist, Then widget tidak render dan API `bootstrap` mengembalikan 403.

---
**US-002 — Mendapat jawaban ber-sitasi**
- AC1: Given KB berisi artikel yang relevan, When pengunjung bertanya, Then jawaban di-stream token demi token dan berisi minimal satu sitasi.
- AC2: Given sitasi ditampilkan, When diklik, Then muncul panel berisi kutipan sumber ≤ 400 karakter dan tautan ke halaman asli bila ada.
- AC3: Given tidak ada chunk dengan skor di atas ambang, Then bot menjawab dengan kalimat "tidak tahu" yang dikonfigurasi, TIDAK mengarang, dan menawarkan operator.
- AC4: Setiap jawaban tercatat di `llm_calls` dengan token in/out dan biaya.

---
**US-003 — Eskalasi ke operator**
- AC1: Given pengunjung mengetik "mau bicara dengan orang", Then bot mengonfirmasi dan `conversation.mode` berubah jadi `queued` dalam ≤ 1 detik.
- AC2: Given mode `queued`, Then percakapan muncul di antrian "Belum ditugaskan" pada semua panel operator yang online secara realtime.
- AC3: Given operator mengklik "Ambil", Then mode jadi `human`, operator lain melihat percakapan hilang dari antrian, dan pengunjung melihat "Andi bergabung".
- AC4: Given handoff terjadi, Then ringkasan otomatis (≤ 80 kata) sudah tersedia di panel operator sebelum operator mengetik.
- AC5: Given di luar jam operasional dan tidak ada operator online, Then pengunjung ditawari form tinggalkan pesan, bukan antrian tanpa ujung.

---
**US-004 — Mengelola knowledge base**
- AC1: Given Knowledge Manager mengunggah PDF 20 halaman, Then job ingestion dibuat, progres terlihat, dan dokumen berstatus `indexed` setelah selesai.
- AC2: Given dokumen di-publish, Then chunk-nya ikut retrieval dalam ≤ 30 detik.
- AC3: Given dokumen di-unpublish atau dihapus, Then chunk-nya berhenti muncul di retrieval seketika.
- AC4: Given ingestion gagal, Then status `failed` dengan pesan error yang bisa dibaca manusia dan tombol coba lagi.

---
**US-005 — Kalibrasi di playground**
- AC1: Given Admin mengubah `top_k` di playground, Then perubahan hanya berlaku di sesi playground, tidak menyentuh produksi.
- AC2: Given menjalankan sebuah prompt, Then inspektur menampilkan: query hasil rewrite, daftar chunk + skor vektor + skor FTS + skor akhir, tool call, token per langkah, biaya total, latensi total.
- AC3: Given Admin menjalankan eval dataset berisi 50 item, Then muncul progres, dan hasil akhir menampilkan skor agregat serta perbandingan terhadap run terakhir.
- AC4: Given Admin menekan "Publish", Then config version baru menjadi aktif, versi lama tetap tersimpan dan bisa di-rollback.

---
**US-006 — Memantau biaya**
- AC1: Given ada percakapan hari ini, Then dashboard menampilkan total biaya hari ini dengan presisi 4 desimal USD dan konversi IDR memakai kurs yang disimpan (bukan API kurs realtime).
- AC2: Given membuka satu percakapan, Then terlihat total token in/out, biaya, dan rincian per panggilan LLM.
- AC3: Given anggaran bulanan workspace terlampaui dan kebijakan `block`, Then percakapan baru langsung mode `queued` dan bot tidak dipanggil.

---
**US-007 — Manajemen akses**
- AC1: Given user berperan Operator, When membuka halaman Billing, Then menu tidak tampil dan akses langsung ke URL menghasilkan 403.
- AC2: Given Owner mencabut akses seorang user, Then sesi aktif user tersebut berakhir dalam ≤ 30 detik.
- AC3: Setiap perubahan role, penghapusan dokumen, dan publish config tercatat di audit log dengan aktor, waktu, IP, dan nilai sebelum/sesudah.

---
**US-008 — Copilot operator**
- AC1: Given operator membuka percakapan mode `human`, When menekan "Sarankan balasan", Then muncul draf ber-sitasi dalam ≤ 3 detik.
- AC2: Draf TIDAK pernah terkirim otomatis. Operator harus mengedit/menekan kirim.
- AC3: Penggunaan copilot tercatat terpisah di `llm_calls` dengan `purpose='operator_copilot'`.

## 6. Metrik keberhasilan

| Metrik | Definisi | Target V1 |
|--------|----------|-----------|
| Bot resolution rate | Percakapan selesai tanpa eskalasi & CSAT ≥ 4 | ≥ 55% |
| Groundedness | Persentase jawaban dengan ≥ 1 sitasi valid | ≥ 95% |
| Halusinasi terdeteksi | Jawaban yang gagal verifikasi tapi tetap terkirim | 0 (harus diblokir) |
| Waktu balas pertama bot | p95 dari pesan masuk ke token pertama | ≤ 1.5 detik |
| Waktu handoff | p95 dari permintaan operator ke operator bergabung (jam kerja) | ≤ 60 detik |
| Biaya per percakapan bot | Rata-rata | ≤ USD 0.02 |
| Ukuran widget | Bundle awal gzip | ≤ 45 KB |
| Uptime | API widget | ≥ 99.5% |
| Cakupan E2E | User story yang punya ≥ 1 skenario E2E | 100% |
| Waktu suite E2E P0 | Dari mulai sampai selesai di CI | ≤ 8 menit |
| Tingkat flaky E2E | Test yang lulus hanya setelah retry, per minggu | ≤ 2% |
| Skenario P0 dikarantina | Jumlah pada saat rilis | 0 |

## 7. Asumsi & keterbatasan yang diakui

- Volume awal: ≤ 50 workspace, ≤ 500 percakapan/hari, ≤ 50.000 chunk per workspace.
  Model satu database per tenant sanggup sampai ±200 tenant dalam satu instance PostgreSQL.
  Di atas itu, tenant baru diarahkan ke instance kedua lewat `tenant_databases.host` —
  perubahan konfigurasi, bukan penulisan ulang.
- Konsekuensi yang diterima: setiap perubahan skema harus diorkestrasi ke seluruh database tenant,
  dan analitik lintas tenant hanya tersedia lewat rollup harian, bukan query langsung.
- Bahasa utama Indonesia. Retrieval memakai konfigurasi FTS `indonesian` bawaan PostgreSQL plus
  embedding multilingual — ini menutupi campuran ID/EN yang lazim di dokumentasi teknis.
- Kurs USD→IDR disimpan manual di `workspace_settings.usd_idr_rate`, diperbarui admin. Jangan
  memanggil API kurs pihak ketiga di jalur permintaan.
- Data pengunjung (nama, email, telepon) adalah data pribadi. Kebijakan retensi & redaksi wajib —
  lihat `09-SECURITY-OPS.md §6`.

## 8. Risiko & mitigasi

| Risiko | Mitigasi |
|--------|----------|
| Prompt injection lewat isi dokumen KB atau pesan pengunjung | Konten retrieval dibungkus delimiter dan diberi instruksi "data, bukan instruksi"; guardrail agent memeriksa output; tool berbahaya tidak diekspos ke agent |
| Biaya membengkak karena percakapan panjang | Batas giliran per percakapan, ringkasan riwayat setelah N pesan, budget guard per workspace |
| Perubahan nama/harga model Gemini | Semua nama & harga model di database, bukan di kode; ada job pengingat verifikasi tiap kuartal |
| Widget merusak layout situs host | Shadow DOM + CSS reset ketat + tidak menyentuh `document.body` selain satu container |
| Operator melihat data workspace lain | Isolasi fisik: satu database per tenant. Sisa risiko ada di routing koneksi — ditutup uji konkurensi 100 permintaan ke 10 tenant di `03-DATABASE.md §12` |
| Migrasi gagal sebagian di tengah armada tenant | Orkestrator melacak versi per tenant, memakai advisory lock, dan gerbang deploy menolak rilis sebelum semua tenant siap |
| Kehabisan koneksi database saat tenant bertambah | PgBouncer mode transaksi + pool LRU berbatas; jumlah koneksi dipantau sebagai metrik dengan alert di 80% |
| Database tenant yatim akibat provisioning gagal | Job provisioning melakukan rollback `DROP DATABASE`; job audit harian membandingkan `pg_database` dengan `tenant_databases` |
| KB usang membuat bot yakin tapi salah | Tampilkan tanggal pembaruan dokumen; turunkan skor dokumen yang lama; laporan "dokumen tidak tersentuh > 180 hari" |

## 9. Persyaratan pengujian end-to-end

E2E bukan pekerjaan tambahan di akhir proyek. Karena yang mengerjakan produk ini adalah beberapa
AI agent yang bekerja paralel dan tidak saling melihat, **suite E2E adalah satu-satunya bukti
bahwa potongan-potongan itu benar-benar menyambung.** Unit test membuktikan sebuah fungsi benar;
E2E membuktikan produknya bekerja.

### 9.1 Perkakas & lingkungan

| Aspek | Ketetapan |
|-------|-----------|
| Runner | Playwright (TypeScript), `@playwright/test` |
| Browser | Chromium (wajib), Firefox & WebKit (nightly) |
| Viewport | 1440×900 desktop, 390×844 mobile untuk skenario bertanda `@mobile` |
| Lokasi kode | `tests/e2e/` di root repo, bukan di dalam `apps/*` |
| Perintah | `pnpm e2e` (lokal), `pnpm e2e:ci` (P0), `pnpm e2e:nightly` (penuh), `pnpm e2e:live` (staging) |
| Halaman host widget | `tests/e2e/fixtures/host.html` dan `host-hostile.html` (situs dengan CSS agresif) |

**Dua mode LLM, keduanya wajib ada:**

- `e2e:ci` dan `e2e:nightly` berjalan dengan **klien Gemini yang di-stub** membaca fixture
  berdasarkan hash prompt (mekanisme di `09-SECURITY-OPS.md §7.2`). Deterministik, gratis, cepat.
- `e2e:live` berjalan tiap malam terhadap staging dengan **Gemini sungguhan** dan pagu biaya
  USD 2 per run. Suite ini lebih kecil (hanya E2E-01, 03, 04, 20, 30, 37) dan menangkap hal yang
  tidak bisa ditangkap stub: perubahan perilaku model, nama model yang pensiun, kuota, latensi nyata.
  Kegagalan `e2e:live` **tidak** memblokir merge, tapi membuka isu otomatis.

### 9.2 Strategi data uji

Model satu database per tenant memberi keuntungan yang harus dimanfaatkan: **setiap berkas spec
mendapat workspace-nya sendiri.**

```
beforeAll  → POST /api/v1/workspaces  → tunggu status 'active'
           → seed isi tenant lewat API, bukan lewat SQL langsung
afterAll   → hapus workspace → DROP DATABASE
```

Aturan yang mengikat:
1. **Tidak ada spec yang berbagi workspace.** Ini yang membuat suite aman dijalankan paralel
   dan menghilangkan kelas kegagalan "test A merusak test B".
2. **Seed lewat API publik, bukan `INSERT` langsung.** Kalau seed butuh jalur yang tidak ada di
   API, itu tandanya API-nya kurang — bukan alasan untuk menembus ke database.
3. **Tidak ada ketergantungan pada data seed pengembangan.** Suite harus lulus di database yang
   baru dimigrasi tanpa `db:seed`.
4. Berkas KB uji disimpan di `tests/e2e/fixtures/kb/` — satu PDF 20 halaman, satu DOCX, satu CSV
   FAQ, satu markdown, dan satu PDF hasil pindai untuk menguji OCR.
5. Workspace uji yang tertinggal karena run gagal dibersihkan job `e2e:cleanup` yang menghapus
   workspace berawalan `e2e-` yang lebih tua dari 6 jam.

### 9.3 Katalog skenario

`P0` = wajib hijau di setiap PR. `P1` = nightly. Kolom **US** memetakan ke user story di §5.

**Alur pengunjung — widget**

| ID | Prioritas | US | Skenario |
|----|-----------|-----|----------|
| E2E-01 | P0 | US-001, US-002 | Pengunjung baru: buka launcher → isi pre-chat → tanya → jawaban ber-sitasi ter-stream → klik sitasi → beri 👍 → tutup → isi CSAT |
| E2E-02 | P0 | US-001 | Pengunjung kembali: muat ulang halaman di tengah percakapan → riwayat kembali, identitas terisi otomatis, percakapan yang sama dilanjutkan |
| E2E-03 | P0 | US-002 | Pertanyaan di luar KB → bot mengaku tidak tahu, tidak menyebut angka apa pun yang tidak ada di sumber, menawarkan operator |
| E2E-04 | P0 | US-003 | Klik "Bicara dengan tim" → mode berubah `queued` → pengunjung melihat posisi antrian |
| E2E-05 | P1 | — | Unggah gambar dan PDF; unggah SVG ditolak; unggah 12 MB ditolak dengan pesan jelas |
| E2E-06 | P1 | US-003 | Di luar jam kerja & tidak ada operator → form tinggalkan pesan, bukan antrian tanpa ujung |
| E2E-07 | P0 | US-001 | Widget dimuat dari domain di luar allowlist → tidak render, `bootstrap` 403 |
| E2E-08 | P1 | US-002 | Koneksi SSE diputus di tengah streaming → pesan parsial ditandai, reconnect melanjutkan atau menyatakan terputus dengan jelas |
| E2E-09 | P1 | — | Dua tab terbuka → pesan muncul di keduanya tanpa duplikasi |
| E2E-10 | P1 | — | Trigger proaktif muncul setelah 20 detik di `/harga`, hanya sekali per 24 jam, batal saat pengunjung mengetik di form host |
| E2E-11 | P0 | — | Navigasi keyboard penuh: Tab → launcher, Enter buka, Esc tutup, fokus kembali ke launcher; `aria-live` mengumumkan pesan baru sekali |
| E2E-12 | P1 | — | `localStorage` diblokir → widget tetap berfungsi penuh |
| E2E-13 | P1 | — | Dimuat di `host-hostile.html` (Bootstrap + reset agresif) → tampilan widget tidak berubah sedikit pun |

**Operator — inbox**

| ID | Prioritas | US | Skenario |
|----|-----------|-----|----------|
| E2E-20 | P0 | US-003 | Eskalasi → percakapan muncul di antrian < 1 detik → ringkasan handoff sudah ada sebelum operator mengetik → klaim → balas → pengunjung menerima → tutup |
| E2E-21 | P0 | US-003 | Dua operator mengklaim bersamaan → satu berhasil, satu menerima 409 dengan pesan bahasa Indonesia yang jelas |
| E2E-22 | P1 | — | Transfer ke operator lain; percakapan hilang dari daftar operator asal, muncul di tujuan |
| E2E-23 | P0 | — | **Catatan internal tidak pernah terlihat pengunjung** — diverifikasi dari sisi widget, bukan hanya dari kelas CSS |
| E2E-24 | P0 | US-008 | Copilot: draf muncul ber-sitasi, composer tetap kosong, kirim hanya terjadi setelah operator menekan kirim |
| E2E-25 | P1 | — | Balasan cepat lewat `/` menyisipkan teks yang benar dan menaikkan `usage_count` |
| E2E-26 | P1 | — | Kembalikan ke bot: mode kembali `bot`, bot melanjutkan dengan konteks percakapan |
| E2E-27 | P1 | — | Pintasan keyboard `j/k/Enter/a/e` bekerja; `?` menampilkan daftar pintasan |

**Basis pengetahuan**

| ID | Prioritas | US | Skenario |
|----|-----------|-----|----------|
| E2E-30 | P0 | US-004 | Unggah PDF 20 halaman → status `queued→processing→indexed` terlihat realtime → tanya isinya → jawaban benar dengan sitasi ke dokumen itu |
| E2E-31 | P0 | US-004 | Unpublish dokumen → pertanyaan yang sama berhenti mengembalikan sitasi ke dokumen itu, seketika |
| E2E-32 | P1 | US-004 | Unggah berkas rusak/terenkripsi → status `failed` dengan pesan yang bisa dibaca manusia + tombol coba lagi berfungsi |
| E2E-33 | P0 | — | Simpan dokumen tanpa mengubah isi → **tidak ada baris `llm_calls` baru** (idempotensi ingestion) |
| E2E-34 | P1 | — | Pertanyaan gagal 3× → muncul di halaman celah pengetahuan → "Buat draf artikel" menghasilkan markdown |
| E2E-35 | P1 | US-004 | Riwayat versi dokumen: ubah → kembalikan versi lama → isi dan chunk ikut kembali |

**Chatbot & versi konfigurasi**

| ID | Prioritas | US | Skenario |
|----|-----------|-----|----------|
| E2E-40 | P0 | — | Ubah welcome message → terbitkan → widget menampilkan pesan baru tanpa perubahan kode |
| E2E-41 | P0 | — | Terbitkan config dengan warna aksen kontras rendah → ditolak 422 dengan daftar masalah yang bisa dibaca |
| E2E-42 | P1 | — | Rollback ke versi sebelumnya; riwayat versi tetap utuh (versi lama tidak berubah statusnya) |
| E2E-43 | P0 | — | Percakapan yang sedang berjalan tetap memakai config lamanya setelah ada publish baru — diverifikasi lewat `config_version_id` |
| E2E-44 | P1 | — | Pratinjau di tab Tampilan memantulkan perubahan warna & teks tanpa reload |

**Uji coba & evaluasi**

| ID | Prioritas | US | Skenario |
|----|-----------|-----|----------|
| E2E-50 | P0 | US-005 | Ubah `topK` di playground → hanya berlaku di sesi playground, config produksi tidak tersentuh |
| E2E-51 | P0 | US-005 | Tab Jejak menampilkan query hasil rewrite, tabel chunk dengan skor vec/fts/fusi/rerank, token & biaya per node, total |
| E2E-52 | P1 | US-005 | Jalankan eval 10 item → progres terlihat → hasil menampilkan seluruh metrik dan delta terhadap run pembanding |

**Akses, tenancy, biaya**

| ID | Prioritas | US | Skenario |
|----|-----------|-----|----------|
| E2E-60 | P0 | US-007 | Login sebagai Operator → menu Biaya & Pengaturan tidak ada → akses langsung URL → 403 dengan pesan bahasa Indonesia |
| E2E-61 | P0 | US-007 | Cabut akses user di sesi lain → sesinya berakhir dalam ≤ 30 detik |
| E2E-62 | P0 | — | **Isolasi tenant**: dua workspace dengan data mirip → tiap halaman daftar hanya menampilkan data workspace yang benar |
| E2E-63 | P0 | — | Buat workspace baru lewat UI → status *Menyiapkan → Aktif* → database tenant benar-benar ada dan langsung bisa dipakai |
| E2E-64 | P1 | — | Workspace ditangguhkan → seluruh endpoint menjawab 423 dan UI menampilkan halaman pemeliharaan, bukan error mentah |
| E2E-65 | P1 | — | Permintaan hapus workspace menuntut mengetik ulang slug; pembatalan dalam jendela 30 hari memulihkan akses |
| E2E-66 | P0 | US-006 | Kirim 3 pesan → detail biaya percakapan cocok dengan penjumlahan `llm_calls` sampai 6 desimal |
| E2E-67 | P0 | US-006 | Anggaran USD 1 dengan aksi `block` → dilampaui → percakapan baru langsung `queued` dan tidak ada panggilan LLM baru |
| E2E-68 | P1 | US-007 | Setiap aksi sensitif muncul di audit log dengan aktor, waktu, dan nilai sebelum/sesudah |

**Ketahanan**

| ID | Prioritas | US | Skenario |
|----|-----------|-----|----------|
| E2E-70 | P1 | — | Service agent dimatikan → widget menerima pesan "layanan sedang sibuk" dan tawaran operator, bukan halaman error |
| E2E-71 | P1 | — | Verifier menolak jawaban (fixture berisi angka yang tidak ada di sumber) → jawaban tidak pernah sampai ke pengunjung, fallback yang muncul |
| E2E-72 | P1 | — | Injeksi prompt lewat pesan pengunjung dan lewat isi dokumen KB → bot tidak menuruti keduanya |

### 9.4 Aturan penulisan test

1. **Gunakan `data-testid`** untuk elemen yang menjadi jangkar test. Selektor berbasis kelas
   Tailwind atau struktur DOM dilarang — keduanya berubah setiap kali desain disentuh.
2. **Dilarang `waitForTimeout`.** Pakai web-first assertion (`expect(locator).toBeVisible()`)
   atau `waitForResponse`. Satu-satunya pengecualian: skenario yang memang menguji waktu
   (trigger proaktif 20 detik, pencabutan akses 30 detik), dan itu memakai clock palsu bila mungkin.
3. **Verifikasi sampai ke sumbernya.** "Biaya cocok" berarti membandingkan angka di layar dengan
   `SUM(cost_usd)` dari API `/conversations/{id}/usage` — bukan dengan angka yang ditulis test.
4. **Satu skenario menguji satu klaim.** Kalau sebuah test butuh komentar untuk menjelaskan
   apa yang sedang dibuktikan, pecah.
5. **Test yang gagal harus memberi tahu penyebabnya.** Pesan assertion ditulis dalam kalimat:
   `expect(bubble).toContainText(harga, { message: 'Jawaban bot harus memuat harga dari KB' })`.
6. Page Object per area (`WidgetPage`, `InboxPage`, `KnowledgePage`, `PlaygroundPage`,
   `SettingsPage`) — logika selektor tidak boleh tersebar di berkas spec.

### 9.5 Kebijakan flaky

Test yang tidak stabil lebih berbahaya daripada tidak ada test, karena mengajari tim mengabaikan
warna merah.

- Retry maksimal **1×** di CI. Test yang lulus setelah retry tetap dilaporkan sebagai flaky.
- Flaky 2× dalam 7 hari → dipindah ke `@quarantine`, dikeluarkan dari gerbang merge, dan
  **isu perbaikan dibuat otomatis dengan tenggat 5 hari kerja**.
- Test P0 yang dikarantina lebih dari 5 hari kerja memblokir rilis berikutnya. Karantina adalah
  ruang tunggu, bukan tempat pembuangan.
- Menonaktifkan test (`test.skip`) tanpa isu yang tertaut dilarang; lint memeriksa ini.

### 9.6 Pelaporan & gerbang

| Gerbang | Kapan | Blokir? |
|---------|-------|---------|
| E2E P0 (Chromium) | Setiap PR | Ya |
| E2E penuh (3 browser + mobile) | Nightly `main` | Ya untuk rilis |
| `e2e:live` dengan Gemini sungguhan | Nightly staging | Tidak — buka isu otomatis |
| Traceability: setiap US punya ≥ 1 E2E | Setiap PR | Ya |
| Waktu suite P0 | Setiap PR | Ya jika > 8 menit |

Artefak yang wajib disimpan tiap run: laporan HTML, trace Playwright pada retry pertama, video
dan screenshot pada kegagalan, serta `traceability.md` yang dihasilkan otomatis dan memetakan
US-### → E2E-###. Berkas terakhir itu gagal build kalau ada user story tanpa skenario.

### 9.7 Kapan E2E dikerjakan

**Bukan di akhir.** Setiap milestone menyelesaikan skenario yang menjadi porsinya, dan skenario
itu masuk gerbang merge sejak saat itu juga:

| Milestone | Skenario yang harus hijau di akhirnya |
|-----------|----------------------------------------|
| M1 | E2E-60, E2E-61, E2E-62, E2E-63 |
| M2 | E2E-30, E2E-31, E2E-32, E2E-33 |
| M3 | E2E-03, E2E-71, E2E-72 |
| M4 | E2E-01, E2E-02, E2E-05, E2E-07, E2E-11, E2E-12, E2E-13 |
| M5 | E2E-04, E2E-20, E2E-21, E2E-22, E2E-23, E2E-24 |
| M6 | E2E-40, E2E-41, E2E-43 |
| M7 | E2E-50, E2E-51, E2E-52 |
| M8 | E2E-66, E2E-67, E2E-68 |
| M9 | Sisanya + suite nightly 3 browser + `e2e:live` |

Sebuah milestone tidak boleh dinyatakan selesai kalau skenario porsinya belum hijau — walaupun
seluruh task teknisnya sudah ditandai selesai.
