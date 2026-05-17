# Hermes AI — Integrasi Omnichannel

## 1. Tujuan

Menambahkan endpoint AI chatbot ke aplikasi omnichannel yang sudah ada, agar bisa **membalas chat secara otomatis** dari berbagai platform (WhatsApp, Telegram, Facebook Messenger, Live Chat, dll).

## 2. Arsitektur

```
                    ┌──────────────────┐
                    │  Omnichannel App │
                    │  (existing)      │
                    └────────┬─────────┘
                             │ HTTP / Webhook
                             ▼
                    ┌──────────────────┐
                    │  Hermes AI       │
                    │  Backend Service │
                    │  (Nest.js)       │
                    └────────┬─────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
       ┌──────────┐  ┌──────────┐  ┌──────────┐
       │  Groq    │  │  OpenAI  │  │ Ollama   │
       │ (Free)   │  │ (Paid)   │  │ (Local)  │
       └──────────┘  └──────────┘  └──────────┘
```

## 3. Provider API

| Provider | Biaya | Kecepatan | Model |
|----------|-------|-----------|-------|
| **Groq** | Gratis | ⚡⚡⚡ 100-200ms | Llama 3.1 70B, Mixtral 8x7B |
| **OpenAI** | Bayar pemakaian | ⚡⚡ 500-1000ms | GPT-4o mini ($0.15/1M token) |
| **Gemini** | Gratis (60 req/m) | ⚡⚡ 300-500ms | Gemini 1.5 Flash |

**Rekomendasi**: Groq API untuk testing/prototype (gratis + cepat), OpenAI untuk production (stabil + kualitas terbaik).

## 4. Endpoint untuk Omnichannel

### Single endpoint — webhook universal

```
POST /webhook/incoming
```

Request body:
```json
{
  "platform": "whatsapp",      // whatsapp | telegram | messenger | livechat
  "channel_id": "user-123",
  "message": "Halo, ada promo?",
  "history": [
    { "role": "user", "content": "Halo" },
    { "role": "assistant", "content": "Ada yang bisa dibantu?" }
  ]
}
```

Response:
```json
{
  "reply": "Tentu, berikut promo yang tersedia...",
  "session_id": "uuid-abc"
}
```

### Endpoint admin

| Method | Path | Fungsi |
|--------|------|--------|
| POST | `/webhook/incoming` | Terima & balas pesan otomatis |
| GET | `/webhook/sessions` | List session aktif |
| POST | `/webhook/training` | Upload dokumen untuk konteks |
| POST | `/webhook/persona` | Set instruksi/system prompt |

## 5. Fitur untuk Omnichannel

### Auto-reply basics
- [ ] Balas otomatis berdasarkan **konteks dokumen** (RAG)
- [ ] **Riwayat chat** per channel_id per platform
- [ ] **System prompt** khusus per bisnis (persona, tone)

### Advanced (optional)
- [ ] **Sentiment analysis** — deteksi marah? transfer ke human
- [ ] **Keyword trigger** — kata kunci tertentu → transfer human
- [ ] **Multi-language** — otomatis deteksi & balas sesuai bahasa
- [ ] **Human handoff** — AI bilang "saya hubungkan ke admin" + notifikasi
- [ ] **Rate limiting** — batas per channel_id per menit

## 6. Pilihan Implementasi

### Opsi A: Endpoint baru di service yang sama
Tambahkan `WebhookController` di Nest.js yang sudah ada.

**Pro**: Tidak perlu deploy service baru
**Kontra**: Kalau Ollama lagi berat, semua omnichannel ikut lambat

### Opsi B: Service terpisah (microservice)
Buat service Node.js minimalis khusus webhook, panggil API Groq/OpenAI.

**Pro**: Independen, bisa scaling sendiri
**Kontra**: Perlu orchestration tambahan

## 7. Contoh Request langsung (tanpa perlu deploy ulang)

Test dulu dengan curl sebelum integrasi:

```bash
# Groq API (gratis, daftar di console.groq.com)
curl https://api.groq.com/openai/v1/chat/completions \
  -H "Authorization: Bearer $GROQ_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "llama-3.1-70b-versatile",
    "messages": [
      {"role": "system", "content": "Kamu adalah customer service yang ramah."},
      {"role": "user", "content": "Halo, ada promo?"}
    ]
  }'
```

## 8. Langkah Implementasi

| Step | Apa | Durasi |
|------|-----|--------|
| 1 | Daftar Groq API (gratis) | 5 menit |
| 2 | Test endpoint Groq via curl | 10 menit |
| 3 | Tambah `provider` field di `.env` | 5 menit |
| 4 | Buat `WebhookController` endpoint `/webhook/incoming` | 30 menit |
| 5 | Integrasi dengan omnichannel app | 1-2 jam |
| 6 | Upload dokumen FAQ sebagai konteks | 15 menit |
| 7 | Testing end-to-end | 30 menit |

**Total**: ~3-4 jam untuk go-live basic auto-reply.

---

> **Status**: Saat ini sistem berjalan dengan Ollama (Hermes 3) lokal. Untuk omnichannel, cukup tambah provider Groq/OpenAI sebagai opsi cloud agar lebih cepat dan tidak bergantung pada laptop 24/7.
