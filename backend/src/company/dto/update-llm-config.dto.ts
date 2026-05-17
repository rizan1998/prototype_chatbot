import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsIn, MinLength, MaxLength } from 'class-validator';

export class UpdateLlmConfigDto {
  @ApiProperty({ example: 'ollama', description: 'LLM provider: ollama or groq' })
  @IsString()
  @IsIn(['ollama', 'groq'])
  llmProvider: string;

  @ApiProperty({ example: 'hermes3', description: 'Model name for the chosen provider' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  llmModel: string;
}
