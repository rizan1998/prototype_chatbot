import { Controller, Post, Get, Delete, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { ChatRequestDto } from './dto/chat-request.dto';

@ApiTags('chat')
@Controller('chat')
export class ChatController {
  constructor(private chat: ChatService) {}

  @Post('message')
  @ApiOperation({ summary: 'Send a message and get AI reply' })
  async sendMessage(@Body() dto: ChatRequestDto) {
    return this.chat.sendMessage(dto.message, dto.sessionId);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List all chat sessions' })
  async getSessions() {
    return this.chat.getSessions();
  }

  @Get('sessions/:id')
  @ApiOperation({ summary: 'Get messages in a session' })
  async getSessionMessages(@Param('id') id: string) {
    return this.chat.getSessionMessages(id);
  }

  @Delete('sessions/:id')
  @ApiOperation({ summary: 'Delete a chat session' })
  async deleteSession(@Param('id') id: string) {
    return this.chat.deleteSession(id);
  }
}
