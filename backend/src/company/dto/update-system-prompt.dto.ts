import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';

export class UpdateSystemPromptDto {
  @ApiProperty({ example: 'Anda adalah asisten klinik. Jawab hanya pertanyaan seputar layanan klinik.', description: 'Custom system prompt for the AI assistant' })
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  systemPrompt: string;
}