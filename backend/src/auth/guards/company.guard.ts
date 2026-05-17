import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class CompanyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const companyId = req.headers['x-company-id'];
    if (!companyId) {
      throw new UnauthorizedException('Missing x-company-id header');
    }
    return true;
  }
}
