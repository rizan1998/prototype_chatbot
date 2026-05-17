import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

export interface CsIntentMatch {
  intent: string;
  response: string;
}

@Injectable()
export class CsIntentService {
  private readonly logger = new Logger(CsIntentService.name);

  constructor(private prisma: PrismaService) {}

  async detect(companyId: string, message: string): Promise<CsIntentMatch | null> {
    const intents = await this.prisma.csIntent.findMany({
      where: { companyId, isActive: true },
      orderBy: { priority: 'asc' },
    });

    if (intents.length === 0) return null;

    const clean = message.toLowerCase().trim().replace(/[^a-z0-9\s]/g, '');
    const words = clean.split(/\s+/).filter(Boolean);

    for (const intent of intents) {
      for (const pattern of intent.patterns) {
        const patternWords = pattern.toLowerCase().trim().split(/\s+/).filter(Boolean);
        if (patternWords.length === 0) continue;

        const allMatch = patternWords.every((pw: string) => words.includes(pw));
        if (allMatch) {
          this.logger.log(`Intent "${intent.intent}" matched pattern "${pattern}"`);
          return { intent: intent.intent, response: intent.response };
        }
      }
    }

    return null;
  }
}
