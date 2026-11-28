import type { AccessScope, PermissionCode, RoleCode } from '@crm/contracts';

export interface RoleDefinition {
  code: RoleCode;
  name: string;
  defaultScope: AccessScope;
  permissions: readonly PermissionCode[];
}

export const SYSTEM_ROLE_DEFINITIONS: readonly RoleDefinition[] = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Administrador',
    defaultScope: 'ALL',
    permissions: [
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
    ],
  },
  {
    code: 'ADMIN_OPERACIONES',
    name: 'Administrador de Operaciones',
    defaultScope: 'ALL',
    permissions: [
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
      'workflows:manage',
      'campaigns:launch',
      'users:manage',
      'audit:read',
    ],
  },
  {
    code: 'SUPERVISOR_B2C',
    name: 'Supervisor B2C (Jugadores)',
    defaultScope: 'TEAM',
    permissions: [
      'inbox:view_own',
      'inbox:view_team',
      'inbox:reply',
      'inbox:reassign',
      'contacts:read',
      'contacts:write',
      'contacts:reveal_full_phone',
      'pipelines:b2c_manage',
      'betf4:read_player',
      'betf4:log_manual_action',
      'campaigns:launch',
    ],
  },
  {
    code: 'AGENTE_B2C',
    name: 'Agente B2C (Atención y Ventas)',
    defaultScope: 'OWN',
    permissions: [
      'inbox:view_own',
      'inbox:reply',
      'contacts:read',
      'contacts:write',
      'pipelines:b2c_manage',
      'betf4:read_player',
      'betf4:log_manual_action',
    ],
  },
  {
    code: 'FINANZAS_VALIDACION',
    name: 'Finanzas y Validación de Pagos',
    defaultScope: 'ALL',
    permissions: [
      'inbox:view_own',
      'contacts:read',
      'contacts:reveal_full_phone',
      'betf4:read_player',
      'betf4:log_manual_action',
    ],
  },
  {
    code: 'AUDITOR_SOLO_LECTURA',
    name: 'Auditor (Solo Lectura)',
    defaultScope: 'ALL',
    permissions: ['inbox:view_all', 'contacts:read', 'betf4:read_player', 'audit:read'],
  },
  // Preparados para Fase 3 (B2B)
  {
    code: 'SUPERVISOR_B2B',
    name: 'Supervisor B2B (Agencias - Fase 3)',
    defaultScope: 'TEAM',
    permissions: [
      'inbox:view_own',
      'inbox:view_team',
      'inbox:reply',
      'inbox:reassign',
      'contacts:read',
      'contacts:write',
      'contacts:reveal_full_phone',
      'pipelines:b2b_manage',
      'agencies:approve_kyc',
      'betf4:read_agency',
      'betf4:create_agency',
    ],
  },
  {
    code: 'ASESOR_B2B',
    name: 'Asesor B2B (Agencias - Fase 3)',
    defaultScope: 'OWN',
    permissions: [
      'inbox:view_own',
      'inbox:reply',
      'contacts:read',
      'contacts:write',
      'pipelines:b2b_manage',
      'betf4:read_agency',
    ],
  },
];

export function hasPermission(
  grantedPermissions: readonly PermissionCode[],
  requiredPermission: PermissionCode,
): boolean {
  return grantedPermissions.includes(requiredPermission);
}

const SCOPE_RANK: Record<AccessScope, number> = {
  OWN: 1,
  TEAM: 2,
  ALL: 3,
};

export function resolveHighestScope(scopes: readonly AccessScope[]): AccessScope {
  let highest: AccessScope = 'OWN';
  for (const s of scopes) {
    if (SCOPE_RANK[s] > SCOPE_RANK[highest]) {
      highest = s;
    }
  }
  return highest;
}
