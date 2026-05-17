import { Module } from '@nestjs/common';
import { CsIntentService } from './cs-intent.service';
import { CsIntentController } from './cs-intent.controller';

@Module({
  controllers: [CsIntentController],
  providers: [CsIntentService],
  exports: [CsIntentService],
})
export class CsIntentModule {}
