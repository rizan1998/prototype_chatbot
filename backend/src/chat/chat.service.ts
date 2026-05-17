import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { LlmService } from '../llm/llm.service';
import { RagService } from '../rag/rag.service';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private prisma: PrismaService,
    private llm: LlmService,
    private rag: RagService,
  ) {}

  async sendMessage(message: string, sessionId?: string): Promise<{ reply: string; sessionId: string }> {
    let session;
    if (sessionId) {
      session = await this.prisma.chatSession.findUnique({
        where: { id: sessionId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
      if (!session) {
        throw new Error('Session not found');
      }
    } else {
      session = await this.prisma.chatSession.create({
        data: { title: message.slice(0, 80) },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
    }

    await this.prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        role: 'user',
        content: message,
      },
    });

    const chatHistory = session.messages.map((m) => ({
      role: m.role as 'user' | 'assistant' | 'system',
      content: m.content,
    }));

    chatHistory.push({ role: 'user' as const, content: message });

    const context = await this.rag.queryContext(message);

    const reply = await this.llm.chat(chatHistory, context);

    await this.prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        role: 'assistant',
        content: reply,
      },
    });

    return { reply, sessionId: session.id };
  }

  async getSessions() {
    return this.prisma.chatSession.findMany({
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { messages: true } } },
    });
  }

  async getSessionMessages(sessionId: string) {
    return this.prisma.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async deleteSession(sessionId: string) {
    await this.prisma.chatSession.delete({ where: { id: sessionId } });
  }
}
