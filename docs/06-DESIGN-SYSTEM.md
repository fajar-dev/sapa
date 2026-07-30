# 06 — Design System

## 1. Arah desain

**Subjek:** panel kerja untuk orang yang menangani percakapan pelanggan sepanjang hari, dan
mengawasi biaya AI yang dihitung sampai empat angka di belakang koma.

**Tugas antarmuka:** membuat operator bisa membaca banyak percakapan tanpa lelah, dan membuat
admin bisa melihat ke dalam kepala bot — apa yang dicari, apa yang ditemukan, berapa biayanya.

**Sikap visual:** tenang, padat informasi, seperti alat kerja yang dipakai delapan jam sehari.
Bukan landing page SaaS. Referensi mental: papan kerja redaksi dan panel instrumen — bukan
dashboard demo.

**Yang secara eksplisit dihindari** (permintaan langsung dari pemilik produk):
- Sudut membulat berlebihan. Tidak ada `rounded-2xl`, `rounded-3xl`, atau tombol berbentuk pil.
- Gradien dekoratif. Nol gradien di seluruh aplikasi, termasuk header, kartu, dan tombol.
- Border di mana-mana. Border hanya dipakai saat memisahkan dua permukaan berwarna sama.
- Bayangan tebal, glow, glassmorphism, warna neon, animasi yang tidak punya alasan.
- Ikon besar berwarna-warni sebagai hiasan kartu.

## 2. Palet

Basis netral hangat-dingin yang sedikit condong ke abu kehijauan, dengan satu aksen teal tua.
Satu aksen saja — semua penekanan lain dikerjakan lewat berat font dan ruang, bukan warna.

```css
/* packages/ui-tokens/src/tokens.css */
:root {
  /* Permukaan */
  --surface-base:     #FAFAF9;   /* latar aplikasi */
  --surface-raised:   #FFFFFF;   /* kartu, panel, baris tabel */
  --surface-sunken:   #F2F3F2;   /* input, area kode, latar terpilih */
  --surface-inverse:  #17191A;

  /* Teks */
  --ink-primary:      #16191B;
  --ink-secondary:    #555D61;
  --ink-tertiary:     #878F94;
  --ink-inverse:      #F7F8F7;
  --ink-disabled:     #B3B9BC;

  /* Garis */
  --line-subtle:      #EAEBE9;   /* pemisah dalam kartu */
  --line-default:     #DEE0DD;   /* batas kartu, input */
  --line-strong:      #C3C7C3;   /* input fokus, batas tegas */

  /* Aksen — teal tua, kontras 5.9:1 terhadap putih */
  --accent-strong:    #17594F;
  --accent:           #1F6F63;
  --accent-hover:     #1A5F55;
  --accent-muted:     #E7F0EE;
  --accent-line:      #BFD8D3;

  /* Status */
  --success:          #2C6E49;  --success-muted: #E7F1EA;
  --warning:          #96601B;  --warning-muted: #F6EEE1;
  --danger:           #A63B32;  --danger-muted:  #F7E9E7;
  --info:             #2A5F84;  --info-muted:    #E7EFF5;

  /* Semantik chat */
  --bubble-visitor-bg:   #F2F3F2;
  --bubble-visitor-ink:  #16191B;
  --bubble-assistant-bg: #FFFFFF;
  --bubble-operator-bg:  #E7F0EE;
  --bubble-note-bg:      #F6EEE1;   /* catatan internal */

  /* Elevasi — hanya tiga level, semuanya halus */
  --shadow-sm: 0 1px 2px rgba(16, 24, 22, 0.05);
  --shadow-md: 0 2px 8px rgba(16, 24, 22, 0.07);
  --shadow-lg: 0 8px 24px rgba(16, 24, 22, 0.10);

  /* Radius — batas atas 8px, tanpa pengecualian kecuali avatar */
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-full: 9999px;   /* HANYA untuk avatar dan titik status */
}

.dark {
  --surface-base:     #121415;
  --surface-raised:   #1A1D1E;
  --surface-sunken:   #232728;
  --surface-inverse:  #FAFAF9;

  --ink-primary:      #ECEEEC;
  --ink-secondary:    #A5ACAE;
  --ink-tertiary:     #7C8386;
  --ink-inverse:      #16191B;
  --ink-disabled:     #565C5E;

  --line-subtle:      #26292A;
  --line-default:     #323637;
  --line-strong:      #454A4B;

  --accent-strong:    #6FBFAF;
  --accent:           #4FA697;
  --accent-hover:     #63B7A8;
  --accent-muted:     #17302C;
  --accent-line:      #2C4E48;

  --success: #6BAE85;  --success-muted: #16281D;
  --warning: #D0A163;  --warning-muted: #2B2317;
  --danger:  #D98078;  --danger-muted:  #2C1A18;
  --info:    #79A9CC;  --info-muted:    #16242E;

  --bubble-visitor-bg:   #232728;
  --bubble-assistant-bg: #1A1D1E;
  --bubble-operator-bg:  #17302C;
  --bubble-note-bg:      #2B2317;

  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.35);
  --shadow-md: 0 2px 8px rgba(0, 0, 0, 0.40);
  --shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.50);
}
```

**Aturan pemakaian warna:**
- Aksen dipakai untuk: aksi utama, tautan, indikator terpilih, dan garis "conversation spine".
  Tidak untuk hiasan.
- Status warna hanya dipakai pada elemen berukuran kecil (badge, titik, teks pendek). Jangan
  mewarnai seluruh baris tabel dengan warna status.
- Warna aksen milik pelanggan (`appearance.accent`) hanya berlaku **di dalam widget**, tidak pernah
  memengaruhi panel admin.

## 3. Tipografi

Tiga peran, tiga keluarga. Dipilih agar angka (yang banyak di produk ini) terbaca rapi dan
heading punya karakter tanpa jadi dekoratif.

| Peran | Keluarga | Sumber | Dipakai untuk |
|-------|----------|--------|---------------|
| Display | **Instrument Sans** | Google Fonts (variable) | Judul halaman, judul dialog, angka besar di kartu metrik |
| Teks | **Inter** | Google Fonts (variable) | Semua teks antarmuka, isi pesan chat |
| Mono | **JetBrains Mono** | Google Fonts (variable) | Token, biaya, ID, cuplikan kode, skor retrieval |

Alasan pemilihan: Instrument Sans punya bentuk huruf lebih sempit dan kontras terminal yang lebih
tegas dari Inter, jadi heading terlihat berbeda dari teks tanpa perlu ukuran besar — cocok untuk
antarmuka padat. JetBrains Mono dipakai bukan untuk gaya, tapi karena angka biaya dan token harus
sejajar kolomnya (tabular figures).

```css
--font-display: "Instrument Sans", ui-sans-serif, system-ui, sans-serif;
--font-sans:    "Inter", ui-sans-serif, system-ui, sans-serif;
--font-mono:    "JetBrains Mono", ui-monospace, "SF Mono", monospace;
```

Skala tipe (rem, basis 16px):

| Token | Ukuran | Line-height | Tracking | Berat | Pakai untuk |
|-------|--------|-------------|----------|-------|-------------|
| `display-lg` | 1.75rem | 1.2 | -0.02em | 600 | Judul halaman utama |
| `display-md` | 1.375rem | 1.25 | -0.015em | 600 | Judul seksi, judul dialog |
| `title` | 1rem | 1.4 | -0.005em | 600 | Judul kartu, nama percakapan |
| `body` | 0.875rem | 1.55 | 0 | 400 | Default seluruh UI |
| `body-strong` | 0.875rem | 1.55 | 0 | 500 | Label, penekanan |
| `small` | 0.8125rem | 1.5 | 0 | 400 | Metadata, keterangan |
| `caption` | 0.75rem | 1.4 | 0.01em | 500 | Eyebrow, label kolom tabel (uppercase) |
| `mono-sm` | 0.8125rem | 1.5 | 0 | 400 | Angka, ID |

Semua angka memakai `font-variant-numeric: tabular-nums`. Ini wajib pada tabel biaya dan token.

**Chat memakai ukuran lebih besar dari UI**: isi pesan `0.9375rem / 1.6`. Orang membaca pesan,
bukan memindai — beri mereka ukuran yang manusiawi.

## 4. Ruang & tata letak

Skala spasi 4px: `0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64`.

Kerangka aplikasi:

```
┌──────────┬────────────────────────────────────────────────────────┐
│          │  Topbar 52px — breadcrumb · pencarian · presence · akun │
│ Sidebar  ├────────────────────────────────────────────────────────┤
│  240px   │                                                        │
│          │  Area konten                                           │
│ (56px    │  padding 24px, lebar maks 1440px untuk halaman form,    │
│  saat    │  penuh untuk inbox & tabel                             │
│  ciut)   │                                                        │
└──────────┴────────────────────────────────────────────────────────┘
```

Inbox memakai tiga kolom:

```
┌────────────────┬──────────────────────────────┬──────────────────┐
│ Daftar         │ Percakapan                   │ Konteks          │
│ percakapan     │ (spine + pesan + composer)   │ pengunjung       │
│ 320px          │ fleksibel, isi maks 720px    │ 300px            │
└────────────────┴──────────────────────────────┴──────────────────┘
```
Di bawah 1280px kolom konteks jadi drawer. Di bawah 900px daftar jadi layar terpisah.

Tinggi baris tabel 44px, header 36px. Tabel padat berarti operator melihat lebih banyak tanpa scroll.

## 5. Elemen khas: *conversation spine*

Ini satu-satunya elemen yang boleh "menonjol", dan hanya ada satu di seluruh aplikasi.

Di kolom percakapan, ada rel vertikal setebal 1px berwarna `--line-default` di sisi kiri
(offset 20px). Rel itu bukan hiasan — ia adalah garis waktu terekam:

- **Pesan** menempel di rel tanpa penanda (mereka adalah arus normal).
- **Peristiwa sistem** ditandai simpul persegi 6×6px di atas rel: eskalasi, penugasan, penutupan,
  perubahan mode, peringatan anggaran. Warna simpul mengikuti status.
- **Giliran bot** mendapat simpul cincin (kotak 6×6 dengan isi transparan) yang, saat di-hover,
  membuka popover ringkas: berapa sumber dibaca, confidence, token, biaya, durasi.
- Segmen rel antara "masuk antrian" dan "operator bergabung" digambar dengan warna `--warning`
  — waktu tunggu terlihat sebagai panjang garis, bukan angka yang harus dibaca.

Kegunaannya nyata: supervisor bisa memindai satu percakapan dan langsung melihat di mana bot
mulai kesulitan dan berapa lama pengunjung menunggu. Angka detail tetap ada di panel biaya;
rel hanya membuatnya terlihat.

Aturan pembatas: rel tidak pernah dianimasikan, tidak pernah berwarna aksen kecuali pada elemen
terpilih, dan tidak muncul di widget pengunjung.

## 6. Aturan komponen

### 6.1 Umum
- Radius: tombol & input `--radius-md` (6px), kartu & dialog `--radius-lg` (8px), badge & tag
  `--radius-sm` (4px). Avatar dan titik status `--radius-full`. Tidak ada yang lain.
- Kartu: `background: var(--surface-raised)`, `border: 1px solid var(--line-default)`,
  `box-shadow: var(--shadow-sm)`. Tidak pakai border DAN shadow tebal sekaligus.
- Fokus: `outline: 2px solid var(--accent); outline-offset: 2px`. Jangan hilangkan outline.
  Jangan ganti dengan ring berwarna pudar.
- Transisi: hanya `background-color`, `border-color`, `color`, `opacity`, `transform`.
  Durasi 120ms (mikro) atau 180ms (panel). Easing `cubic-bezier(0.2, 0, 0.2, 1)`.
  Semua dibungkus `@media (prefers-reduced-motion: reduce) { transition: none }`.

### 6.2 Tombol

| Varian | Tampilan | Pakai untuk |
|--------|----------|-------------|
| `primary` | Latar `--accent`, teks putih | Satu per layar. Aksi utama. |
| `secondary` | Latar `--surface-raised`, border `--line-default` | Aksi sekunder |
| `ghost` | Transparan, hover `--surface-sunken` | Aksi dalam toolbar & baris tabel |
| `danger` | Teks `--danger`, border `--danger`; latar solid hanya di dialog konfirmasi | Hapus, blokir |
| `link` | Teks `--accent`, garis bawah saat hover | Navigasi dalam teks |

Ukuran: `sm` 28px, `md` 34px, `lg` 40px. Padding horizontal 12/14/18px. Ikon 16px.

Label tombol memakai kata kerja yang sama dengan hasilnya: tombol "Terbitkan" menghasilkan
toast "Konfigurasi diterbitkan". Bukan "Submit" lalu "Berhasil".

### 6.3 Gelembung pesan
- Bukan gelembung mengambang. Pesan adalah blok dengan latar tipis dan radius 6px, lebar maksimal
  85% kolom, rata kiri semua (termasuk pesan operator). **Jangan** menaruh pesan operator di kanan —
  di panel operator, percakapan dibaca sebagai transkrip, bukan sebagai chat pribadi.
  (Di widget pengunjung, pesan pengunjung memang di kanan — konteksnya berbeda.)
- Header pesan: nama + waktu dalam `small`, warna `--ink-tertiary`.
- Sitasi tampil sebagai chip kecil di bawah teks: `[1] Daftar Harga 2026`, radius 4px,
  latar `--accent-muted`, teks `--accent-strong`. Diklik → popover kutipan.
- Catatan internal memakai latar `--bubble-note-bg` dan label "Catatan internal" — tidak pernah
  hanya dibedakan lewat warna (aksesibilitas).

### 6.4 Tabel data
- Header: `caption` uppercase, `--ink-tertiary`, sticky.
- Zebra striping: **tidak dipakai.** Pemisah baris memakai `--line-subtle` 1px.
- Kolom angka rata kanan, `--font-mono`, tabular.
- Baris bisa dipilih dengan keyboard (↑/↓), Enter membuka.
- Kolom aksi selalu paling kanan, ikon `ghost`, muncul saat hover atau fokus baris.
- Empty state: judul `title`, satu kalimat penjelasan, satu tombol aksi. Tanpa ilustrasi.

### 6.5 Angka biaya & token
Komponen khusus, jangan render manual:
- `<MoneyText usd={0.004999} />` → `$0.0050` dengan tooltip `Rp80` (memakai `usdIdrRate`).
  Nilai < $0.0001 ditampilkan `<$0.0001`.
- `<TokenText in={2431} out={180} />` → `2.431 ↓ / 180 ↑` dengan mono dan tooltip rincian.
- Biaya kumulatif besar memakai pemisah ribuan lokal Indonesia.

### 6.6 Formulir
- Label di atas field, `body-strong`. Tidak ada floating label.
- Teks bantuan di bawah field, `small`, `--ink-tertiary`. Selalu ada pada field yang tidak jelas.
- Error: teks `--danger` di bawah field + border `--danger` pada field. Jangan hanya warna border.
- Validasi jalan saat blur untuk field format (email, telepon), saat submit untuk sisanya.
- Tombol simpan disable saat tidak ada perubahan; tampilkan bar "Ada perubahan belum disimpan"
  yang menempel di bawah saat form kotor.

### 6.7 Toast & dialog
- Toast di kanan bawah, maksimal 3 bertumpuk, hilang 4 detik (error: 8 detik + tombol tutup).
- Dialog konfirmasi untuk aksi merusak menuntut mengetik ulang nama objek jika aksi tidak dapat
  dibatalkan (hapus dokumen KB, hapus workspace).
- Jangan pakai dialog untuk form panjang — pakai halaman atau drawer.

### 6.8 Status & badge

| Konsep | Warna | Ikon Lucide | Label |
|--------|-------|-------------|-------|
| Bot menangani | `--info` | `bot` | Bot |
| Menunggu operator | `--warning` | `clock` (berdenyut 1 detik sekali, hanya di antrian) | Menunggu |
| Ditangani operator | `--accent` | `headphones` | Ditangani |
| Selesai | `--ink-tertiary` | `check` | Selesai |
| Gagal / spam | `--danger` | `ban` | Spam |

Setiap status wajib punya **ikon Lucide + label teks**. Warna tidak pernah jadi satu-satunya
pembawa informasi, dan titik warna polos tanpa ikon tidak diperbolehkan.

## 7. Halaman kunci

### 7.1 Inbox (`/inbox`)
Prioritas: kecepatan mengganti percakapan. Pintasan keyboard wajib:
`j`/`k` naik-turun daftar, `Enter` buka, `a` klaim, `t` transfer, `e` tutup, `/` fokus composer,
`Ctrl+Enter` kirim, `g` lalu `u` ke antrian belum ditugaskan, `?` daftar pintasan.

Daftar percakapan menampilkan: titik status, nama pengunjung, cuplikan pesan terakhir (1 baris),
waktu relatif, badge jumlah belum dibaca, tag. Tidak ada avatar berwarna acak.

Composer: textarea auto-grow maks 6 baris, toolbar tipis — lampiran `(icon:paperclip)`,
balasan cepat `(icon:zap)`, copilot `(icon:sparkles)`, kirim `(icon:send-horizontal)`.
Tombol copilot membuka drawer berisi draf ber-sitasi dengan tombol "Salin ke composer" —
**tidak pernah** mengisi composer otomatis.

### 7.2 Knowledge base (`/knowledge`)
Tabel dokumen dengan kolom: judul, koleksi, sumber, status, jumlah chunk, terakhir diindeks.
Status `processing` menampilkan progress bar tipis 2px di bawah baris, bukan spinner besar.
Detail dokumen: editor markdown kiri, pratinjau chunk kanan, dengan penanda batas chunk.

Halaman `/knowledge/gaps`: daftar klaster pertanyaan tak terjawab, diurutkan frekuensi, dengan
kolom "contoh pertanyaan" dan tombol "Buat draf artikel".

### 7.3 Playground (`/playground`)
Dua panel. Kiri: editor konfigurasi berbentuk form terkelompok (Persona, Retrieval, Model,
Eskalasi), dengan tombol "Bandingkan dengan versi live". Kanan: chat + tab `Jejak`.

Tab `Jejak` adalah alasan halaman ini ada. Tampilkan setiap node sebagai baris yang bisa dibuka:
```
(icon:shield-check)     Guardrail            2 ms      —                       (icon:chevron-right)
(icon:search)           Query understanding  184 ms    flash-lite  400/90   $0.000345  (icon:chevron-right)
(icon:database)         Retrieval            212 ms    —                       (icon:chevron-down)
     Query: "harga paket internet 100 Mbps rumah"
     ┌──────────────────────────────────────────────────────────┐
     │ #  Dokumen              vec    fts    fusi   rerank       │
     │ 1  Daftar Harga 2026    0.84   0.41   0.031  9.0          │
     │ 2  FAQ Berlangganan     0.79   0.00   0.016  7.0          │
     └──────────────────────────────────────────────────────────┘
(icon:message-square)   Answer               1.2 s     flash       3.200/180  $0.006150
(icon:badge-check)      Verifier             430 ms    flash-lite  3.000/120  $0.001200
                        Total                2.0 s                            $0.0095
```

Notasi `(icon:nama)` dalam wireframe dokumen ini berarti **komponen ikon Lucide dengan nama itu**,
bukan teks. Kotak dan garis dalam wireframe hanya menggambarkan tata letak — jangan pernah
menyalin karakter kotak ASCII ke dalam kode.

Arah token dinyatakan lewat ikon `arrow-down` (masuk) dan `arrow-up` (keluar) dengan `aria-label`,
bukan karakter `↓`/`↑`.

### 7.4 Biaya (`/analytics/costs`)
Satu grafik garis (bukan area, bukan gradien) biaya harian, dipecah per model lewat legenda.
Di bawahnya tabel percakapan termahal. Kartu metrik memakai angka besar `display-lg` dengan
label `caption` di atasnya — tanpa ikon, tanpa panah warna-warni; perubahan ditulis
"+12% vs 7 hari lalu" dalam `small`.

### 7.5 Manajemen chatbot (`/chatbots/[id]/appearance`)
Form kiri, pratinjau widget hidup di kanan (iframe ke widget mode preview). Perubahan form
langsung terpantul ke pratinjau tanpa reload.

## 8. Aksesibilitas (non-negosiabel)

- Kontras teks ≥ 4.5:1, elemen UI ≥ 3:1. Verifikasi dengan skrip di CI (`pnpm test:contrast`).
- Semua fungsi bisa dijangkau keyboard. Tidak ada aksi yang hanya bisa lewat hover.
- Dialog dan drawer memerangkap fokus dan mengembalikannya saat ditutup.
- Pesan baru diumumkan lewat `aria-live="polite"` pada kontainer transkrip.
- Field form punya `<label for>` sungguhan, bukan placeholder sebagai label.
- Target sentuh minimal 40×40px di viewport mobile.
- `prefers-reduced-motion` menonaktifkan semua transisi dan animasi titik status.

## 9. Internasionalisasi

`@nuxtjs/i18n` dengan locale `id` (default) dan `en`. Semua string di file locale, tidak ada
teks tertanam di komponen. Format tanggal/angka lewat `Intl` dengan locale aktif; mata uang USD
ditampilkan dalam format `en-US`, rupiah dalam `id-ID`.

Aturan penulisan copy (ikuti, jangan dikira selera):
- Sentence case untuk semua label dan judul. Bukan Title Case.
- Tanpa tanda seru. Tanpa emoji di panel admin.
- Kata kerja aktif: "Simpan perubahan", bukan "Perubahan disimpan" pada tombol.
- Error menjelaskan apa yang terjadi dan langkah berikutnya: "Dokumen gagal diproses karena file
  terenkripsi. Buka proteksi file lalu unggah ulang." Bukan "Terjadi kesalahan."
- Empty state adalah ajakan bertindak: "Belum ada dokumen. Tambahkan artikel pertama agar bot
  punya bahan menjawab." + tombol.
- Nama fitur konsisten: yang di menu tertulis "Basis pengetahuan", di seluruh aplikasi juga
  "Basis pengetahuan" — bukan kadang "Knowledge base", kadang "KB".

Glosarium istilah tetap (pakai persis):

| Konsep | Bahasa Indonesia |
|--------|------------------|
| Knowledge base | Basis pengetahuan |
| Conversation | Percakapan |
| Escalate / handoff | Alihkan ke tim |
| Operator | Agen (di UI) / operator (di kode) |
| Playground | Uji coba |
| Config version | Versi konfigurasi |
| Publish | Terbitkan |
| Rollback | Kembalikan versi |
| Token usage | Pemakaian token |
| Knowledge gap | Celah pengetahuan |
| Canned response | Balasan cepat |

## 10. Aturan implementasi shadcn-vue

- Init: `npx shadcn-vue@latest init` dengan `baseColor: neutral`, `cssVariables: true`,
  `iconLibrary: "lucide"`. Komponen mendarat di `app/components/ui/`.
  Kalau ada komponen shadcn yang datang dengan ikon dari set lain, ganti ke Lucide saat pass
  penyesuaian — jangan biarkan dua set ikon hidup berdampingan.
- **Jangan edit file di `app/components/ui/` secara manual** kecuali untuk menyesuaikan radius dan
  warna ke token di §2. Bungkus dengan komponen sendiri di `app/components/common/` kalau butuh
  perilaku tambahan.
- Setelah `init`, jalankan satu pass penyesuaian: ganti semua `rounded-lg`/`rounded-xl` bawaan
  menjadi `rounded-md`, dan hapus kelas `shadow-lg` pada `card`.
- Komponen yang perlu ditambahkan: `button, input, textarea, label, select, checkbox, switch,
  radio-group, dialog, sheet, dropdown-menu, popover, tooltip, tabs, table, badge, avatar,
  separator, scroll-area, skeleton, sonner, command, collapsible, alert, form, calendar, slider`.
- Tailwind v4: konfigurasi lewat `@theme` di `app/assets/css/tailwind.css`, memetakan token CSS
  di §2 ke nama utilitas (`bg-surface-raised`, `text-ink-secondary`, `border-line-default`).
  Jangan memakai palet warna bawaan Tailwind (`slate-500`, dsb) di kode aplikasi — lint rule
  `no-restricted-syntax` menolaknya.
- `provideSSRWidth(1024)` dipasang di plugin untuk menghindari hydration mismatch pada komponen
  responsif.

## 11. Sistem ikon — Lucide

**Satu-satunya sumber ikon adalah Lucide.** Paket: `lucide-vue-next` untuk `apps/web`.
Untuk `apps/widget`, ikon di-inline sebagai SVG hasil ekstraksi dari Lucide saat build (bukan
impor paket) supaya bundle tetap kecil — sediakan skrip `scripts/build-icons.ts` yang mengambil
hanya ikon yang dipakai widget.

### 11.1 Aturan keras

1. **Dilarang emoji** di antarmuka mana pun — panel admin maupun widget. Emoji dirender berbeda
   di tiap sistem operasi dan tidak bisa diwarnai.
2. **Dilarang karakter ASCII/Unicode sebagai ikon**: `▸ ▾ ● ◦ ✓ × → ↓ ↑ ★ ⚠`. Semuanya punya
   padanan Lucide (`chevron-right`, `chevron-down`, `circle`, `check`, `x`, `arrow-right`,
   `arrow-down`, `arrow-up`, `star`, `triangle-alert`).
3. **Dilarang mencampur set ikon.** Tidak ada Heroicons, Font Awesome, Material Symbols, atau
   SVG buatan sendiri kecuali untuk logo produk dan logo integrasi pihak ketiga.
4. Ikon **selalu berpasangan dengan teks**, kecuali pada tombol ikon di toolbar dan kolom aksi
   tabel — dan di situ `aria-label` wajib ada.
5. Ikon dekoratif mendapat `aria-hidden="true"`. Ikon yang membawa makna mendapat `aria-label`.
6. Ikon tidak pernah menjadi satu-satunya pembeda status; selalu ada label teks.

### 11.2 Ukuran & gaya

```ts
// packages/ui-tokens/src/icons.ts
export const ICON_SIZE = {
  xs: 14,   // inline dalam teks small, chip sitasi
  sm: 16,   // default: tombol, item menu, sel tabel
  md: 20,   // navigasi sidebar, header panel
  lg: 24,   // empty state, dialog
} as const

export const ICON_STROKE = 1.5   // default Lucide 2 terlalu berat untuk UI padat ini
```

Ikon mewarisi `currentColor` — jangan pernah menetapkan `stroke` atau `fill` secara langsung.
Empty state memakai satu ikon `lg` berwarna `--ink-tertiary`, tanpa lingkaran latar, tanpa warna
aksen. Itu satu-satunya tempat ikon boleh berdiri sendiri tanpa teks di sampingnya — dan bahkan
di sana ada judul tepat di bawahnya.

Ikon `loader-2` adalah satu-satunya ikon yang boleh dianimasikan (`animate-spin`), dan animasinya
dimatikan oleh `prefers-reduced-motion`.

### 11.3 Peta ikon aplikasi

Pakai nama ini persis. Jangan mengarang padanan sendiri.

| Konteks | Nama Lucide |
|---------|-------------|
| **Navigasi** | |
| Kotak masuk | `inbox` |
| Basis pengetahuan | `book-open` |
| Celah pengetahuan | `search-x` |
| Uji coba (playground) | `flask-conical` |
| Chatbot | `bot` |
| Analitik | `chart-column` |
| Biaya & anggaran | `wallet` |
| Tim | `users` |
| Peran & izin | `shield` |
| Pengaturan | `settings` |
| Log audit | `history` |
| Kunci API | `key` |
| Webhook | `webhook` |
| Ciutkan sidebar | `panel-left` |
| **Aksi umum** | |
| Tambah | `plus` |
| Ubah | `pencil` |
| Hapus | `trash-2` |
| Simpan / selesai | `check` |
| Tutup / batal | `x` |
| Cari | `search` |
| Saring | `filter` |
| Menu lainnya | `ellipsis` (horizontal) / `ellipsis-vertical` |
| Salin | `copy` |
| Unduh | `download` |
| Unggah | `upload` |
| Muat ulang / indeks ulang | `refresh-cw` |
| Kembalikan versi | `rotate-ccw` |
| Tautan keluar | `external-link` |
| **Percakapan** | |
| Percakapan | `message-square` |
| Kirim | `send-horizontal` |
| Lampiran | `paperclip` |
| Balasan cepat | `zap` |
| Copilot / saran AI | `sparkles` |
| Catatan internal | `sticky-note` |
| Alihkan ke tim | `arrow-right-left` |
| Ambil percakapan | `hand` |
| Tutup percakapan | `circle-check` |
| Buka kembali | `rotate-ccw` |
| Tandai spam | `ban` |
| Tag | `tag` |
| Suka / tidak suka | `thumbs-up` / `thumbs-down` |
| Penilaian CSAT | `star` |
| Operator | `headphones` |
| Pengunjung | `user` |
| **Basis pengetahuan** | |
| Dokumen | `file-text` |
| Koleksi | `folder` |
| Unggah berkas | `file-up` |
| Tambah dari URL | `globe` |
| Potongan (chunk) | `layers` |
| Riwayat versi | `git-branch` |
| **Jejak & teknis** | |
| Guardrail | `shield-check` |
| Pemahaman query | `search` |
| Retrieval | `database` |
| Penyusunan jawaban | `message-square` |
| Verifikasi | `badge-check` |
| Token masuk / keluar | `arrow-down` / `arrow-up` |
| Biaya | `coins` |
| Latensi | `timer` |
| Model | `cpu` |
| **Status & umpan balik** | |
| Sukses | `circle-check` |
| Peringatan | `triangle-alert` |
| Kesalahan | `circle-x` |
| Informasi | `info` |
| Memuat | `loader-2` |
| Menunggu | `clock` |
| Ditangguhkan | `pause` |
| **Tenancy** | |
| Workspace | `building-2` |
| Database tenant | `database` |
| Pemeliharaan / migrasi | `wrench` |
| Cadangan | `archive` |
| **Lain-lain** | |
| Mode terang / gelap | `sun` / `moon` |
| Keluar | `log-out` |
| Undang anggota | `user-plus` |
| Notifikasi | `bell` |
| Bantuan / pintasan | `circle-help` |

**Verifikasi nama sebelum memakai.** Lucide sesekali mengganti nama ikon antar versi
(`help-circle` → `circle-help`, `bar-chart-3` → `chart-column`, `more-horizontal` → `ellipsis`,
`alert-triangle` → `triangle-alert`). Agent HARUS mencocokkan tabel di atas dengan versi Lucide
yang benar-benar terpasang, dan memperbarui tabel ini kalau ada nama yang berbeda — jangan
diam-diam mengganti dengan ikon lain yang maknanya bergeser.

Sediakan `app/components/common/Icon.vue` sebagai satu-satunya pintu masuk:

```vue
<Icon name="inbox" size="sm" />
<Icon name="trash-2" size="sm" aria-label="Hapus dokumen" />
```

Komponen ini memvalidasi nama terhadap daftar putih di `packages/ui-tokens/src/icons.ts` dan
melempar error saat build kalau nama tidak dikenal. Impor langsung dari `lucide-vue-next` di
komponen fitur dilarang lewat lint rule `no-direct-icon-import`.

## 12. Daftar periksa sebelum menyatakan sebuah layar selesai

1. Tidak ada radius > 8px selain avatar/titik.
2. Tidak ada gradien.
3. Tidak ada warna di luar token §2.
4. Semua ikon berasal dari Lucide lewat komponen `<Icon>`; tidak ada emoji dan tidak ada
    karakter ASCII yang dipakai sebagai ikon.
5. Semua teks bahasa Indonesia, sentence case, tanpa tanda seru.
6. Ada empty state, loading state, dan error state — ketiganya, bukan hanya happy path.
7. Bisa dioperasikan penuh dengan keyboard; fokus terlihat.
8. Rapi di 1280px, 1440px, dan 768px.
9. Mode gelap diperiksa, bukan sekadar diasumsikan.
10. Angka memakai mono + tabular.
11. Tidak ada spinner penuh layar; pakai skeleton yang menyerupai bentuk konten.
