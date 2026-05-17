import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { CompanyGuard } from './guards/company.guard';
import { CompanyId } from './decorators/company-id.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new company' })
  async register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Login and get JWT token' })
  async login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post('verify')
  @UseGuards(CompanyGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify company context is valid' })
  async verify(@CompanyId() companyId: string) {
    return { valid: true, companyId };
  }
}
