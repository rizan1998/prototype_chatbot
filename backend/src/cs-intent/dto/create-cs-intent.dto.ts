import { IsString, IsNumber, IsArray, IsOptional, IsBoolean } from 'class-validator';

export class CreateCsIntentDto {
  @IsString()
  intent: string;

  @IsNumber()
  priority: number;

  @IsArray()
  @IsString({ each: true })
  patterns: string[];

  @IsString()
  response: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
