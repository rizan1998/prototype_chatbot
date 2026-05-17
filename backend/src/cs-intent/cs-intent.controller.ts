import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { PrismaService } from '../common/prisma.service';
import { CompanyId } from '../auth/decorators/company-id.decorator';
import { CompanyGuard } from '../auth/guards/company.guard';
import { CreateCsIntentDto } from './dto/create-cs-intent.dto';
import { UpdateCsIntentDto } from './dto/update-cs-intent.dto';

@ApiTags('CS Intents')
@ApiBearerAuth()
@UseGuards(CompanyGuard)
@Controller('cs-intents')
export class CsIntentController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all CS intents for the company' })
  async findAll(@CompanyId() companyId: string) {
    return this.prisma.csIntent.findMany({
      where: { companyId },
      orderBy: [{ intent: 'asc' }, { priority: 'asc' }],
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new CS intent' })
  async create(@CompanyId() companyId: string, @Body() dto: CreateCsIntentDto) {
    return this.prisma.csIntent.create({
      data: {
        companyId,
        intent: dto.intent,
        priority: dto.priority,
        patterns: dto.patterns,
        response: dto.response,
        isActive: dto.isActive ?? true,
      },
    });
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a CS intent' })
  async update(
    @CompanyId() companyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateCsIntentDto,
  ) {
    await this.prisma.csIntent.findFirstOrThrow({ where: { id, companyId } });
    return this.prisma.csIntent.update({
      where: { id },
      data: dto,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a CS intent' })
  async remove(@CompanyId() companyId: string, @Param('id') id: string) {
    await this.prisma.csIntent.findFirstOrThrow({ where: { id, companyId } });
    await this.prisma.csIntent.delete({ where: { id } });
    return { success: true };
  }
}
