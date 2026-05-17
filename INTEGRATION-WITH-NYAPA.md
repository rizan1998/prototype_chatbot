# Integrasi Hermes AI dengan nyapa-whatsapp-api

## Arsitektur

nyapa-whatsapp-api sudah punya integrasi Knowledge Base via HTTP.
Hermes AI akan menggantikan (atau melengkapi) KB service tersebut.

## Cara Kerja

```
WhatsApp Message → nyapa-whatsapp-api
  → AiReplyProcessor (BullMQ queue)
    → POST ke Hermes AI: /chat/message
      Headers:
        x-company-id: <companyId>
        Authorization: Bearer <token>
      Body:
        { message: "...", sessionId: "..." }
    ← Response: { reply: "...", sessionId: "..." }
  → Kirim reply ke user WhatsApp
```

## Endpoint yang Dipanggil

### Chat
```
POST http://hermes-ai:3000/chat/message
Headers:
  x-company-id: <dari agent.companyId>
  Authorization: Bearer <hermes-api-token>
Body: {
  message: "user's message text",
  sessionId: "optional-existing-session-uuid"
}
Response: {
  reply: "AI response text",
  sessionId: "session-uuid"
}
```

### Knowledge Base (dokumen per company bisa dioverride)
```
POST http://hermes-ai:3000/auth/login
Body: { email: "...", password: "..." }
Response: { token, companyId, companyName }
```

## Yang Perlu Diubah di nyapa-whatsapp-api

### 1. AiReplyProcessor (session/queues/ai-reply/)
Ubah endpoint KB dari existing ke Hermes AI URL:
```
HERMES_AI_URL=http://hermes-ai:3000
HERMES_AI_TOKEN=<shared-api-token>
```

### 2. Kirim x-company-id
Dari job payload, companyId sudah ada:
```typescript
const companyId = job.data.companyId;
const res = await fetch(`${hermesAiUrl}/chat/message`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-company-id': companyId,
    'Authorization': `Bearer ${hermesAiToken}`,
  },
  body: JSON.stringify({ message, sessionId }),
});
```

### 3. Session Management
Simpak sessionId Hermes AI di ai_chat_sessions collection agar reply selanjutnya melanjutkan konteks percakapan yang sama.
