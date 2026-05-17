# Hermes AI — Project Scope

## 1. Ringkasan Proyek

**Hermes AI** adalah backend AI chatbot + RAG (Retrieval Augmented Generation) yang berjalan lokal menggunakan model Nous Hermes via Ollama. Sistem mampu membalas chat secara otomatis dengan konteks dari riwayat percakapan dan dokumen yang diunggah pengguna.

## 2. Tujuan

- Membangun AI chatbot lokal yang **privacy-first** (100% offline, data tidak keluar)
- Menyediakan **RAG pipeline** untuk konteks dari dokumen (PDF, TXT, Markdown)
- Menyimpan **riwayat chat** per session di database
- Mendukung **REST API** dan **WebSocket** untuk integrasi frontend
- Mudah dijalankan dengan **Docker Compose** (satu perintah)

## 3. Fitur (Scope)

### Wajib (MVP)
| Fitur | Status |
|-------|--------|
| Chat dengan LLM lokal (Ollama + Hermes) | ✅ Done |
| REST API chat (send message, list sessions) | ✅ Done |
| WebSocket realtime chat | ✅ Done |
| Riwayat chat per session di PostgreSQL | ✅ Done |
| Upload dokumen (PDF, TXT, MD) | ✅ Done |
| RAG — konteks dari dokumen ke LLM | ✅ Done |
| Swagger / OpenAPI docs | ✅ Done |
| Chat UI (React) | ✅ Done |
| Docker Compose (satu perintah jalan) | ✅ Done |

### Optional (Future)
| Fitur | Prioritas |
|-------|-----------|
| Search / filter sessions | Rendah |
| Edit / hapus pesan | Rendah |
| Multi-user + autentikasi (JWT) | Sedang |
| Streaming response (SSE) | Sedang |
| Dark/light mode UI | Rendah |
| Export chat ke JSON/PDF | Rendah |
| Admin panel | Rendah |

## 4. Arsitektur

```
┌─────────────────────────────────────────────┐
│              Docker Compose                  │
│                                              │
│  ┌──────────┐    ┌──────────────────────┐   │
│  │ Frontend  │    │     Backend          │   │
│  │ (React +  │◄──►│  (Nest.js)           │   │
│  │  Vite)    │    │                      │   │
│  └──────────┘    │  ┌────────────────┐   │   │
│                  │  │  Chat Module   │   │   │
│                  │  │  - REST API    │   │   │
│                  │  │  - WebSocket   │   │   │
│                  │  └────────────────┘   │   │
│                  │  ┌────────────────┐   │   │
│                  │  │  RAG Module    │   │   │
│                  │  │  - ChromaDB    │   │   │
│                  │  │  - Embeddings  │   │   │
│                  │  └────────────────┘   │   │
│                  │  ┌────────────────┐   │   │
│                  │  │  LLM Module    │   │   │
│                  │  │  - Ollama      │   │   │
│                  │  │  - Hermes 3    │   │   │
│                  │  └────────────────┘   │   │
│                  └──────────┬───────────┘   │
│                             │               │
│  ┌──────────┐   ┌──────────▼───────────┐   │
│  │PostgreSQL│   │      Ollama           │   │
│  │(Chat     │   │  (Hermes 3 Model)     │   │
│  │ History) │   └──────────────────────┘   │
│  └──────────┘                               │
│  ┌──────────┐                               │
│  │ ChromaDB │                               │
│  │(Vectors) │                               │
│  └──────────┘                               │
└─────────────────────────────────────────────┘
```

## 5. Tech Stack

| Layer | Teknologi |
|-------|-----------|
| Backend | Nest.js (Node.js + TypeScript) |
| Frontend | React 18 + Vite + TypeScript |
| Database | PostgreSQL 16 |
| Vector Store | ChromaDB |
| LLM | Nous Hermes 3 via Ollama |
| ORM | Prisma |
| Realtime | Socket.IO |
| Docs | Swagger / OpenAPI |
| Container | Docker Compose |
| PDF Parsing | pdf-parse |

## 6. Alur Kerja Sistem

### Alur Chat
```
User → Input pesan → Backend
  → Simpan pesan user ke PostgreSQL
  → Ambil riwayat chat session
  → Cari konteks relevan di ChromaDB (RAG)
  → Kirim prompt + konteks ke Ollama (Hermes)
  → Simpan respons ke PostgreSQL
  → Kirim balasan ke user (REST / WebSocket)
```

### Alur Upload Dokumen
```
User → Upload file (PDF/TXT/MD) → Backend
  → Ekstrak teks (pdf-parse / buffer)
  → Simpan dokumen ke PostgreSQL
  → Chunk teks (500 char per chunk)
  → Generate embedding (Ollama nomic-embed-text)
  → Simpan vektor ke ChromaDB
  → Dokumen siap jadi konteks chat
```

## 7. API Endpoint Reference

### Chat
| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/chat/message` | Kirim pesan |
| GET | `/chat/sessions` | List session |
| GET | `/chat/sessions/:id` | Detail session |
| DELETE | `/chat/sessions/:id` | Hapus session |

### Documents
| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/documents/upload` | Upload dokumen |
| GET | `/documents` | List dokumen |
| GET | `/documents/:id` | Detail dokumen |
| DELETE | `/documents/:id` | Hapus dokumen |

### WebSocket Events
| Event | Arah | Payload |
|-------|------|---------|
| `chat:message` | Client → Server | `{ message, sessionId? }` |
| `chat:reply` | Server → Client | `{ reply, sessionId }` |
| `chat:error` | Server → Client | `{ message }` |

## 8. Struktur File

```
hermes-ai/
├── docker-compose.yml         # Service orchestration
├── .env.example               # Environment template
├── .gitignore
├── README.md
├── SCOPE.md                   # ← file ini
│
├── backend/                   # Nest.js backend
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── nest-cli.json
│   ├── .dockerignore
│   ├── prisma/
│   │   └── schema.prisma      # Database schema
│   └── src/
│       ├── main.ts            # Entry point + Swagger
│       ├── app.module.ts      # Root module
│       ├── common/
│       │   ├── prisma.service.ts
│       │   ├── prisma.module.ts
│       │   └── types.d.ts
│       ├── llm/
│       │   ├── llm.module.ts
│       │   └── llm.service.ts       # Ollama client
│       ├── rag/
│       │   ├── rag.module.ts
│       │   └── rag.service.ts       # ChromaDB pipeline
│       ├── chat/
│       │   ├── chat.module.ts
│       │   ├── chat.service.ts
│       │   ├── chat.controller.ts
│       │   ├── chat.gateway.ts      # WebSocket
│       │   └── dto/
│       │       └── chat-request.dto.ts
│       └── documents/
│           ├── documents.module.ts
│           ├── documents.service.ts
│           └── documents.controller.ts
│
└── frontend/                  # React chat UI
    ├── Dockerfile
    ├── Dockerfile.dev
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    ├── .dockerignore
    └── src/
        ├── main.tsx
        ├── index.css
        ├── App.tsx            # Chat UI component
        └── vite-env.d.ts
```

## 9. Estimasi Resource

| Service | CPU | RAM |
|---------|-----|-----|
| Ollama (Hermes 3 8B) | 4 core | ~5-6 GB |
| PostgreSQL | 1 core | ~200 MB |
| ChromaDB | 1 core | ~300 MB |
| Backend (Nest.js) | 1 core | ~200 MB |
| Frontend (Vite) | 1 core | ~100 MB |
| **Total** | **~8 core** | **~6-7 GB** |

> Minimal hardware: 8GB RAM, CPU 4 core modern. Rekomendasi: 16GB RAM.

## 10. Cara Penggunaan

```bash
# 1. Start semua service
docker compose up -d

# 2. (Pertama kali) Tunggu model Hermes selesai di-download
docker compose logs -f ollama

# 3. Buka browser
#    - Chat UI: http://localhost:5173
#    - API Docs: http://localhost:3000/api

# 4. Upload dokumen via UI, lalu chat dengan konteks
```

## 11. Milestone

| Fase | Fitur | Status |
|------|-------|--------|
| P1 | Backend Nest.js dasar + Prisma | ✅ |
| P1 | Chat REST API + WebSocket | ✅ |
| P1 | Integrasi Ollama (Hermes 3) | ✅ |
| P1 | Frontend React chat UI | ✅ |
| P1 | Docker Compose | ✅ |
| P2 | RAG pipeline (ChromaDB) | ✅ |
| P2 | Upload dokumen (PDF/TXT/MD) | ✅ |
| P3 | Streaming response | ⏳ Future |
| P3 | Autentikasi multi-user | ⏳ Future |
