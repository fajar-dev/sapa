# 04 — Kontrak API

Semua endpoint memakai JSON. Waktu memakai ISO-8601 UTC. Semua respons daftar memakai
cursor pagination, bukan offset.

## 1. Konvensi umum

### 1.1 Amplop respons

Sukses tunggal:
```json
{ "data": { … } }
```
Sukses daftar:
```json
{ "data": [ … ], "meta": { "nextCursor": "eyJ…", "hasMore": true, "total": 128 } }
```
Gagal — **selalu bentuk ini, tanpa pengecualian**:
```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Nomor telepon tidak valid.",
    "details": [{ "field": "phone", "message": "Format harus 08xxxxxxxxxx atau +62xxxxxxxxx" }],
    "requestId": "01J8X…"
  }
}
```

`message` HARUS berbahasa Indonesia dan layak ditampilkan ke pengguna akhir. `code` berbahasa
Inggris dan stabil (klien boleh bercabang berdasarkan `code`, tidak pernah berdasarkan `message`).

### 1.2 Kode error kanonik

| HTTP | code | Kapan |
|------|------|-------|
| 400 | `VALIDATION_FAILED` | Body/query gagal validasi Zod |
| 401 | `UNAUTHENTICATED` | Sesi/token hilang atau kedaluwarsa |
| 403 | `FORBIDDEN` | Terautentikasi tapi tidak punya permission |
| 403 | `DOMAIN_NOT_ALLOWED` | Origin widget di luar allowlist |
| 404 | `NOT_FOUND` | Sumber daya tidak ada di workspace ini |
| 409 | `CONFLICT` | Bentrok state (mis. percakapan sudah diklaim operator lain) |
| 413 | `PAYLOAD_TOO_LARGE` | Lampiran melebihi batas |
| 422 | `UNPROCESSABLE` | Valid secara bentuk tapi tidak masuk akal secara domain |
| 429 | `RATE_LIMITED` | Melebihi kuota; sertakan header `Retry-After` |
| 402 | `BUDGET_EXCEEDED` | Anggaran workspace habis dengan aksi `block` |
| 423 | `TENANT_UNAVAILABLE` | Database workspace belum siap, sedang disiapkan, atau ditangguhkan |
| 503 | `TENANT_MIGRATION_PENDING` | Skema database workspace tertinggal dari versi aplikasi |
| 500 | `INTERNAL_ERROR` | Tak terduga; `requestId` wajib ada |
| 503 | `UPSTREAM_UNAVAILABLE` | Gemini / agent service tidak dapat dihubungi |

### 1.3 Header wajib

Permintaan admin: cookie sesi `sapa_session` (HttpOnly, Secure, SameSite=Lax) **atau**
`Authorization: Bearer sk_live_…` untuk API key.
Permintaan widget: `Authorization: Bearer <visitorJwt>` kecuali endpoint `bootstrap`.
Semua respons menyertakan `X-Request-Id`.

### 1.4 Cursor

Cursor adalah base64url dari `{"t":"<iso timestamp>","id":"<uuid>"}` — keyset pagination pada
`(created_at, id)`. Jangan pakai offset pada tabel yang tumbuh.

### 1.5 Idempotensi

Endpoint POST yang membuat sumber daya menerima header `Idempotency-Key`. Untuk pesan widget,
gunakan `clientMsgId` di body (tersimpan di `messages.client_msg_id` dengan unique constraint).

---

## 2. API Widget — `/api/widget/v1/*`

Publik, CORS dinamis. Setiap respons menyertakan
`Access-Control-Allow-Origin: <origin>` hanya jika origin cocok dengan `chatbot_domains`.

### `POST /api/widget/v1/bootstrap`
Dipanggil sekali saat widget dimuat. Tanpa auth.

Request:
```json
{
  "publicKey": "sk_pub_a1b2c3",
  "visitorToken": "eyJ…",           // opsional, dari localStorage untuk sesi kembali
  "context": {
    "url": "https://example.com/harga",
    "referrer": "https://google.com",
    "locale": "id-ID",
    "userAgent": "…",
    "screen": { "w": 1440, "h": 900 },
    "timezone": "Asia/Jakarta"
  }
}
```
Response 200:
```json
{
  "data": {
    "chatbot": {
      "id": "…", "appearance": { … },
      "isOnline": true,
      "businessHours": { "isOpen": true, "nextOpenAt": null },
      "requiresPrechat": true
    },
    "visitor": { "id": "…", "name": "Rina", "email": "…", "isKnown": true },
    "visitorToken": "eyJ…",          // TTL 24 jam, di-refresh tiap bootstrap
    "activeConversation": { "id": "…", "mode": "bot", "unreadCount": 2 },
    "proactiveTrigger": { "id": "…", "message": "…", "delaySeconds": 15 },
    "features": { "attachments": true, "csat": true, "transcriptEmail": true },
    "wsUrl": "wss://app.sapa.id/ws?token=…"
  }
}
```
Error: `403 DOMAIN_NOT_ALLOWED`, `404 NOT_FOUND` (public key tidak dikenal), `403` jika chatbot nonaktif.

### `POST /api/widget/v1/conversations`
Membuat percakapan setelah pre-chat form.
```json
{ "name": "Rina", "email": "rina@x.com", "phone": "081234567890", "consent": true,
  "initialMessage": null, "context": { … } }
```
Response 201: `{ "data": { "conversation": { "id","mode","createdAt" }, "messages": [ … ] } }`
Pesan sapaan bot dibuat langsung di sini (dari `appearance.welcomeMessage`, tanpa panggilan LLM).

### `GET /api/widget/v1/conversations/{id}`
Detail + pesan terakhir. Query: `?limit=50&cursor=`.

### `POST /api/widget/v1/conversations/{id}/messages`
```json
{ "content": "Berapa harga paket 100 Mbps?", "clientMsgId": "c_01J…", "attachmentIds": [] }
```
Response 202:
```json
{ "data": { "message": { "id","role":"visitor","createdAt" },
            "streamUrl": "/api/widget/v1/conversations/{id}/stream?turn=01J…" } }
```
Jika `mode != 'bot'`, `streamUrl` bernilai `null` — balasan datang lewat WebSocket dari operator.

### `GET /api/widget/v1/conversations/{id}/stream?turn={turnId}` — **SSE**

`Content-Type: text/event-stream`, `Cache-Control: no-cache`, `X-Accel-Buffering: no`.

Urutan event (nama event SSE, bukan hanya data):

```
event: status
data: {"phase":"thinking","label":"Mencari di dokumentasi"}

event: status
data: {"phase":"retrieving","label":"Membaca 5 sumber"}

event: delta
data: {"text":"Paket 100 Mbps "}

event: delta
data: {"text":"tersedia mulai Rp350.000 per bulan."}

event: citation
data: {"index":1,"documentId":"…","title":"Daftar Harga 2026","quote":"…","url":"https://…"}

event: done
data: {"messageId":"…","confidence":0.88,"escalate":false,
       "usage":{"inputTokens":2431,"outputTokens":180,"costUsd":0.004999},
       "durationMs":2210}
```

Event tambahan:
```
event: escalated
data: {"reason":"low_confidence","message":"Saya hubungkan ke tim kami ya."}

event: error
data: {"code":"UPSTREAM_UNAVAILABLE","message":"Layanan sedang sibuk. Coba lagi sebentar."}
```

Aturan: kirim komentar keep-alive `: ping\n\n` tiap 15 detik. Klien HARUS menangani reconnect
dengan `Last-Event-ID`; server menyimpan buffer giliran di Redis selama 5 menit untuk replay.

### `POST /api/widget/v1/conversations/{id}/handoff`
```json
{ "reason": "user_request", "note": "Mau tanya soal tagihan" }
```
Response 200 dengan `{ "data": { "mode": "queued", "queuePosition": 2, "estimatedWaitSeconds": 90 } }`.
Jika di luar jam kerja: `{ "mode":"queued", "offline": true, "message": "…" }`.

### `POST /api/widget/v1/conversations/{id}/messages/{messageId}/reaction`
`{ "reaction": 1 | -1, "note": "…" }`

### `POST /api/widget/v1/conversations/{id}/csat`
`{ "score": 1..5, "comment": "…" }`

### `POST /api/widget/v1/conversations/{id}/transcript-email`
`{ "email": "rina@x.com" }` → mengirim transkrip; rate limit 1 per 5 menit per percakapan.

### `POST /api/widget/v1/uploads`
`multipart/form-data`. Batas 10 MB, tipe yang diizinkan: `image/png|jpeg|webp|gif`,
`application/pdf`, `text/plain`. Response: `{ "data": { "attachmentId","filename","url" } }`.

### `POST /api/widget/v1/conversations/{id}/typing`
`{ "isTyping": true }` — diteruskan ke Redis pub/sub, tidak disimpan. Throttle klien 2 detik.

### `POST /api/widget/v1/offline-message`
Untuk mode offline tanpa percakapan aktif: `{ "name","email","phone","message" }`.

### Rate limit widget

| Endpoint | Limit |
|----------|-------|
| `bootstrap` | 30 / menit / IP |
| `conversations` (create) | 5 / menit / IP, 20 / jam / IP |
| `messages` (create) | 20 / menit / percakapan |
| `uploads` | 10 / jam / percakapan |
| `transcript-email` | 1 / 5 menit / percakapan |

Implementasi: sliding window di Redis, kunci `rl:{scope}:{identifier}:{window}`.

---

## 3. API Admin — `/api/v1/*`

Semua endpoint di bawah memerlukan sesi valid dan permission yang tercantum.
Workspace aktif diambil dari sesi (`sessions.workspace_id`), tidak dari body.

### 3.1 Auth
```
POST   /api/v1/auth/login            { email, password, totpCode? }
POST   /api/v1/auth/logout
GET    /api/v1/auth/me               → user + workspace + permissions[]
POST   /api/v1/auth/switch-workspace { workspaceId }
POST   /api/v1/auth/forgot-password  { email }
POST   /api/v1/auth/reset-password   { token, password }
POST   /api/v1/auth/totp/setup       → { secret, qrDataUrl }
POST   /api/v1/auth/totp/verify      { code }
GET    /api/v1/auth/sessions         → daftar sesi aktif
DELETE /api/v1/auth/sessions/{id}
```

### 3.2 Percakapan (permission: `conversation.read`, `conversation.write`)
```
GET    /api/v1/conversations
       ?filter=mine|unassigned|all|closed &status= &mode= &tag= &assignedTo=
       &q= &from= &to= &cursor= &limit=
GET    /api/v1/conversations/{id}
GET    /api/v1/conversations/{id}/messages?cursor=&limit=
POST   /api/v1/conversations/{id}/messages     { content, attachmentIds?, isInternalNote? }
POST   /api/v1/conversations/{id}/claim
POST   /api/v1/conversations/{id}/assign       { userId }
POST   /api/v1/conversations/{id}/transfer     { userId, note? }
POST   /api/v1/conversations/{id}/return-to-bot
POST   /api/v1/conversations/{id}/close        { status: 'resolved'|'spam', note? }
POST   /api/v1/conversations/{id}/reopen
PATCH  /api/v1/conversations/{id}/tags         { add: [], remove: [] }
POST   /api/v1/conversations/{id}/copilot      { instruction? } → saran balasan (SSE)
GET    /api/v1/conversations/{id}/usage        → rincian llm_calls
GET    /api/v1/conversations/{id}/export?format=json|txt
DELETE /api/v1/conversations/{id}              (soft delete, permission conversation.delete)
```

`POST /claim` mengembalikan `409 CONFLICT` jika sudah diklaim orang lain — implementasi memakai
`UPDATE … WHERE assigned_to IS NULL RETURNING *` dan memeriksa jumlah baris terdampak.

### 3.3 Knowledge base (permission: `kb.read`, `kb.write`)
```
GET    /api/v1/kb/collections
POST   /api/v1/kb/collections            { name, description?, color? }
PATCH  /api/v1/kb/collections/{id}
DELETE /api/v1/kb/collections/{id}

GET    /api/v1/kb/documents?collectionId=&status=&q=&tag=&cursor=
POST   /api/v1/kb/documents              { title, sourceType:'manual', contentMd, collectionId?, tags? }
POST   /api/v1/kb/documents/upload       multipart: file, collectionId?, title?
POST   /api/v1/kb/documents/from-url     { url, collectionId?, crawlDepth?:0..2, followSitemap?:bool }
GET    /api/v1/kb/documents/{id}
PATCH  /api/v1/kb/documents/{id}         { title?, contentMd?, collectionId?, tags?, status? }
DELETE /api/v1/kb/documents/{id}
POST   /api/v1/kb/documents/{id}/reindex
GET    /api/v1/kb/documents/{id}/chunks?cursor=
GET    /api/v1/kb/documents/{id}/versions
POST   /api/v1/kb/documents/{id}/restore { version }

POST   /api/v1/kb/search                 { query, topK?, collectionIds? }  → uji retrieval manual
GET    /api/v1/kb/jobs?status=&cursor=
POST   /api/v1/kb/jobs/{id}/retry
POST   /api/v1/kb/jobs/{id}/cancel

GET    /api/v1/kb/gaps?status=&cursor=
POST   /api/v1/kb/gaps/{id}/draft        → LLM menyusun draf artikel, mengembalikan markdown
PATCH  /api/v1/kb/gaps/{id}              { status }
```

`POST /api/v1/kb/search` mengembalikan bentuk yang sama dengan inspektur playground:
```json
{ "data": { "rewrittenQueries": ["…"], "results": [
  { "chunkId","documentId","documentTitle","headingPath","content",
    "vectorScore":0.81,"ftsScore":0.34,"fusedScore":0.77,"rerankScore":0.91,"rank":1 } ],
  "timings": { "embedMs":120, "vectorMs":18, "ftsMs":9, "rerankMs":410 } } }
```

### 3.4 Chatbot & konfigurasi (permission: `chatbot.read`, `chatbot.write`, `chatbot.publish`)
```
GET    /api/v1/chatbots
POST   /api/v1/chatbots                  { name }
GET    /api/v1/chatbots/{id}
PATCH  /api/v1/chatbots/{id}             { name?, isActive?, assignmentPolicy? }
DELETE /api/v1/chatbots/{id}

GET    /api/v1/chatbots/{id}/configs?status=
POST   /api/v1/chatbots/{id}/configs     { appearance, behavior, retrieval, models, label? }  → draft
PATCH  /api/v1/chatbots/{id}/configs/{configId}     (hanya jika status='draft')
POST   /api/v1/chatbots/{id}/configs/{configId}/publish
POST   /api/v1/chatbots/{id}/configs/{configId}/rollback
GET    /api/v1/chatbots/{id}/configs/diff?a={id}&b={id}

GET    /api/v1/chatbots/{id}/domains
POST   /api/v1/chatbots/{id}/domains     { domain }
DELETE /api/v1/chatbots/{id}/domains/{domainId}

GET    /api/v1/chatbots/{id}/business-hours
PUT    /api/v1/chatbots/{id}/business-hours   { days: [{dayOfWeek,opensAt,closesAt,isClosed}] }

GET    /api/v1/chatbots/{id}/install     → snippet embed + public key
POST   /api/v1/chatbots/{id}/preview-token → token untuk pratinjau widget di admin

GET    /api/v1/chatbots/{id}/triggers
POST   /api/v1/chatbots/{id}/triggers    { name, conditions, message, priority }
PATCH  /api/v1/chatbots/{id}/triggers/{triggerId}
DELETE /api/v1/chatbots/{id}/triggers/{triggerId}
```

Validasi publish (semua harus lolos, kalau tidak → `422 UNPROCESSABLE` dengan daftar masalah):
1. `appearance.accent` punya rasio kontras ≥ 4.5:1 terhadap `#FFFFFF`.
2. Semua model di `models` ada di `model_pricing` dan belum melewati tanggal pensiun.
3. `retrieval.finalK <= retrieval.topK`.
4. Ada minimal satu dokumen KB berstatus `indexed` di workspace.
5. `behavior.fallbackMessage` tidak kosong.

### 3.5 Playground & eval (permission: `playground.use`, `eval.manage`)
```
POST   /api/v1/playground/sessions        { chatbotId, configDraft }
POST   /api/v1/playground/sessions/{id}/messages  { content }  → SSE dengan event `trace`
GET    /api/v1/playground/sessions/{id}
POST   /api/v1/playground/compare         { chatbotId, configA, configB, prompt }  → SSE dua jalur

GET    /api/v1/evals/datasets
POST   /api/v1/evals/datasets             { name, description? }
POST   /api/v1/evals/datasets/{id}/items  { items: [...] }        // atau import CSV
POST   /api/v1/evals/datasets/{id}/import multipart CSV
GET    /api/v1/evals/datasets/{id}/items?cursor=
DELETE /api/v1/evals/datasets/{id}/items/{itemId}

POST   /api/v1/evals/runs                 { datasetId, chatbotId, config?, compareToRunId? }
GET    /api/v1/evals/runs?cursor=
GET    /api/v1/evals/runs/{id}
GET    /api/v1/evals/runs/{id}/results?cursor=
POST   /api/v1/evals/runs/{id}/cancel
GET    /api/v1/evals/runs/{id}/export?format=csv
```

Event `trace` pada SSE playground (tambahan dari SSE widget):
```
event: trace
data: {
  "step":"retrieval",
  "startedAt":"…","durationMs":148,
  "input":{"queries":["harga paket 100 mbps","biaya internet 100mbps"]},
  "output":{"chunks":[{"id","title","fusedScore","rerankScore","preview"}]},
  "usage":null
}
```

### 3.6 Analitik & biaya (permission: `analytics.read`, `billing.read`)
```
GET /api/v1/analytics/overview?from=&to=&chatbotId=
    → { conversations, botResolved, escalated, avgFirstResponseSec, csatAvg, csatCount }
GET /api/v1/analytics/timeseries?metric=conversations|cost|escalations&interval=day|hour&from=&to=
GET /api/v1/analytics/costs?from=&to=&groupBy=model|purpose|chatbot|day
GET /api/v1/analytics/conversations/expensive?from=&to=&limit=20
GET /api/v1/analytics/topics?from=&to=            → klaster pertanyaan teratas
GET /api/v1/analytics/kb-performance?from=&to=    → dokumen paling sering disitasi & paling tidak berguna
GET /api/v1/billing/budgets
PUT /api/v1/billing/budgets                       { period, limitUsd, warnAtPct, action, degradeModel? }
GET /api/v1/billing/usage/current                 → pemakaian periode berjalan + proyeksi
```

### 3.7 Tim, role, pengaturan (permission: `team.manage`, `role.manage`, `workspace.manage`)
```
GET    /api/v1/team/members
POST   /api/v1/team/invitations          { email, roleId }
DELETE /api/v1/team/invitations/{id}
POST   /api/v1/team/invitations/{id}/resend
PATCH  /api/v1/team/members/{userId}     { roleId?, status? }
DELETE /api/v1/team/members/{userId}

GET    /api/v1/roles
POST   /api/v1/roles                     { name, key, permissions[] }
PATCH  /api/v1/roles/{id}
DELETE /api/v1/roles/{id}
GET    /api/v1/permissions               → katalog permission + deskripsi bahasa Indonesia

GET    /api/v1/canned-responses
POST   /api/v1/canned-responses          { shortcut, title, body }
PATCH  /api/v1/canned-responses/{id}
DELETE /api/v1/canned-responses/{id}

GET    /api/v1/api-keys
POST   /api/v1/api-keys                  { name, scopes[], expiresAt? }  → key hanya tampil sekali
DELETE /api/v1/api-keys/{id}

GET    /api/v1/webhooks
POST   /api/v1/webhooks                  { url, events[] }
PATCH  /api/v1/webhooks/{id}
DELETE /api/v1/webhooks/{id}
POST   /api/v1/webhooks/{id}/test
GET    /api/v1/webhooks/{id}/deliveries?cursor=

GET    /api/v1/audit-logs?action=&actorId=&from=&to=&cursor=
GET    /api/v1/workspace
PATCH  /api/v1/workspace                 { name?, timezone?, usdIdrRate?, retentionDays?, settings? }
GET    /api/v1/workspace/presence        → status semua operator
PUT    /api/v1/workspace/presence        { status, maxConcurrent? }   // presence diri sendiri
```

### 3.8 Siklus hidup workspace (permission: `workspace.manage`, sebagian `platform.admin`)

Endpoint ini berjalan **hanya di control plane**; sebagian memicu job asinkron.

```
POST   /api/v1/workspaces                { name, slug, timezone? }
       → 202 { data: { workspace: { id, slug, status: 'provisioning' },
                       job: { id, status: 'queued' } } }
GET    /api/v1/workspaces                → workspace yang bisa diakses user ini
GET    /api/v1/workspaces/{id}/provisioning
       → { status, step, stepsDone[], errorMessage, startedAt, finishedAt }
POST   /api/v1/workspaces/{id}/provisioning/retry
POST   /api/v1/workspaces/{id}/suspend    { reason }
POST   /api/v1/workspaces/{id}/resume
POST   /api/v1/workspaces/{id}/request-deletion   { confirmSlug }
POST   /api/v1/workspaces/{id}/cancel-deletion
GET    /api/v1/workspaces/{id}/health
       → { schemaVersion, requiredVersion, isReady, sizeBytes, chunkCount,
           lastBackupAt, lastMigratedAt, pendingMigrations }
POST   /api/v1/workspaces/{id}/export      → job ekspor seluruh data tenant ke arsip S3
```

Aturan:
- `POST /workspaces` mengembalikan **202**, bukan 201. Frontend melakukan polling
  `GET /provisioning` (interval 1 detik, maksimal 60 detik) atau mendengarkan WebSocket
  `user:{userId}` untuk event `workspace.provisioned` / `workspace.provisioning_failed`.
- `request-deletion` menuntut pengguna mengetik ulang slug workspace di `confirmSlug`.
- Selama `status != 'active'`, seluruh endpoint `/api/v1/*` untuk workspace itu menjawab
  `423 TENANT_UNAVAILABLE` dengan pesan yang menjelaskan keadaannya dalam bahasa Indonesia
  ("Workspace sedang disiapkan. Coba lagi sebentar." / "Workspace ditangguhkan. Hubungi pemilik.").

Endpoint administrasi platform (di luar workspace, permission `platform.admin`):
```
GET    /api/v1/platform/tenants           → daftar semua tenant + versi skema + ukuran + backup
GET    /api/v1/platform/tenants/{id}/jobs
POST   /api/v1/platform/tenants/{id}/migrate
POST   /api/v1/platform/tenants/{id}/backup
GET    /api/v1/platform/usage?from=&to=   → dari platform_usage_daily
GET    /api/v1/platform/health            → ringkasan: tenant tidak siap, migrasi tertunda,
                                             backup gagal, koneksi PgBouncer
```

---

## 4. WebSocket — `wss://<host>/ws?token=<wsToken>`

`wsToken` berumur 60 detik, ditukar dari sesi (`GET /api/v1/auth/ws-token`) atau dari
`bootstrap` untuk pengunjung.

### Format pesan (dua arah)
```json
{ "id": "01J…", "type": "…", "topic": "conv:…", "payload": { … }, "ts": "…" }
```

### Klien → server
| type | payload |
|------|---------|
| `subscribe` | `{ "topics": ["conv:…","ws:…:queue"] }` — server memvalidasi hak akses tiap topic |
| `unsubscribe` | `{ "topics": [...] }` |
| `typing` | `{ "conversationId", "isTyping" }` |
| `presence` | `{ "status": "online"\|"busy"\|"away" }` |
| `read` | `{ "conversationId", "lastMessageId" }` |
| `ping` | `{}` — server balas `pong` |

### Server → klien
| type | Kapan | payload inti |
|------|-------|--------------|
| `message.created` | Pesan baru apa pun | message lengkap + `conversationId` |
| `message.delta` | Streaming bot, untuk operator yang memantau | `{ conversationId, messageId, text }` |
| `message.updated` | Reaksi, retract | message |
| `conversation.created` | Percakapan baru | ringkasan percakapan |
| `conversation.updated` | Perubahan mode/status/assign/tags | field yang berubah |
| `conversation.queued` | Masuk antrian | ringkasan + `handoffSummary` |
| `conversation.assigned` | Diklaim/ditugaskan | `{ conversationId, assignedTo }` |
| `typing` | Lawan bicara mengetik | `{ conversationId, actor, isTyping }` |
| `presence.changed` | Operator berubah status | `{ userId, status }` |
| `kb.job.updated` | Progres ingestion | job |
| `eval.run.updated` | Progres eval | run |
| `budget.alert` | Ambang anggaran tercapai | `{ pct, limitUsd, action }` |
| `workspace.provisioned` | Database tenant siap dipakai | `{ workspaceId, slug }` |
| `workspace.provisioning_failed` | Provisioning gagal | `{ workspaceId, step, message }` |
| `workspace.maintenance` | Migrasi yang memerlukan jeda dimulai/selesai | `{ workspaceId, active }` |
| `error` | Kesalahan protokol | `{ code, message }` |

Aturan: server memutus koneksi yang tidak mengirim `ping` selama 60 detik. Klien melakukan
reconnect dengan exponential backoff (1s, 2s, 4s, 8s, maks 30s) dan re-subscribe.

---

## 5. Endpoint publik REST untuk integrasi (API key)

Prefix `/api/public/v1`, autentikasi `Authorization: Bearer sk_live_…`, scope diperiksa per endpoint.

```
POST /api/public/v1/conversations                 scope: conversations:write
GET  /api/public/v1/conversations/{id}            scope: conversations:read
POST /api/public/v1/conversations/{id}/messages   scope: conversations:write
GET  /api/public/v1/conversations/{id}/transcript scope: conversations:read
POST /api/public/v1/kb/documents                  scope: kb:write
POST /api/public/v1/kb/search                     scope: kb:read
GET  /api/public/v1/usage?from=&to=               scope: analytics:read
```

Rate limit API key: 600 permintaan/menit default, konfigurabel per key.

---

## 6. Kontrak internal `apps/web` ↔ `services/agent`

Jaringan internal saja.

**Resolusi tenant.** Setiap permintaan internal membawa `workspaceId`. Service agent memakainya
untuk mencari sendiri DSN tenant di `tenant_databases` (control plane, role `sapa_agent`) dan
membuka koneksi ke database tenant yang bersangkutan. **DSN atau kredensial database tidak pernah
dikirim lewat kabel.** Jika `is_ready = false`, service agent menjawab `423 TENANT_UNAVAILABLE` —
jangan diam-diam mengembalikan hasil kosong, karena bagi bot itu tidak bisa dibedakan dari
"KB memang kosong" dan akan menghasilkan fallback yang menyesatkan.

Autentikasi HMAC-SHA256:
```
X-Sapa-Timestamp: 1753776000
X-Sapa-Signature: sha256=<hex(hmac(INTERNAL_HMAC_SECRET, timestamp + "." + rawBody))>
```
Tolak jika selisih timestamp > 300 detik.

### `POST /internal/agent/run` → SSE
Request:
```json
{
  "traceId": "01J…",
  "workspaceId": "…",
  "chatbotId": "…",
  "conversationId": "…",
  "purpose": "chat_answer",
  "config": { "behavior": {…}, "retrieval": {…}, "models": {…} },
  "message": "Berapa harga paket 100 Mbps?",
  "history": [
    { "role": "visitor", "content": "…" },
    { "role": "assistant", "content": "…", "citationDocIds": ["…"] }
  ],
  "historySummary": "Pengunjung menanyakan paket internet rumah.",
  "visitor": { "name": "Rina", "isReturning": true, "previousConversations": 2 },
  "pageContext": { "url": "https://example.com/harga", "title": "Harga" },
  "businessHours": { "isOpen": true },
  "budget": { "remainingUsd": 12.44, "degradeToModel": null },
  "options": { "includeTrace": false }
}
```

Response: SSE dengan event `status`, `delta`, `citation`, `trace` (jika `includeTrace`),
`escalated`, dan `done`. Event `done` membawa telemetri lengkap:
```json
{
  "answer": "…",
  "confidence": 0.88,
  "grounded": true,
  "escalate": false,
  "escalateReason": null,
  "refused": false,
  "citations": [{ "chunkId","documentId","quote","score","rank" }],
  "calls": [
    { "step":"query_understanding","purpose":"query_rewrite","model":"gemini-3.5-flash-lite",
      "inputTokens":210,"outputTokens":42,"cachedTokens":0,"thinkingTokens":0,
      "costUsd":0.000168,"latencyMs":180,"status":"ok" },
    { "step":"answer","purpose":"chat_answer","model":"gemini-3.6-flash", … }
  ],
  "totals": { "inputTokens":2431,"outputTokens":180,"costUsd":0.004999,"durationMs":2210 }
}
```

**`apps/web` yang menyimpan `calls[]` ke `llm_calls`.** Service agent tidak menulis tabel itu.

### `POST /internal/agent/embed`
`{ "workspaceId","texts":[…],"taskType":"RETRIEVAL_QUERY"|"RETRIEVAL_DOCUMENT" }`
→ `{ "embeddings": [[…]], "usage": { "inputTokens": 812, "costUsd": 0.000122 } }`

### `POST /internal/agent/search`
Retrieval murni tanpa LLM generasi (dipakai `POST /api/v1/kb/search` dan copilot).

### `POST /internal/agent/summarize`
`{ "workspaceId","conversationId","messages":[…],"kind":"handoff"|"subject" }`

### `POST /internal/agent/eval/run` → SSE progres

### `GET /internal/health`
`{ "status":"ok","db":"ok","gemini":"ok","adkVersion":"2.x.y","uptimeSec":… }`

---

## 7. Kontrak antrian ingestion (Redis Stream)

Stream: `sapa:jobs:ingest`. Consumer group: `agent-ingest`.

Producer (Nitro) `XADD`:
```json
{
  "jobId": "uuid",
  "workspaceId": "uuid",
  "documentId": "uuid",
  "kind": "file|url|sitemap|reindex",
  "payload": { "storageKey": "…", "mimeType": "…", "url": null, "crawlDepth": 0 },
  "chunking": { "maxTokens": 700, "overlapTokens": 100, "strategy": "markdown_aware" },
  "embedding": { "model": "gemini-embedding-001", "dimensions": 1536 },
  "attempt": 1
}
```

Worker (Python) memproses lalu melapor balik ke Nitro:
```
POST /internal/ingest/progress   { jobId, progress, status, message? }
POST /internal/ingest/complete   { jobId, documentId, chunkCount, tokenCount,
                                   contentHash, usage: { inputTokens, costUsd } }
POST /internal/ingest/fail       { jobId, errorCode, errorMessage, retryable }
```

Kebijakan retry: 3 percobaan dengan backoff 30s / 5m / 30m. Setelah itu `status='failed'`
dan pesan error yang bisa dibaca manusia ditampilkan di UI.

Chunk ditulis langsung oleh worker ke `kb_chunks` (satu-satunya penulisan DB dari Python),
dalam satu transaksi: `DELETE FROM kb_chunks WHERE document_id=$1` lalu `COPY`/batch insert.

---

## 8. Webhook keluar

Event yang dikirim: `conversation.created`, `conversation.escalated`, `conversation.assigned`,
`conversation.closed`, `message.created`, `csat.submitted`, `kb.document.indexed`,
`budget.threshold_reached`.

Payload:
```json
{ "id":"evt_01J…","event":"conversation.escalated","workspaceId":"…",
  "createdAt":"…","data":{ … } }
```
Header: `X-Sapa-Signature: sha256=<hmac(secret, rawBody)>`, `X-Sapa-Event`, `X-Sapa-Delivery`.
Retry: 5 kali, backoff 1m/5m/30m/2h/12h. Nonaktifkan otomatis setelah 20 kegagalan beruntun
dan kirim email ke Owner.

---

## 9. Aturan validasi bersama

Skema Zod ditulis sekali di `packages/shared/src/schemas/` dan dipakai oleh:
- Nitro (validasi request),
- frontend admin (validasi form, via `vee-validate` + `zod` resolver),
- widget (validasi pre-chat form).

Aturan spesifik yang HARUS diterapkan:
- `phone`: menerima `08xxxxxxxxx`, `+62xxxxxxxxx`, `62xxxxxxxxx`; dinormalisasi ke `+62…` sebelum disimpan.
- `email`: RFC-lite + tolak domain sekali pakai dari daftar yang dikonfigurasi.
- `name`: 2–80 karakter, tolak string yang seluruhnya URL atau mengandung `<script`.
- `content` pesan: 1–4000 karakter, dinormalisasi (trim, hapus karakter kontrol).
- `domain`: hostname valid, boleh satu wildcard di paling kiri.
