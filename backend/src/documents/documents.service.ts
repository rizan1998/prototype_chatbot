import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { RagService } from '../rag/rag.service';

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private prisma: PrismaService,
    private rag: RagService,
  ) {}

  async uploadDocument(filename: string, mimeType: string, content: string) {
    const doc = await this.prisma.document.create({
      data: { filename, mimeType, content },
    });

    try {
      await this.rag.addDocument(doc.id, content, { filename });
      await this.prisma.document.update({
        where: { id: doc.id },
        data: { indexed: true },
      });
    } catch (err) {
      this.logger.warn(`Document saved but indexing failed: ${(err as Error).message}`);
    }

    return this.prisma.document.findUnique({ where: { id: doc.id } });
  }

  async listDocuments() {
    return this.prisma.document.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, filename: true, mimeType: true, createdAt: true, indexed: true },
    });
  }

  async getDocument(id: string) {
    return this.prisma.document.findUnique({ where: { id } });
  }

  async deleteDocument(id: string) {
    try {
      await this.rag.deleteDocument(id);
    } catch (err) {
      this.logger.warn(`Failed to remove from vector store: ${(err as Error).message}`);
    }
    await this.prisma.document.delete({ where: { id } });
  }

  async reindexAll() {
    const docs = await this.prisma.document.findMany({ where: { indexed: false } });
    for (const doc of docs) {
      try {
        await this.rag.addDocument(doc.id, doc.content, { filename: doc.filename });
        await this.prisma.document.update({
          where: { id: doc.id },
          data: { indexed: true },
        });
        this.logger.log(`Reindexed: ${doc.filename}`);
      } catch (err) {
        this.logger.warn(`Reindex failed for ${doc.filename}: ${(err as Error).message}`);
      }
    }
    return { reindexed: docs.length };
  }
}
