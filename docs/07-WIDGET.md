# 07 — Spesifikasi Widget

## 1. Cara pasang

Snippet yang diberikan ke pelanggan (halaman `/chatbots/[id]/install`):

```html
<script>
  window.SapaSettings = { publicKey: "sk_pub_a1b2c3d4" };
  (function(){
    var s = document.createElement("script");
    s.src = "https://cdn.sapa.id/embed/v1/sapa.js";
    s.async = true; s.defer = true;
    document.head.appendChild(s);
  })();
</script>
```

Varian lanjutan dengan identifikasi pengguna dari sistem host:

```html
<script>
  window.SapaSettings = {
    publicKey: "sk_pub_a1b2c3d4",
    visitor: {
      externalId: "cust_10293",
      name: "Rina Wijaya",
      email: "rina@example.com",
      phone: "+628123456789",
      // hash HMAC-SHA256 dari externalId dengan secret workspace, dibuat di server host.
      // Jika ada dan valid, pre-chat form dilewati dan identitas dipercaya.
      signature: "a3f9…"
    },
    attributes: { paket: "Home 100", pelanggan_sejak: "2023-04" },
    locale: "id",
    hideLauncher: false
  };
</script>
```

Aturan keamanan: `visitor` tanpa `signature` diperlakukan sebagai **saran**, bukan kebenaran —
pre-chat form tetap muncul dengan field terisi. Dengan signature valid, form dilewati.

## 2. Arsitektur runtime

```
sapa.js (loader, ≤ 4 KB gzip)
  ├─ baca window.SapaSettings
  ├─ cek localStorage: sapa:visitorToken, sapa:conversationId
  ├─ buat <div id="sapa-root"> + attachShadow({mode:'closed'})
  ├─ inject <style> hasil build (CSS ter-scope di shadow root)
  ├─ render launcher (Preact-ringan? TIDAK — pakai Vue 3 yang sama, lihat catatan)
  └─ panel percakapan dimuat lazy saat launcher pertama kali diklik
```

**Keputusan bundling:** launcher dan panel dipisah menjadi dua chunk.
- `sapa.js` — loader + launcher, dimuat selalu. Target ≤ 12 KB gzip.
- `sapa-panel.[hash].js` — Vue runtime + UI percakapan, dimuat saat launcher diklik atau
  saat trigger proaktif aktif. Target ≤ 45 KB gzip.

Anggaran total di `01-PRD.md §6` (45 KB) mengacu pada payload awal; panel boleh lebih besar
karena dimuat setelah interaksi.

**Shadow DOM `mode: 'closed'`** agar skrip halaman host tidak bisa mengubah isi widget.
Semua CSS di-inject ke dalam shadow root; tidak ada satu pun aturan CSS yang menyentuh
`document` di luar `#sapa-root`.

Isolasi tambahan yang wajib:
- `all: initial` pada elemen host, lalu bangun ulang gaya dari nol.
- `z-index: 2147483000` (bukan `2147483647` — sisakan ruang untuk elemen host yang lebih penting,
  misalnya banner konsen cookie).
- Font dimuat lewat `@font-face` di dalam shadow root, dengan `font-display: swap` dan fallback
  sistem. Kalau jaringan lambat, widget tetap terbaca.
- Tidak menambahkan event listener global selain satu `resize` dan satu `visibilitychange`,
  keduanya di-`passive`.

## 3. Mesin status widget

```
                 ┌────────────┐
                 │  loading   │ bootstrap()
                 └─────┬──────┘
        gagal ◀────────┤
                       ▼
                 ┌────────────┐   klik launcher   ┌───────────────┐
                 │  collapsed │──────────────────▶│    prechat    │
                 │ (launcher) │◀──────────────────│ (form identitas)│
                 └─────┬──────┘   tutup           └───────┬───────┘
   ada percakapan aktif│                                  │ submit valid
                       └──────────────┐                   ▼
                                      │            ┌───────────────┐
                                      └───────────▶│  conversing   │
                                                   │  mode: bot    │
                                                   └───┬───────┬───┘
                                    minta operator     │       │ bot menjawab
                                                       ▼       │
                                                ┌───────────┐  │
                                                │  queued   │  │
                                                └─────┬─────┘  │
                                    operator bergabung│        │
                                                      ▼        │
                                                ┌───────────┐  │
                                                │   human   │  │
                                                └─────┬─────┘  │
                                                      │        │
                                    ditutup / selesai ▼        ▼
                                                ┌─────────────────┐
                                                │      csat       │
                                                └────────┬────────┘
                                                         ▼
                                                ┌─────────────────┐
                                                │     closed      │
                                                └─────────────────┘

  Status khusus:  offline (di luar jam kerja & tidak ada operator) → form tinggalkan pesan
                  blocked (visitor.is_blocked) → widget tidak render
                  error  (bootstrap gagal) → launcher tetap muncul, panel menampilkan pesan + retry
```

## 4. Tampilan panel

Ukuran desktop: lebar 380px, tinggi `min(620px, calc(100vh - 120px))`, jarak 20px dari tepi.
Mobile (< 480px): layar penuh dengan `100dvh` (bukan `100vh` — hindari bar browser memotong input).

Struktur:

```
┌──────────────────────────────────────────┐
│ [logo] Nama chatbot   (icon:circle) Online│ header 56px, warna aksen pelanggan
│        Biasanya balas < 1 menit  (icon:x) │
├──────────────────────────────────────────┤
│                                          │
│  ┌────────────────────────────┐          │  pesan bot: kiri, latar putih,
│  │ Halo. Ada yang bisa kami   │          │  radius 6px, border 1px
│  │ bantu?                     │          │
│  └────────────────────────────┘          │
│  [1] Daftar Harga 2026                   │  chip sitasi
│                                          │
│          ┌──────────────────────────┐    │  pesan pengunjung: kanan,
│          │ Berapa harga 100 Mbps?   │    │  latar aksen 8% opacity
│          └──────────────────────────┘    │
│                                          │
│ (icon:loader-2) Mencari di dokumentasi   │  indikator status agent
├──────────────────────────────────────────┤
│ [Cara berlangganan] [Gangguan]           │  quick replies (hilang setelah pesan pertama)
├──────────────────────────────────────────┤
│ Tulis pertanyaan… (icon:paperclip)(icon:send-horizontal) │ composer
├──────────────────────────────────────────┤
│ Bicara dengan tim  ·  Didukung Sapa      │  footer 32px
└──────────────────────────────────────────┘
```

Detail yang wajib:
- **Indikator status agent** menampilkan label dari event SSE `status`, bukan "sedang mengetik"
  generik. Pengunjung melihat "Mencari di dokumentasi" lalu "Menyusun jawaban" — ini menurunkan
  kecemasan menunggu secara nyata.
- Streaming teks muncul token demi token dengan kursor blok tipis di ujung. Tanpa efek ketik palsu.
- Chip sitasi muncul setelah jawaban selesai, bukan di tengah streaming.
- Tombol "Bicara dengan tim" selalu ada di footer, tidak disembunyikan di menu.
- Saat `queued`: tampilkan posisi antrian dan estimasi, perbarui lewat WebSocket.
- Saat `human`: header berganti menampilkan nama & avatar operator.
- Reaksi `(icon:thumbs-up)` / `(icon:thumbs-down)` muncul saat hover/fokus pesan bot.
  `thumbs-down` membuka pilihan alasan singkat
  (tidak menjawab pertanyaan / informasi salah / terlalu panjang / lainnya).

## 5. API JavaScript untuk situs host

```js
window.Sapa = {
  open(),                     // buka panel
  close(),
  toggle(),
  isOpen(): boolean,
  identify(visitor),          // { externalId, name, email, phone, signature }
  setAttributes(obj),         // atribut kustom, dikirim saat percakapan dibuat
  sendMessage(text),          // kirim pesan atas nama pengunjung (butuh percakapan aktif)
  startConversation(opts),    // lewati launcher, langsung buka & mulai
  showLauncher(), hideLauncher(),
  setLocale("id" | "en"),
  reset(),                    // hapus state lokal, akhiri sesi
  on(event, handler),         // lihat tabel di bawah
  off(event, handler),
  version: "1.0.0"
};
```

Perintah yang dipanggil sebelum widget selesai dimuat masuk antrian
(`window.SapaQueue`) dan dieksekusi setelah siap — pola yang sama dengan snippet analitik.

Event yang dipancarkan ke host:

| Event | Payload | Kegunaan |
|-------|---------|----------|
| `ready` | `{ version }` | Host tahu API sudah aman dipanggil |
| `open` / `close` | `{}` | Analitik host |
| `conversation:started` | `{ conversationId }` | Konversi |
| `message:sent` | `{ role, length }` | Analitik (tanpa isi pesan) |
| `handoff:requested` | `{ reason }` | Trigger internal host |
| `conversation:closed` | `{ conversationId, csat }` | Analitik |
| `error` | `{ code }` | Diagnostik |

**Payload event tidak pernah memuat isi pesan.** Situs host bisa saja punya skrip pihak ketiga.

## 6. Penyimpanan lokal

Kunci di `localStorage` (bukan cookie, agar tidak terkirim ke domain host):

| Kunci | Isi | TTL |
|-------|-----|-----|
| `sapa:v1:token` | visitor JWT | 24 jam, di-refresh saat bootstrap |
| `sapa:v1:conversation` | ID percakapan aktif | sampai ditutup |
| `sapa:v1:visitor` | `{ name, email, phone }` untuk mengisi form otomatis | 30 hari |
| `sapa:v1:unread` | jumlah belum dibaca | sesi |
| `sapa:v1:launcherSeen` | apakah trigger proaktif sudah tampil | 24 jam |

Kalau `localStorage` tidak tersedia (mode privat ketat), turun ke `sessionStorage`, lalu ke
memori. Widget HARUS tetap berfungsi tanpa penyimpanan apa pun.

Metode `reset()` dan tombol "Akhiri percakapan" menghapus semua kunci di atas.

## 7. Trigger proaktif

Dievaluasi di klien memakai `proactiveTrigger` dari respons bootstrap.

Kondisi yang didukung:
```jsonc
{
  "urlMatch": "/harga*",           // glob terhadap pathname
  "secondsOnPage": 20,
  "scrollPercent": 60,
  "exitIntent": true,              // pointer keluar lewat atas viewport (desktop saja)
  "visitorIsNew": true,
  "onlyDuringBusinessHours": true
}
```
Semua kondisi yang diisi harus terpenuhi (AND). Trigger hanya tampil sekali per 24 jam per
pengunjung, tidak pernah tampil kalau panel sudah pernah dibuka di sesi itu, dan langsung
dibatalkan kalau pengunjung mulai mengetik di form halaman host.

Tampilan trigger: gelembung pesan kecil di atas launcher dengan tombol tutup. Bukan panel penuh
yang muncul tiba-tiba.

## 8. Performa

Anggaran yang harus diverifikasi di CI (`pnpm --filter widget size`):

| Metrik | Anggaran |
|--------|----------|
| `sapa.js` gzip | ≤ 12 KB |
| `sapa-panel.js` gzip | ≤ 45 KB |
| CSS gzip | ≤ 8 KB |
| Waktu sampai launcher terlihat | ≤ 300 ms setelah skrip dieksekusi |
| Dampak pada LCP halaman host | 0 ms (skrip `async`, tidak menyentuh layout) |
| Permintaan jaringan sebelum interaksi | 2 (skrip + bootstrap) |

Aturan pendukung:
- Skrip dimuat `async defer`; render launcher ditunda ke `requestIdleCallback` (fallback
  `setTimeout 1`) agar tidak bersaing dengan render halaman host.
- Font dan ikon di-inline sebagai subset, bukan permintaan terpisah.
- Ikon berupa SVG inline, tanpa library ikon.
- Tidak ada polyfill untuk browser di luar target (2 versi terakhir Chrome, Firefox, Safari, Edge).

## 9. Keamanan widget

- **Origin check.** `bootstrap` memverifikasi `Origin` request terhadap `chatbot_domains`.
  Wildcard hanya di subdomain paling kiri. `localhost` diizinkan hanya untuk chatbot berstatus
  non-produksi.
- **Visitor JWT** memuat `{ sub: visitorId, wid: workspaceId, cid: chatbotId, exp }`, ditandatangani
  HS256 dengan `VISITOR_JWT_SECRET`. Tidak memuat email atau nama.
- **Tidak ada rahasia di bundle.** `publicKey` memang publik dan hanya berguna dari domain terdaftar.
- **Sanitasi tampilan.** Isi pesan dirender sebagai teks, bukan HTML. Markdown yang didukung
  terbatas: `**tebal**`, `*miring*`, daftar, tautan, blok kode inline. Renderer memakai parser
  sendiri yang menghasilkan node DOM — **bukan `v-html`**. Tautan otomatis mendapat
  `rel="noopener noreferrer nofollow"` dan `target="_blank"`.
- **Rate limit sisi klien** sebagai lapis pertama (tombol kirim disable 500ms setelah kirim),
  dengan lapis sebenarnya di server.
- **Upload** diverifikasi tipe MIME di server berdasarkan magic bytes, bukan ekstensi atau
  header `Content-Type` dari klien.
- **CSP-friendly.** Widget tidak memakai `eval`, `new Function`, atau inline style dinamis
  yang butuh `unsafe-inline`. Style dinamis (warna aksen) disuntikkan lewat CSS custom property
  pada elemen host, bukan string CSS.

## 10. Mode pratinjau untuk admin

Halaman `/chatbots/[id]/appearance` menyematkan widget dalam iframe dengan
`?preview=<previewToken>`. Dalam mode ini:
- Percakapan ditandai `metadata.isPreview = true` dan tidak masuk analitik atau antrian operator.
- Panggilan LLM tetap dilakukan (agar pratinjau jujur) tapi dicatat dengan `purpose='playground'`.
- Data pratinjau dibersihkan otomatis setelah 24 jam.

## 11. Daftar periksa penerimaan widget

1. Dipasang di halaman dengan CSS agresif (Bootstrap + reset custom) — tampilan tidak berubah.
2. Dipasang di halaman dengan `z-index` tinggi milik host — widget tetap di atas, tapi tidak
   menutupi banner konsen cookie.
3. Dimuat dengan JavaScript pihak ketiga yang memodifikasi `Array.prototype` — widget tetap jalan.
4. `localStorage` diblokir — widget tetap jalan.
5. Koneksi lambat (throttle Slow 3G) — launcher muncul < 3 detik, panel menampilkan skeleton.
6. Streaming di belakang proxy yang buffering — SSE tetap sampai (verifikasi header
   `X-Accel-Buffering: no`).
7. Navigasi keyboard penuh: Tab ke launcher, Enter buka, Esc tutup, fokus kembali ke launcher.
8. Pembaca layar mengumumkan pesan bot baru satu kali, bukan mengulang seluruh transkrip.
9. Refresh halaman di tengah percakapan — riwayat kembali, streaming yang terputus dilanjutkan
   atau ditandai terputus dengan jelas.
10. Dua tab terbuka bersamaan — pesan muncul di keduanya lewat WebSocket, tanpa duplikasi.
