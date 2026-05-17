import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import { UnauthorizedException } from '@nestjs/common';
import { WS_RATE_LIMIT } from '../common/constants';

interface CompanyRateLimit {
  count: number;
  resetAt: number;
}

@WebSocketGateway({
  cors: { origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private rateLimits = new Map<string, CompanyRateLimit>();

  constructor(private chat: ChatService) {}

  private checkRateLimit(companyId: string): boolean {
    const now = Date.now();
    const entry = this.rateLimits.get(companyId);
    if (!entry || now > entry.resetAt) {
      this.rateLimits.set(companyId, { count: 1, resetAt: now + WS_RATE_LIMIT.windowMs });
      return true;
    }
    if (entry.count >= WS_RATE_LIMIT.maxPerCompany) {
      return false;
    }
    entry.count++;
    return true;
  }

  private cleanupRateLimits() {
    const now = Date.now();
    for (const [key, val] of this.rateLimits) {
      if (now > val.resetAt) this.rateLimits.delete(key);
    }
  }

  handleConnection(client: Socket) {
    const companyId = client.handshake.auth?.companyId || client.handshake.query?.companyId as string;
    const token = client.handshake.auth?.token || client.handshake.query?.token as string;

    if (!companyId) {
      client.emit('chat:error', { message: 'Missing company context' });
      client.disconnect();
      return;
    }

    client.data.companyId = companyId;
    client.data.token = token;
    client.join(`company:${companyId}`);
    console.log(`Client connected: ${client.id} (company: ${companyId})`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('chat:message')
  async handleMessage(
    client: Socket,
    payload: { message: string; sessionId?: string },
  ) {
    const companyId = client.data.companyId;
    if (!companyId) {
      client.emit('chat:error', { message: 'Missing company context' });
      return;
    }

    this.cleanupRateLimits();
    if (!this.checkRateLimit(companyId)) {
      client.emit('chat:error', { message: 'Too many requests. Please wait before sending another message.' });
      return;
    }

    try {
      const result = await this.chat.sendMessage(companyId, payload.message, payload.sessionId);
      client.emit('chat:reply', result);
    } catch (err) {
      client.emit('chat:error', { message: (err as Error).message });
    }
  }
}
