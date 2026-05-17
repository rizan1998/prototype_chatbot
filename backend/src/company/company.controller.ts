import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { CompanyService } from './company.service';
import { UpdateSystemPromptDto } from './dto/update-system-prompt.dto';
import { UpdateLlmConfigDto } from './dto/update-llm-config.dto';
import { CompanyId } from '../auth/decorators/company-id.decorator';
import { CompanyGuard } from '../auth/guards/company.guard';

@ApiTags('Company')
@ApiBearerAuth()
@UseGuards(CompanyGuard)
@Controller('company')
export class CompanyController {
  constructor(private companyService: CompanyService) {}

  @Get('settings')
  @ApiOperation({ summary: 'Get all company settings (system prompt + LLM config)' })
  getSettings(@CompanyId() companyId: string) {
    return this.companyService.getSettings(companyId);
  }

  @Get('system-prompt')
  @ApiOperation({ summary: 'Get company system prompt' })
  getSystemPrompt(@CompanyId() companyId: string) {
    return this.companyService.getSystemPrompt(companyId);
  }

  @Put('system-prompt')
  @ApiOperation({ summary: 'Update company system prompt' })
  updateSystemPrompt(
    @CompanyId() companyId: string,
    @Body() dto: UpdateSystemPromptDto,
  ) {
    return this.companyService.updateSystemPrompt(companyId, dto.systemPrompt);
  }

  @Get('llm-config')
  @ApiOperation({ summary: 'Get company LLM configuration' })
  getLlmConfig(@CompanyId() companyId: string) {
    return this.companyService.getLlmConfig(companyId);
  }

  @Put('llm-config')
  @ApiOperation({ summary: 'Update company LLM configuration' })
  updateLlmConfig(
    @CompanyId() companyId: string,
    @Body() dto: UpdateLlmConfigDto,
  ) {
    return this.companyService.updateLlmConfig(companyId, dto.llmProvider, dto.llmModel);
  }
}