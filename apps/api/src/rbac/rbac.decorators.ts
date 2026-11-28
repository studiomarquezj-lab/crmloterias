import { SetMetadata } from '@nestjs/common';
import type { PermissionCode } from '@crm/contracts';

export const REQUIRED_PERMISSIONS_KEY = 'crm:required_permissions';
export const IS_PUBLIC_KEY = 'crm:is_public';

/**
 * Declara los permisos RBAC obligatorios para acceder a un endpoint.
 */
export const RequirePermission = (...permissions: PermissionCode[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

/**
 * Marca explícitamente un endpoint como público (ej. /health, /auth/login).
 * Por defecto TODO endpoint está bloqueado (Deny-by-Default).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
