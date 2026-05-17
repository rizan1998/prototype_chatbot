import { PartialType } from '@nestjs/swagger';
import { CreateCsIntentDto } from './create-cs-intent.dto';

export class UpdateCsIntentDto extends PartialType(CreateCsIntentDto) {}
