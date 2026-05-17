import { Injectable, Logger, ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma.service';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { v4 as uuid } from 'uuid';

export interface JwtPayload {
  sub: string;
  companyId: string;
  email: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly devMode: boolean;

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {
    this.devMode = this.config.get<string>('NODE_ENV') !== 'production';
  }

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const hashed = await bcrypt.hash(dto.password, 10);
    const company = await this.prisma.company.create({ data: { name: dto.companyName } });
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashed,
        companyId: company.id,
      },
    });

    const payload: JwtPayload = { sub: user.id, companyId: company.id, email: user.email };
    const token = this.jwt.sign(payload);

    return { token, companyId: company.id, companyName: company.name };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const payload: JwtPayload = { sub: user.id, companyId: user.companyId, email: user.email };
    const token = this.jwt.sign(payload);

    const company = await this.prisma.company.findUnique({ where: { id: user.companyId } });

    return { token, companyId: user.companyId, companyName: company?.name ?? '' };
  }

  async validateToken(token: string): Promise<JwtPayload | null> {
    try {
      return this.jwt.verify<JwtPayload>(token);
    } catch {
      return null;
    }
  }
}
