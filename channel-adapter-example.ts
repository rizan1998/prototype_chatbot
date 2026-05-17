// ============================================================
// 1. INTERFACE — format standar internal
// ============================================================

interface IncomingMessage {
  channel: 'whatsapp' | 'telegram' | 'web' | 'email'
  tenantId: string
  userId: string
  text: string
  attachments?: { type: string; url: string }[]
}

interface OutgoingMessage {
  text: string
  attachments?: { type: string; url: string }[]
}

interface ChannelAdapter {
  readonly channel: string
  send(userId: string, msg: OutgoingMessage): Promise<void>
  // setiap channel punya cara receive sendiri (webhook, ws, dll),
  // tapi outputnya harus IncomingMessage
}

// ============================================================
// 2. IMPLEMENTASI — tiap channel punya adapter sendiri
// ============================================================

// --- WhatsApp Adapter ---
class WhatsAppAdapter implements ChannelAdapter {
  readonly channel = 'whatsapp'

  async send(userId: string, msg: OutgoingMessage) {
    // Kirim balasan via WhatsApp Business API
    await fetch(`https://graph.facebook.com/v18.0/${process.env.WA_PHONE}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WA_TOKEN}` },
      body: JSON.stringify({
        to: userId,
        type: 'text',
        text: { body: msg.text },
      }),
    })
  }

  // Webhook handler — WhatsApp kirim data mentah, adapter ubah ke format baku
  handleWebhook(raw: any): IncomingMessage {
    return {
      channel: 'whatsapp',
      tenantId: this.extractTenant(raw),      // dari nomor bisnis
      userId: raw.entry[0].changes[0].value.messages[0].from,
      text: raw.entry[0].changes[0].value.messages[0].text.body,
    }
  }

  private extractTenant(raw: any): string {
    // mapping nomor WA bisnis → tenant
    const phone = raw.entry[0].changes[0].value.metadata.display_phone_number
    return phone === '628111111' ? 'klinik-sehat' : 'default'
  }
}

// --- Telegram Adapter ---
class TelegramAdapter implements ChannelAdapter {
  readonly channel = 'telegram'

  async send(userId: string, msg: OutgoingMessage) {
    await fetch(`https://api.telegram.org/bot${process.env.TG_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: userId, text: msg.text }),
    })
  }

  // Webhook dari Telegram
  handleWebhook(raw: any): IncomingMessage {
    return {
      channel: 'telegram',
      tenantId: 'default',           // atau dari grup/channel
      userId: String(raw.message.from.id),
      text: raw.message.text,
    }
  }
}

// --- Web Chat Adapter (current) ---
class WebChatAdapter implements ChannelAdapter {
  readonly channel = 'web'

  // Socket.IO sudah handle send/receive realtime
  async send(userId: string, msg: OutgoingMessage) {
    // userI = socketId, kirim via socket
    this.server?.to(userId).emit('chat:reply', { reply: msg.text })
  }

  private server: any

  fromSocket(socketId: string, text: string, tenantId: string): IncomingMessage {
    return {
      channel: 'web',
      tenantId,
      userId: socketId,
      text,
    }
  }
}

// ============================================================
// 3. CORE SYSTEM — tidak peduli channel mana
// ============================================================

class ChatOrchestrator {
  private adapters: Map<string, ChannelAdapter> = new Map()

  register(channel: string, adapter: ChannelAdapter) {
    this.adapters.set(channel, adapter)
  }

  async handleMessage(msg: IncomingMessage) {
    // 👇 semua channel masuk sini dengan format SAMA
    const reply = await this.getAIResponse(msg.tenantId, msg.text)
    const adapter = this.adapters.get(msg.channel)
    if (adapter) {
      await adapter.send(msg.userId, { text: reply })
    }
  }

  private async getAIResponse(tenantId: string, text: string): Promise<string> {
    // RAG spesifik per tenant
    const context = await this.rag.query(tenantId, text)
    return this.llm.chat(text, context)
  }

  // ...rag, llm...
}

// ============================================================
// 4. PENGGUNAAN
// ============================================================

const orchestrator = new ChatOrchestrator()
orchestrator.register('whatsapp', new WhatsAppAdapter())
orchestrator.register('telegram', new TelegramAdapter())
orchestrator.register('web', new WebChatAdapter())

// Webhook WA masuk — data WA mentah
// WhatsAppAdapter.handleWebhook(raw) → IncomingMessage
// ChatOrchestrator.handleMessage(incoming)

// Webhook TG masuk — data TG mentah
// TelegramAdapter.handleWebhook(raw) → IncomingMessage
// ChatOrchestrator.handleMessage(incoming)

// Chat dari web — socket event
// WebChatAdapter.fromSocket(id, text, tenant) → IncomingMessage
// ChatOrchestrator.handleMessage(incoming)