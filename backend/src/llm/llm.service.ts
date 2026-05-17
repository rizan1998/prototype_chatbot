import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

type LlmProvider = 'ollama' | 'groq';

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly provider: LlmProvider;
  private readonly ollamaUrl: string;
  private readonly ollamaModel: string;
  private readonly groqApiKey: string;
  private readonly groqModel: string;

  constructor(private config: ConfigService) {
    this.provider = this.config.get<LlmProvider>('LLM_PROVIDER', 'ollama');
    this.ollamaUrl = this.config.get<string>('OLLAMA_URL', 'http://localhost:11434');
    this.ollamaModel = this.config.get<string>('OLLAMA_MODEL', 'hermes3');
    this.groqApiKey = this.config.get<string>('GROQ_API_KEY', '');
    this.groqModel = this.config.get<string>('GROQ_MODEL', 'llama-3.1-70b-versatile');
  }

  async chat(messages: ChatMessage[], context?: string): Promise<string> {
    const systemPrompt = context
      ? `You are a helpful AI assistant. Use the following context to answer the user's questions:\n\n${context}`
      : 'You are a helpful AI assistant.';

    if (this.provider === 'groq') {
      return this.chatGroq(messages, systemPrompt);
    }
    return this.chatOllama(messages, systemPrompt);
  }

  private async chatOllama(messages: ChatMessage[], systemPrompt: string): Promise<string> {
    const body = {
      model: this.ollamaModel,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      stream: false,
    };

    try {
      const res = await fetch(`${this.ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Ollama error ${res.status}: ${errText}`);
      }

      const data = await res.json();
      return data.message?.content ?? '';
    } catch (err) {
      this.logger.error(`Ollama LLM call failed: ${(err as Error).message}`);
      throw err;
    }
  }

  private async chatGroq(messages: ChatMessage[], systemPrompt: string): Promise<string> {
    const body = {
      model: this.groqModel,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      stream: false,
    };

    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.groqApiKey}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Groq error ${res.status}: ${errText}`);
      }

      const data = await res.json();
      return data.choices?.[0]?.message?.content ?? '';
    } catch (err) {
      this.logger.error(`Groq LLM call failed: ${(err as Error).message}`);
      throw err;
    }
  }

  async generateEmbedding(text: string): Promise<number[]> {
    const body = {
      model: 'nomic-embed-text',
      prompt: text,
    };

    try {
      const res = await fetch(`${this.ollamaUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Embedding error ${res.status}: ${errText}`);
      }

      const data = await res.json();
      return data.embedding;
    } catch (err) {
      this.logger.error(`Embedding failed (Ollama may not be running): ${(err as Error).message}`);
      throw err;
    }
  }
}
