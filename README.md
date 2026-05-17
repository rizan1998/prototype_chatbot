# Hermes AI

AI Chat Assistant with RAG (Retrieval Augmented Generation) - using Nous Research Hermes model via Ollama.

## Tech Stack

- **Backend**: Nest.js (Node.js)
- **Frontend**: React + Vite
- **Database**: PostgreSQL (via Prisma ORM)
- **Vector Store**: ChromaDB
- **LLM**: Nous Hermes 3 via Ollama
- **Container**: Docker Compose

## Quick Start

```bash
# Clone & enter directory
cd hermes-ai

# Start all services
docker compose up -d

# Wait for Ollama to pull the Hermes model (~5-10 min first time)
docker compose logs -f ollama
```

Access:
- **Chat UI**: http://localhost:5173
- **Backend API**: http://localhost:3000
- **Swagger Docs**: http://localhost:3000/api

## API Endpoints

### Chat
- `POST /chat/message` - Send message (body: `{ message, sessionId? }`)
- `GET /chat/sessions` - List all sessions
- `GET /chat/sessions/:id` - Get messages in a session
- `DELETE /chat/sessions/:id` - Delete a session

### Documents (RAG)
- `POST /documents/upload` - Upload a document (multipart/form-data)
- `GET /documents` - List all documents
- `DELETE /documents/:id` - Delete a document

## WebSocket Events

Connect to `http://localhost:3000` via Socket.IO:

- **Send**: `chat:message` → `{ message, sessionId? }`
- **Receive**: `chat:reply` → `{ reply, sessionId }`
- **Error**: `chat:error` → `{ message }`

## Manual Setup (without Docker)

1. Start PostgreSQL, ChromaDB, and Ollama manually
2. Install backend:
   ```bash
   cd backend
   npm install
   npx prisma generate
   npx prisma db push
   npm run start:dev
   ```
3. Install frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
