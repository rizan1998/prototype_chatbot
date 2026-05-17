import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class CompanyService {
  private readonly logger = new Logger(CompanyService.name);

  constructor(private prisma: PrismaService) {}

  async getSettings(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { systemPrompt: true, llmProvider: true, llmModel: true },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async getSystemPrompt(companyId: string): Promise<{ systemPrompt: string }> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { systemPrompt: true },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async updateSystemPrompt(companyId: string, systemPrompt: string): Promise<{ systemPrompt: string }> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');

    await this.prisma.company.update({
      where: { id: companyId },
      data: { systemPrompt },
    });

    this.logger.log(`System prompt updated for company ${companyId}`);
    return { systemPrompt };
  }

  async getLlmConfig(companyId: string): Promise<{ llmProvider: string; llmModel: string }> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { llmProvider: true, llmModel: true },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async updateLlmConfig(
    companyId: string,
    llmProvider: string,
    llmModel: string,
  ): Promise<{ llmProvider: string; llmModel: string }> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');

    await this.prisma.company.update({
      where: { id: companyId },
      data: { llmProvider, llmModel },
    });

    this.logger.log(`LLM config updated for company ${companyId}: ${llmProvider}/${llmModel}`);
    return { llmProvider, llmModel };
  }
}