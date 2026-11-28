import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthUser, PermissionCode } from '@crm/contracts';
import { hasPermission } from '@crm/security';
import { IS_PUBLIC_KEY, REQUIRED_PERMISSIONS_KEY } from './rbac.decorators';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<PermissionCode[] | undefined>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Deny-by-Default: si un endpoint privado no declara permisos explícitos, se niega el acceso.
    if (!requiredPermissions || requiredPermissions.length === 0) {
      throw new ForbiddenException('Acceso denegado: endpoint sin política RBAC declarada');
    }

    const request = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Usuario no autenticado');
    }

    const allowed = requiredPermissions.every((perm) => hasPermission(user.permissions, perm));
    if (!allowed) {
      throw new ForbiddenException('Permisos insuficientes para realizar esta acción');
    }

    return true;
  }
}
