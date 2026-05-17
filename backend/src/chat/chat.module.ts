import { Module } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { RagModule } from '../rag/rag.module';
import { LlmModule } from '../llm/llm.module';

@Module({
  imports: [RagModule, LlmModule],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway],
})
export class ChatModule {}
