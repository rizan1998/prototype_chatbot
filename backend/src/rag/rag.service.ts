import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LlmService } from '../llm/llm.service';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);
  private readonly chromaUrl: string;
  private collectionName = 'hermes_docs';
  private chromaReady = false;

  constructor(
    private config: ConfigService,
    private llm: LlmService,
    private prisma: PrismaService,
  ) {
    this.chromaUrl = this.config.get<string>('CHROMA_URL', 'http://localhost:8000');
    this.initCollection();
  }

  private async initCollection() {
    try {
      const res = await fetch(`${this.chromaUrl}/api/v1/collections`);
      if (res.ok) {
        const collections = await res.json();
        const exists = collections.find((c: any) => c.name === this.collectionName);
        if (!exists) {
          const cr = await fetch(`${this.chromaUrl}/api/v1/collections`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: this.collectionName }),
          });
          if (cr.ok) this.logger.log('Chroma collection created');
        }
        this.chromaReady = true;
        this.logger.log('ChromaDB ready');
      }
    } catch (err) {
      this.logger.warn(`ChromaDB unavailable: ${(err as Error).message}. Using DB fallback.`);
    }
  }

  async addDocument(companyId: string, id: string, text: string, metadata?: Record<string, unknown>) {
    const chunks = this.chunkText(text, 500);
    if (!this.chromaReady) {
      this.logger.log(`Document ${id} saved to DB (Chroma not available)`);
      return;
    }

    try {
      const embeddings = await Promise.all(chunks.map(c => this.llm.generateEmbedding(c)));
      await fetch(`${this.chromaUrl}/api/v1/collections/${this.collectionName}/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: chunks.map((_, i) => `${id}_chunk_${i}`),
          embeddings,
          metadatas: chunks.map(() => ({ companyId, documentId: id, ...metadata })),
          documents: chunks,
        }),
      });
      this.logger.log(`Document ${id} indexed in Chroma`);
    } catch (err) {
      this.logger.warn(`Chroma indexing failed: ${(err as Error).message}`);
    }
  }

  async queryContext(companyId: string, query: string, topK = 3): Promise<string> {
    let result: string | null = null;

    if (this.chromaReady) {
      result = await this.queryChroma(companyId, query, topK);
    }

    if (!result) {
      result = await this.queryDatabase(companyId, query, topK);
    }

    return result ?? '';
  }

  private async queryChroma(companyId: string, query: string, topK: number): Promise<string | null> {
    try {
      const embedding = await this.llm.generateEmbedding(query);
      const res = await fetch(`${this.chromaUrl}/api/v1/collections/${this.collectionName}/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query_embeddings: [embedding],
          n_results: topK,
          where: { companyId },
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        this.logger.warn(`Chroma query failed (${res.status}): ${errText}`);
        return null;
      }
      const data = await res.json();
      const docs: string[] = data.documents?.[0] ?? [];
      if (docs.length > 0) {
        this.logger.log(`Chroma returned ${docs.length} results`);
        return docs.join('\n\n---\n\n');
      }
      return null;
    } catch (err) {
      this.logger.warn(`Chroma query error: ${(err as Error).message}`);
      return null;
    }
  }

  private async queryDatabase(companyId: string, query: string, topK: number): Promise<string> {
    try {
      const clean = query.toLowerCase().replace(/[^a-z0-9\s]/g, '');
      const keywords = clean.split(/\s+/).filter(w => w.length > 3);
      const docs = await this.prisma.document.findMany({
        where: { companyId, indexed: true },
      });
      if (docs.length === 0) return '';

      const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const scored: { text: string; score: number }[] = [];
      for (const doc of docs) {
        const content = doc.content.toLowerCase();
        let score = 0;
        for (const kw of keywords) {
          const regex = new RegExp(escapeRegex(kw), 'gi');
          const matches = content.match(regex);
          if (matches) score += matches.length;
        }
        if (score > 0) {
          const chunks = this.chunkText(doc.content, 500);
          for (const chunk of chunks) {
            let chunkScore = 0;
            for (const kw of keywords) {
              const regex = new RegExp(escapeRegex(kw), 'gi');
              const matches = chunk.toLowerCase().match(regex);
              if (matches) chunkScore += matches.length;
            }
            if (chunkScore > 0) scored.push({ text: chunk, score: chunkScore });
          }
        }
      }

      scored.sort((a, b) => b.score - a.score);
      const top = scored.slice(0, topK);
      if (top.length > 0) {
        this.logger.log(`DB fallback returned ${top.length} results`);
        return top.map(t => t.text).join('\n\n---\n\n');
      }
      return '';
    } catch (err) {
      this.logger.error(`DB query failed: ${(err as Error).message}`);
      return '';
    }
  }

  async deleteDocument(companyId: string, id: string) {
    if (this.chromaReady) {
      try {
        await fetch(`${this.chromaUrl}/api/v1/collections/${this.collectionName}/delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ where: { companyId, documentId: id } }),
        });
      } catch (err) {
        this.logger.warn(`Chroma delete failed: ${(err as Error).message}`);
      }
    }
  }

  private chunkText(text: string, chunkSize: number): string[] {
    const chunks: string[] = [];
    let start = 0;
    while (start < text.length) {
      const end = Math.min(start + chunkSize, text.length);
      chunks.push(text.slice(start, end));
      start = end;
    }
    return chunks;
  }
}