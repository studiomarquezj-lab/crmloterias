import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { AuthUser } from '@crm/contracts';
import { IS_PUBLIC_KEY } from '../rbac/rbac.decorators';
import { getApiEnv } from '../common/env';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: AuthUser;
    }>();

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token de acceso requerido');
    }

    const token = authHeader.slice(7).trim();
    try {
      const env = getApiEnv();
      const payload = await this.jwtService.verifyAsync<AuthUser & { sub: string }>(token, {
        secret: env.JWT_ACCESS_SECRET,
        audience: 'crm-agent',
      });
      request.user = {
        id: payload.sub,
        email: payload.email,
        fullName: payload.fullName,
        roles: payload.roles,
        permissions: payload.permissions,
        scope: payload.scope,
        mfaEnabled: payload.mfaEnabled,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Token de acceso inválido o expirado');
    }
  }
}
