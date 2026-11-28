import { z } from 'zod';

export const RoleCodeSchema = z.enum([
  'SUPER_ADMIN',
  'ADMIN_OPERACIONES',
  'SUPERVISOR_B2C',
  'AGENTE_B2C',
  'FINANZAS_VALIDACION',
  'AUDITOR_SOLO_LECTURA',
  // Reservados para Fase 3 (Expansión B2B)
  'SUPERVISOR_B2B',
  'ASESOR_B2B',
]);

export type RoleCode = z.infer<typeof RoleCodeSchema>;

export const AccessScopeSchema = z.enum(['OWN', 'TEAM', 'ALL']);
export type AccessScope = z.infer<typeof AccessScopeSchema>;

export const PermissionCodeSchema = z.enum([
  'inbox:view_own',
  'inbox:view_team',
  'inbox:view_all',
  'inbox:reply',
  'inbox:reassign',
  'contacts:read',
  'contacts:write',
  'contacts:reveal_full_phone',
  'contacts:export_csv',
  'pipelines:b2c_manage',
  'pipelines:b2b_manage',
  'betf4:read_player',
  'betf4:log_manual_action',
  'betf4:read_agency',
  'betf4:create_agency',
  'agencies:approve_kyc',
  'workflows:manage',
  'campaigns:launch',
  'users:manage',
  'roles:manage',
  'settings:api_keys_manage',
  'audit:read',
]);

export type PermissionCode = z.infer<typeof PermissionCodeSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().trim().email('Correo electrónico inválido').toLowerCase(),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(128),
  mfaCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'El código MFA debe tener 6 dígitos')
    .optional(),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const MfaVerifyRequestSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'El código MFA debe tener 6 dígitos'),
});

export type MfaVerifyRequest = z.infer<typeof MfaVerifyRequestSchema>;

export const AuthUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string(),
  roles: z.array(RoleCodeSchema),
  permissions: z.array(PermissionCodeSchema),
  scope: AccessScopeSchema,
  mfaEnabled: z.boolean(),
});

export type AuthUser = z.infer<typeof AuthUserSchema>;
