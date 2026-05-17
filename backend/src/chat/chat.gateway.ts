import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';

@WebSocketGateway({
  cors: { origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private chat: ChatService) {}

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('chat:message')
  async handleMessage(
    client: Socket,
    payload: { message: string; sessionId?: string },
  ) {
    try {
      const result = await this.chat.sendMessage(payload.message, payload.sessionId);
      client.emit('chat:reply', result);
    } catch (err) {
      client.emit('chat:error', { message: (err as Error).message });
    }
  }
}
