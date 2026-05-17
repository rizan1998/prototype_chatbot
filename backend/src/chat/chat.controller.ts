import { Controller, Post, Get, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ChatService } from './chat.service';
import { ChatRequestDto } from './dto/chat-request.dto';
import { CompanyId } from '../auth/decorators/company-id.decorator';
import { CompanyGuard } from '../auth/guards/company.guard';

@ApiTags('chat')
@ApiBearerAuth()
@UseGuards(CompanyGuard)
@Controller('chat')
export class ChatController {
  constructor(private chat: ChatService) {}

  @Post('message')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @ApiOperation({ summary: 'Send a message and get AI reply' })
  async sendMessage(@Body() dto: ChatRequestDto, @CompanyId() companyId: string) {
    return this.chat.sendMessage(companyId, dto.message, dto.sessionId);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List all chat sessions for the company' })
  async getSessions(@CompanyId() companyId: string) {
    return this.chat.getSessions(companyId);
  }

  @Get('sessions/:id')
  @ApiOperation({ summary: 'Get messages in a session' })
  async getSessionMessages(@Param('id') id: string, @CompanyId() companyId: string) {
    return this.chat.getSessionMessages(companyId, id);
  }

  @Delete('sessions/:id')
  @ApiOperation({ summary: 'Delete a chat session' })
  async deleteSession(@Param('id') id: string, @CompanyId() companyId: string) {
    return this.chat.deleteSession(companyId, id);
  }
}
