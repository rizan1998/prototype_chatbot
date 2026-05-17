import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { RagService } from '../rag/rag.service';
import { detectInjection, sanitizeContent } from '../common/constants';

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private prisma: PrismaService,
    private rag: RagService,
  ) {}

  async uploadDocument(companyId: string, filename: string, mimeType: string, content: string) {
    if (detectInjection(content)) {
      this.logger.warn(`[ABUSE] Injection patterns detected in document "${filename}" (company: ${companyId})`);
    }

    const cleanContent = sanitizeContent(content);

    const doc = await this.prisma.document.create({
      data: { companyId, filename, mimeType, content: cleanContent },
    });

    try {
      await this.rag.addDocument(companyId, doc.id, cleanContent, { filename });
      await this.prisma.document.update({
        where: { id: doc.id },
        data: { indexed: true },
      });
    } catch (err) {
      this.logger.warn(`Document saved but indexing failed: ${(err as Error).message}`);
    }

    return this.prisma.document.findUnique({ where: { id: doc.id } });
  }

  async listDocuments(companyId: string) {
    return this.prisma.document.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, filename: true, mimeType: true, createdAt: true, indexed: true },
    });
  }

  async getDocument(companyId: string, id: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id, companyId },
    });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }

  async deleteDocument(companyId: string, id: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id, companyId },
    });
    if (!doc) throw new NotFoundException('Document not found');

    try {
      await this.rag.deleteDocument(companyId, id);
    } catch (err) {
      this.logger.warn(`Failed to remove from vector store: ${(err as Error).message}`);
    }
    await this.prisma.document.delete({ where: { id } });
  }

  async reindexAll(companyId: string) {
    const docs = await this.prisma.document.findMany({
      where: { companyId, indexed: false },
    });
    for (const doc of docs) {
      try {
        await this.rag.addDocument(companyId, doc.id, doc.content, { filename: doc.filename });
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
