import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { LlmService } from '../llm/llm.service';
import { RagService } from '../rag/rag.service';
import { CsIntentService } from '../cs-intent/cs-intent.service';
import { detectInjection } from '../common/constants';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private prisma: PrismaService,
    private llm: LlmService,
    private rag: RagService,
    private csIntent: CsIntentService,
  ) {}

  async sendMessage(
    companyId: string,
    message: string,
    sessionId?: string,
  ): Promise<{ reply: string; sessionId: string }> {
    if (detectInjection(message)) {
      this.logger.warn(`[ABUSE] Injection attempt from company ${companyId}: "${message.slice(0, 100)}"`);
      throw new BadRequestException('Pesan Anda tidak sesuai dengan pedoman penggunaan.');
    }

    let session;
    if (sessionId) {
      session = await this.prisma.chatSession.findFirst({
        where: { id: sessionId, companyId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
      if (!session) {
        throw new NotFoundException('Session not found');
      }

      // Guard against injection spread across multiple messages
      for (const m of session.messages) {
        if (m.role === 'user' && detectInjection(m.content)) {
          this.logger.warn(`[ABUSE] Historical injection found in session ${sessionId} (company: ${companyId})`);
          throw new BadRequestException('Pesan sebelumnya mengandung konten yang tidak sesuai.');
        }
      }
    } else {
      session = await this.prisma.chatSession.create({
        data: {
          companyId,
          title: message.slice(0, 80),
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
    }

    await this.prisma.chatMessage.create({
      data: {
        companyId,
        sessionId: session.id,
        role: 'user',
        content: message,
      },
    });

    const recentMessages = session.messages.slice(-20);
    const chatHistory = recentMessages.map((m) => ({
      role: m.role as 'user' | 'assistant' | 'system',
      content: m.content,
    }));

    chatHistory.push({ role: 'user' as const, content: message });

    const prevUserMessages = recentMessages.filter(m => m.role === 'user').map(m => m.content);
    const wordCount = message.split(/\s+/).filter(Boolean).length;
    const ragQuery = wordCount <= 5 && prevUserMessages.length > 0
      ? `${prevUserMessages[prevUserMessages.length - 1]} ${message}`
      : message;
    const context = await this.rag.queryContext(companyId, ragQuery);

    const csMatch = await this.csIntent.detect(companyId, message);

    let reply: string;

    if (csMatch) {
      reply = csMatch.response;
    } else {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
        select: { systemPrompt: true, llmProvider: true, llmModel: true },
      });

      reply = await this.llm.chat(
        chatHistory,
        context,
        company?.systemPrompt,
        { provider: company?.llmProvider as 'ollama' | 'groq', model: company?.llmModel ?? '' },
      );
    }

    await this.prisma.chatMessage.create({
      data: {
        companyId,
        sessionId: session.id,
        role: 'assistant',
        content: reply,
      },
    });

    return { reply, sessionId: session.id };
  }

  async getSessions(companyId: string) {
    return this.prisma.chatSession.findMany({
      where: { companyId },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { messages: true } } },
    });
  }

  async getSessionMessages(companyId: string, sessionId: string) {
    const session = await this.prisma.chatSession.findFirst({
      where: { id: sessionId, companyId },
    });
    if (!session) throw new NotFoundException('Session not found');

    return this.prisma.chatMessage.findMany({
      where: { sessionId, companyId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async deleteSession(companyId: string, sessionId: string) {
    const session = await this.prisma.chatSession.findFirst({
      where: { id: sessionId, companyId },
    });
    if (!session) throw new NotFoundException('Session not found');

    await this.prisma.chatSession.delete({ where: { id: sessionId } });
  }
}
