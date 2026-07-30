# PROMPTS.md — template siap tempel untuk Antigravity CLI

**Penempatan berkas:**

| Berkas | Taruh di |
|---|---|
| `AGENTS.md` | root repo (`sapa/AGENTS.md`) |
| `agents/code-reviewer/agent.md` | `sapa/.agents/agents/code-reviewer/agent.md` |
| `agents/e2e-writer/agent.md` | `sapa/.agents/agents/e2e-writer/agent.md` |
| `workflows/verify.md` | `sapa/.agents/workflows/verify.md` |
| `PROMPTS.md` (berkas ini) | `sapa/docs/PROMPTS.md` — untuk Anda, bukan untuk agent |

Setelah menempatkan berkas, jalankan `agy inspect` untuk memastikan `AGENTS.md` dan agent kustom
benar-benar terbaca. Kalau tidak muncul di daftar, tidak ada gunanya menulis prompt sebagus apa pun.

---

## Kebersihan sesi — baca sekali, patuhi selalu

1. **Satu task, satu sesi.** Selesai `T-044` → sesi baru untuk `T-045`. Jangan menumpuk.
2. **Pantau token bar.** Lewat ~60%, selesaikan atau pecah task-nya. Jangan memaksa.
3. **Commit setiap task.** Rollback jadi murah.
4. **Kalau hasil melenceng jauh: `git checkout .` lalu sesi baru** dengan prompt yang lebih tajam.
   Menawar-nawar di sesi yang sudah tercemar hampir selalu lebih lambat.
5. **Jalur yang menyentuh berkas sama jangan diparalelkan.** Pakai `git worktree` per jalur
   (F/B/A/W/I di `docs/08`), atau serialkan.

---

## Template 1 — Task baru (paling sering dipakai)

```
Kerjakan <ID TASK> — <nama task singkat>.

BACA DULU:
- docs/00-INDEX.md
- <dokumen + seksi yang relevan, dari tabel di AGENTS.md §1>

KONTEKS KODE:
<Task apa yang sudah selesai dan harus dipakai, bukan ditulis ulang.
 Contoh: "T-041 (embedding) dan T-042 (chunking) sudah ada di services/agent/rag/ —
 pakai itu.">

TAHAP 1 — RENCANA. Jangan tulis kode.
Keluarkan:
a) Daftar berkas yang akan dibuat/diubah
b) Urutan kerja
c) Untuk setiap keputusan penting: bagian dokumen mana yang jadi acuannya
d) Hal yang ambigu atau tidak diatur dokumen — jangan tambal sendiri, sebutkan saja
e) Risiko yang kamu lihat

Berhenti di sini. Tunggu saya bilang lanjut.

KRITERIA SELESAI (dari docs/08-IMPLEMENTATION-PLAN.md <ID TASK>):
<tempel kriteria selesai task tersebut>
```

### Contoh terisi — T-004

```
Kerjakan T-004 — setup packages/db dengan Drizzle dua set skema.

BACA DULU:
- docs/00-INDEX.md
- docs/03-DATABASE.md §0, §1, §2, §8 (konvensi, dua lapis database, penamaan, migrasi)
- docs/02-ARCHITECTURE.md §5 dan §8 (monorepo, env var)

KONTEKS KODE:
T-001 (monorepo), T-002 (compose + pgbouncer), T-003 (packages/shared) sudah selesai.
Pakai helper uuid v7 dari packages/shared/src/id.ts — jangan bikin sendiri.

TAHAP 1 — RENCANA. Jangan tulis kode.
Keluarkan:
a) Daftar berkas yang akan dibuat/diubah
b) Urutan kerja
c) Untuk setiap keputusan penting: bagian dokumen mana yang jadi acuannya
d) Hal yang ambigu atau tidak diatur dokumen — sebutkan, jangan tambal sendiri
e) Risiko yang kamu lihat

Perhatian khusus yang saya minta kamu jelaskan di rencana:
- Bagaimana kamu memisahkan schema/control dan schema/tenant supaya tidak mungkin
  tercampur secara tidak sengaja
- Bagaimana drizzle.config dipisah untuk dua set migrasi
- Bagaimana empat role Postgres (sapa_owner, sapa_app, sapa_agent, sapa_ro) dibuat
  dan di-grant, mengingat grant tenant harus dijalankan ulang di setiap database baru

Berhenti di sini. Tunggu saya bilang lanjut.

KRITERIA SELESAI:
Dua set migrasi terpisah (migrations/control, migrations/tenant), bootstrap SQL per lapis,
empat role Postgres terbuat, dan perintah db:generate:control / db:generate:tenant /
db:migrate:control berjalan.
```

---

## Template 2 — Lanjut setelah rencana disetujui

```
Rencana disetujui. Catatan koreksi:
- <koreksi 1, kalau ada>
- <koreksi 2>

Kerjakan sekarang. Kode lengkap, tanpa placeholder.

Setelah selesai:
1. Jalankan verifikasi yang relevan dari AGENTS.md §5. Perbaiki sampai hijau.
2. Tempelkan keluaran perintahnya di laporan — bukan ringkasannya, keluaran aslinya.
3. Laporkan sesuai format AGENTS.md §6 poin 5.
4. Jangan commit dulu. Saya periksa dulu.
```

---

## Template 3 — Verifikasi gagal, minta perbaikan

```
Verifikasi masih merah. Keluarannya:

<tempel keluaran error apa adanya>

Perbaiki. Aturan:
- Cari akar masalahnya, bukan gejalanya.
- Jangan melemahkan test, jangan meng-skip, jangan menambah @ts-ignore atau type: ignore
  untuk membuatnya lewat.
- Kalau perbaikan yang benar butuh perubahan lebih besar dari yang diminta task ini,
  berhenti dan jelaskan dulu.
- Setelah hijau, tempelkan keluaran perintahnya.
```

---

## Template 4 — Bug

```
BUG: <deskripsi>
LANGKAH REPRODUKSI: <langkah>
PERILAKU SEKARANG: <apa yang terjadi>
PERILAKU YANG DIHARAPKAN: <apa yang seharusnya>

Kerjakan dengan urutan ini, jangan dilewati:
1. Reproduksi bug-nya. Kalau tidak bisa direproduksi, laporkan itu dan berhenti —
   jangan menebak perbaikan.
2. Tulis test yang GAGAL karena bug ini, sebelum memperbaiki apa pun. Tunjukkan
   test itu benar-benar merah.
3. Cari akar masalahnya. Jelaskan sebelum memperbaiki.
4. Perbaiki. Test dari langkah 2 harus lulus.
5. Cari apakah pola bug yang sama ada di tempat lain di basis kode.
6. Laporkan: akar masalah, perbaikan, dan tempat lain yang punya pola serupa.
```

---

## Template 5 — Review sebelum merge

Jalankan dengan agent kustom `code-reviewer` (`/agents` → pilih `code-reviewer`), di **sesi baru**.

```
Review perubahan di branch ini terhadap main.

Konteks task: <ID TASK> — <nama task>
Kriteria selesai task: <tempel dari docs/08>

Ikuti urutan prioritas di instruksi kamu. Laporkan dalam tiga kelompok:
HARUS DIPERBAIKI / SEBAIKNYA DIPERBAIKI / CATATAN.

Untuk setiap temuan: sebutkan berkas dan baris, jelaskan kenapa itu masalah,
berikan perbaikan konkret. Jangan memuji tanpa isi.
```

---

## Template 6 — Verifikasi UI (wajib untuk semua task frontend)

```
Task <ID> sudah selesai secara kode. Sekarang verifikasi visualnya.

1. Jalankan pnpm dev.
2. Buka <URL halaman> di browser.
3. Ambil screenshot: mode terang, mode gelap, lebar 1440px dan 768px.
4. Periksa satu per satu terhadap 12 poin daftar periksa docs/06-DESIGN-SYSTEM.md §12.
   Untuk setiap poin, tulis LULUS atau GAGAL dengan alasan.
5. Periksa juga:
   - Ada empty state? Ada loading state (skeleton, bukan spinner penuh layar)? Ada error state?
   - Bisa dioperasikan penuh dengan keyboard? Fokus terlihat?
   - Semua ikon dari Lucide lewat komponen <Icon>?
   - Semua teks bahasa Indonesia, sentence case, tanpa tanda seru?
   - Angka memakai font mono dan tabular-nums?

Jangan menulis "sudah sesuai desain" tanpa screenshot. Kalau ada yang gagal, perbaiki
lalu ulangi dari langkah 2.
```

---

## Template 7 — Skenario E2E per milestone

Jalankan dengan agent kustom `e2e-writer`, di sesi baru.

```
Tulis skenario E2E untuk milestone <M#>: <daftar ID skenario>.

BACA DULU:
- docs/01-PRD.md §9 (seluruhnya — perkakas, strategi data, katalog, aturan penulisan)
- docs/00-INDEX.md

Untuk setiap skenario, tempel dulu deskripsinya dari katalog §9.3 sebagai komentar
di atas test, supaya jelas apa yang sedang dibuktikan.

Aturan yang tidak boleh dilanggar:
- Selektor: data-testid saja. Bukan kelas Tailwind, bukan struktur DOM, bukan teks
  yang bisa berubah.
- DILARANG waitForTimeout. Pakai web-first assertion atau waitForResponse.
- Setiap berkas spec memprovisikan workspace sendiri di beforeAll (lewat API, bukan SQL)
  dan menghapusnya di afterAll. Jangan berbagi workspace antar spec.
- Jangan bergantung pada data dari pnpm db:seed.
- Verifikasi sampai ke sumbernya: kalau menguji angka biaya, bandingkan dengan respons
  API /usage, bukan dengan angka yang kamu tulis sendiri.
- Pesan assertion ditulis sebagai kalimat penjelas, bukan default Playwright.

Setelah selesai: jalankan pnpm e2e:ci, tempelkan keluarannya, dan laporkan skenario
mana yang butuh data uji tambahan.
```

---

## Template 8 — Orientasi awal milestone baru

Sekali di awal tiap milestone, sebelum task pertama. Tujuannya menangkap salah paham
sebelum ada kode yang ditulis.

```
Kita mulai milestone <M#>.

Baca docs/00-INDEX.md, lalu docs/08-IMPLEMENTATION-PLAN.md bagian <M#>, lalu dokumen
yang dirujuk task-task di dalamnya.

JANGAN TULIS KODE. Keluarkan saja:
1. Ringkasan tujuan milestone ini dengan kalimatmu sendiri, maksimal 5 baris.
2. Urutan pengerjaan task yang kamu sarankan, beserta alasannya.
3. Task mana yang bisa diparalelkan dan mana yang tidak boleh.
4. Bagian dokumen yang menurutmu ambigu, bertentangan, atau kurang detail untuk
   dikerjakan. Ini bagian terpenting dari jawabanmu — jangan sopan, jangan diplomatis.
5. Asumsi teknis apa pun yang kamu akan ambil kalau saya tidak menjawab nomor 4.
6. Library atau API yang perlu kamu verifikasi versinya lebih dulu.
```

---

## Template 9 — Konteks ulang di tengah sesi panjang

Kalau agent mulai melupakan aturan (biasanya di atas 60% token), jangan lanjutkan —
tempelkan ini, lalu pertimbangkan sesi baru.

```
Berhenti. Sebelum lanjut, konfirmasi ke saya:
1. Task apa yang sedang kamu kerjakan, dan apa kriteria selesainya?
2. Sebutkan 5 larangan keras di AGENTS.md §2 yang paling relevan dengan task ini.
3. Berkas apa saja yang sudah kamu ubah sejauh ini?

Kalau ada yang tidak bisa kamu jawab dengan yakin, bilang — kita mulai sesi baru.
```

---

## Anti-pola — jangan pernah lakukan ini

| Jangan | Kenapa |
|---|---|
| Menempelkan seluruh PRD ke prompt | Jendela konteks habis sebelum menulis kode; instruksi awal tergerus |
| "Kerjakan milestone M4" | Terlalu besar. Berakhir setengah jadi dengan placeholder |
| Menerima "sudah lulus semua test" tanpa keluaran perintah | Klaim ini sering tidak benar |
| Membiarkan agent menambah dependensi sendiri | Anda akan punya tiga library HTTP berbeda di satu repo |
| Memaafkan `test.skip` agar CI hijau | Bukan progres, itu utang yang disembunyikan |
| Memperbaiki kesalahan besar lewat percakapan | Lebih cepat `git checkout` + sesi baru |
| Melewati gerbang rencana karena "task-nya kecil" | Task kecil yang salah arah tetap membuang satu sesi |
| Task frontend tanpa verifikasi screenshot | Deskripsi agent tentang tampilan tidak bisa dipercaya |
