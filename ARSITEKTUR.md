# Arsitektur Hermes AI

## 1. Ringkasan

Hermes AI adalah **multi-tenant AI chatbot dengan RAG (Retrieval Augmented Generation)** yang berjalan 100% offline. Setiap perusahaan/klien punya isolasi data sendiri, system prompt sendiri, dan konfigurasi LLM sendiri.

```
User → Chat UI (React) → WebSocket/REST → Backend (NestJS)
                                              ├── PostgreSQL (chat history, dokumen, user)
                                              ├── ChromaDB (vector embeddings)
                                              └── Ollama/Groq (LLM)
```

---

## 2. Tech Stack

| Layer | Teknologi |
|-------|-----------|
| Backend Framework | NestJS 10 (Node.js + TypeScript) |
| Frontend | React 18 + Vite + TypeScript (single-file SPA) |
| Database | PostgreSQL 16 via Prisma ORM |
| Vector Store | ChromaDB |
| LLM | Ollama (local, default) atau Groq (cloud) |
| Embedding | Ollama `nomic-embed-text` |
| Realtime | Socket.IO (WebSocket) |
| Auth | JWT (24h) + header `x-company-id` |
| Validasi | class-validator + ValidationPipe (whitelist + forbidNonWhitelisted) |
| Rate Limit | @nestjs/throttler (60 req/min global, 30 msg/min WebSocket per company) |
| Container | Docker Compose |

---

## 3. Struktur Proyek

```
hermes-ai/
├── docker-compose.yml          # Orchestrasi semua service
├── backend/
│   ├── Dockerfile
│   ├── prisma/
│   │   ├── schema.prisma       # Schema database
│   │   └── migrations/         # Migrasi SQL
│   └── src/
│       ├── main.ts             # Entry point (CORS, ValidationPipe, Swagger)
│       ├── app.module.ts       # Root module
│       ├── common/
│       │   ├── constants.ts    # Regex injection detection
│       │   ├── prisma.service.ts
│       │   └── prisma.module.ts
│       ├── auth/               # Register, login, JWT, guards
│       ├── chat/               # Chat logic + REST + WebSocket gateway
│       ├── llm/                # Abstraksi LLM (Ollama + Groq)
│       ├── rag/                # RAG pipeline (ChromaDB + DB fallback)
│       ├── documents/          # Upload dokumen + indexing
│       ├── company/            # Settings perusahaan
│       └── cs-intent/          # Pattern-based auto-reply
├── frontend/
│   ├── Dockerfile / Dockerfile.dev
│   └── src/
│       └── App.tsx             # Single-file SPA (4 tab: Chat, KB, Settings, CS Intents)
└── scripts/
```

---

## 4. Alur Chat (Paling Penting)

Berikut alur lengkap dari user ngirim pesan sampai dapat balasan:

```
User kirim "Halo, jam buka?"
        │
        ▼
1. Injection Detection
   ├── Cocok regex injection? → throw 400 "Pesan tidak sesuai"
   └── Aman → lanjut
        │
        ▼
2. Session Management
   ├── Ada sessionId?
   │   ├── Ya: Ambil session + riwayat chat dari DB
   │   │         Cek semua pesan lama untuk injection
   │   └── Tidak: Buat session baru
   │
   ├── Simpan pesan user ke DB (role: 'user')
        │
        ▼
3. Bangun Chat History
   └── Ambil 20 pesan terakhir + pesan baru
        │
        ▼
4. RAG Query
   ├── Kalau pesan pendek (≤5 kata) & ada riwayat:
   │     Gabung pesan sebelumnya + pesan baru
   │
   ├── queryContext(companyId, query)
   │   ├── Coba ChromaDB dulu (vector similarity)
   │   ├── Gagal? → Fallback ke DB (keyword scoring)
   │   └── Hasil: context string atau ''
        │
        ▼
5. CS Intent Detection
   ├── Cocok pattern? → Balas pake response CS Intent (skip LLM)
   └── Tidak cocok → lanjut ke LLM
        │
        ▼
6. LLM Call
   ├── Ambil settings company (systemPrompt, llmProvider, llmModel)
   ├── Bangun system prompt:
   │   "You are a strict knowledge-base assistant...
   │    Context: {hasil RAG}
   │    {custom systemPrompt}"
   ├── Panggil provider:
   │   ├── Ollama → POST /api/chat (model: tinyllama/hermes3/dll)
   │   └── Groq  → POST api.groq.com (model: llama-3.1-70b/dll)
   └── Dapat reply
        │
        ▼
7. Simpan balasan ke DB (role: 'assistant')
        │
        ▼
8. Return { reply, sessionId }
```

---

## 5. Database Schema (PostgreSQL)

```prisma
Company          1:N → User, ChatSession, Document, CsIntent
  id              UUID
  name            String
  systemPrompt    Text        # Prompt kustom per company
  llmProvider     String      # "ollama" | "groq"
  llmModel        String      # Model name

User
  id              UUID
  email           String (unique)
  password        String (bcrypt)
  companyId       → Company

ChatSession
  id              UUID
  companyId       → Company
  title           String
  messages        ChatMessage[]

ChatMessage
  id              UUID
  companyId       → Company
  sessionId       → ChatSession (cascade delete)
  role            String      # "user" | "assistant" | "system"
  content         Text

Document
  id              UUID
  companyId       → Company
  filename        String
  mimeType        String
  content         Text
  indexed         Boolean     # Apakah sudah di-vectorize ke ChromaDB

CsIntent
  id              UUID
  companyId       → Company (cascade delete)
  intent          String      # "greeting" | "thanks" | "farewell" | dll
  priority        Int         # Lower = dicek lebih dulu
  patterns        String[]    # Array pola kata
  response        Text        # Balasan yang dikirim
  isActive        Boolean
```

---

## 6. RAG Pipeline (Dua Tier)

```
Upload Dokumen:
  File (PDF/TXT/MD) → Ekstrak teks → Chunk 500 char
    → Simpan ke PostgreSQL
    → Generate embedding (Ollama nomic-embed-text)
    → Simpan vektor ke ChromaDB (collection: hermes_docs)
    → Mark indexed = true

Query Context:
  1. ChromaDB (vector similarity):
     Query → embedding → cari top 3 chunk terdekat → filter by companyId
     Kalau berhasil → return context

  2. DB Fallback (keyword scoring):
     Query → lowercase → ambil keywords (>3 chars)
     Cari di semua dokumen company → score tiap chunk
     Return top 3 chunk dengan score tertinggi

  3. Kalau semua kosong → return '' (no context)
```

---

## 7. CS Intent System

Pattern-based auto-reply yang **bypass LLM**. Cocok untuk sapaan, ucapan terima kasih, FAQ sederhana.

```
Cara kerja:
  1. Ambil semua intent aktif, urut by priority (ASC)
  2. Bersihkan pesan: lowercase, hapus non-alphanumeric
  3. Split kata
  4. Untuk tiap pattern:
       Cek apakah SEMUA kata di pattern ada di pesan user
       Cocok? → Return response langsung
  5. Tidak ada yang cocok → return null (lanjut ke LLM)

Contoh:
  Pattern: ["selamat", "pagi"]
  Pesan: "Selamat pagi dok" → ✅ MATCH → balas "Selamat pagi! Ada yang bisa saya bantu?"
  Pesan: "Selamat sore"     → ❌ NOT MATCH (kata "pagi" tidak ada)
```

Intent bawaan:
| Intent | Priority | Contoh |
|--------|----------|--------|
| greeting | 1-6 | halo, selamat pagi, apa kabar |
| thanks | 10 | terima kasih, makasih |
| farewell | 20 | selamat tinggal, bye |
| identity | 30-31 | kamu siapa, kamu bisa apa |
| confusion | 40 | bingung, bantuan, tolong |
| out_of_scope | 100 | catch-all (kosong pattern) |

---

## 8. Multi-Tenant Isolation

Setiap perusahaan memiliki data yang terisolasi sepenuhnya:

- **Header** `x-company-id` wajib di setiap request (kecuali register/login)
- **Guard** `CompanyGuard` memvalidasi keberadaan header
- **Decorator** `@CompanyId()` menyuntikkan companyId ke handler
- **Query filter**: Semua query Prisma pakai `where: { companyId }`
- **ChromaDB filter**: Query pakai `where: { companyId }`
- **WebSocket**: Join room `company:{companyId}`, hanya dengar event untuk room-nya

---

## 9. LLM Provider

Backend mendukung dua provider yang bisa dipilih per-company:

### Ollama (Local — Default)
- URL: `OLLAMA_URL` (default `http://localhost:11434`)
- Model: `OLLAMA_MODEL` (default `tinyllama`)
- Embedding: `nomic-embed-text` (wajib ada di Ollama)
- Kelebihan: 100% offline, gratis
- Kekurangan: Butuh resource besar (RAM/GPU)

### Groq (Cloud)
- API Key: `GROQ_API_KEY` (dari env)
- Model: `GROQ_MODEL` (default `llama-3.1-70b-versatile`)
- Kelebihan: Cepat, tidak perlu GPU lokal
- Kekurangan: Butuh internet, API key

---

## 10. API Endpoints

### Auth (tanpa auth)
| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/auth/register` | Register company + user baru |
| POST | `/auth/login` | Login, dapat JWT |

### Chat (perlu auth)
| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/chat/message` | Kirim pesan (body: `{ message, sessionId? }`) |
| GET | `/chat/sessions` | List session |
| GET | `/chat/sessions/:id` | Detail session + pesan |
| DELETE | `/chat/sessions/:id` | Hapus session |

### Documents (perlu auth)
| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/documents/upload` | Upload file (multipart) |
| GET | `/documents` | List dokumen |
| GET | `/documents/:id` | Detail dokumen |
| DELETE | `/documents/:id` | Hapus dokumen |
| POST | `/documents/reindex` | Reindex dokumen pending |

### Company Settings (perlu auth)
| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/company/settings` | Semua settings |
| GET | `/company/system-prompt` | System prompt |
| PUT | `/company/system-prompt` | Update system prompt |
| GET | `/company/llm-config` | Konfigurasi LLM |
| PUT | `/company/llm-config` | Update LLM provider/model |

### CS Intents (perlu auth)
| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/cs-intents` | List semua intent |
| POST | `/cs-intents` | Buat intent baru |
| PUT | `/cs-intents/:id` | Update intent |
| DELETE | `/cs-intents/:id` | Hapus intent |

### WebSocket
| Event | Arah | Payload |
|-------|------|---------|
| `chat:message` | Client → Server | `{ message, sessionId? }` |
| `chat:reply` | Server → Client | `{ reply, sessionId }` |
| `chat:error` | Server → Client | `{ message }` |

---

## 11. Panduan untuk Developer Baru

### Menambah Fitur Baru

1. **Module baru**: `nest g module modules/namafitur`, daftarkan di `app.module.ts`
2. **Service**: `nest g service modules/namafitur`, inject PrismaService untuk akses DB
3. **Controller**: `nest g controller modules/namafitur`, pakai `@UseGuards(CompanyGuard)` + `@CompanyId()`
4. **DTO**: Buat class dengan `class-validator`, perhatikan `forbidNonWhitelisted: true`

### Aturan Penting

- **Semua query harus difilter by `companyId`** — jangan sampai data bocor antar perusahaan
- **ValidationPipe global** dengan `forbidNonWhitelisted` — jangan kirim field yang tidak ada di DTO
- **CS Intent** dicek SEBELUM LLM — kalau cocok pattern, LLM tidak dipanggil
- **RAG** punya fallback — ChromaDB → DB keyword. Pastikan queryContext selalu return string (bisa kosong)
- **System prompt** LLM sangat strict — model diperintahkan untuk ONLY menjawab dari context. Kalau mau ubah perilaku, edit di `llm.service.ts`

### Environment Variables

| Variable | Default | Deskripsi |
|----------|---------|-----------|
| `DATABASE_URL` | `postgresql://hermes:hermes_pass@localhost:5432/hermes_ai` | Koneksi PostgreSQL |
| `OLLAMA_URL` | `http://localhost:11434` | URL Ollama |
| `OLLAMA_MODEL` | `tinyllama` | Model Ollama |
| `GROQ_API_KEY` | `""` | API key Groq (kosong = pakai Ollama) |
| `GROQ_MODEL` | `llama-3.1-70b-versatile` | Model Groq |
| `CHROMA_URL` | `http://localhost:8000` | URL ChromaDB |
| `JWT_SECRET` | `hermes-dev-secret` | Secret JWT |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Origin CORS |

### Cara Menjalankan

```bash
# Production (semua container)
docker compose up -d

# Development (backend manual)
cd backend && npm install && npx prisma generate && npx prisma db push && npm run start:dev

# Development (frontend manual)
cd frontend && npm install && npm run dev
```

> **Catatan:** Untuk development frontend, pastikan backend sudah running. Vite proxy di `vite.config.ts` akan meneruskan `/api` dan `/socket.io` ke `localhost:3000`.
