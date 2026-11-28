import { PrismaClient, PipelineCategory, TeamChannelType } from '@prisma/client';
import argon2 from 'argon2';
import { SYSTEM_ROLE_DEFINITIONS } from '@crm/security';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('Iniciando seed de CRM Loterías (Venezuela - VES · Etapa 1 B2C)...');

  // 1. Crear catálogo de permisos
  const allPermissionCodes = new Set<string>();
  for (const roleDef of SYSTEM_ROLE_DEFINITIONS) {
    for (const perm of roleDef.permissions) {
      allPermissionCodes.add(perm);
    }
  }

  for (const code of allPermissionCodes) {
    const [moduleName = 'core'] = code.split(':');
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: {
        code,
        module: moduleName,
        description: `Permiso ${code}`,
      },
    });
  }

  // 2. Crear roles del sistema y asignar permisos
  for (const roleDef of SYSTEM_ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: {
        name: roleDef.name,
        defaultScope: roleDef.defaultScope,
        isSystem: true,
      },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        defaultScope: roleDef.defaultScope,
        isSystem: true,
      },
    });

    for (const permCode of roleDef.permissions) {
      const perm = await prisma.permission.findUniqueOrThrow({ where: { code: permCode } });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: perm.id,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId: perm.id,
        },
      });
    }
  }

  // 3. Crear equipos base para Etapa 1 (B2C)
  const baseTeams = [
    { name: 'Ventas B2C (Jugadores)', channelType: TeamChannelType.B2C },
    { name: 'Soporte y Premios B2C', channelType: TeamChannelType.B2C },
    { name: 'Finanzas y Validación Pagos', channelType: TeamChannelType.FINANCE },
  ];

  for (const t of baseTeams) {
    await prisma.team.upsert({
      where: { name: t.name },
      update: {},
      create: t,
    });
  }

  // 4. Crear pipelines B2C por defecto
  const salesPipeline = await prisma.pipeline.upsert({
    where: { name: 'Ventas Jugadores B2C' },
    update: {},
    create: {
      name: 'Ventas Jugadores B2C',
      category: PipelineCategory.B2C_SALES,
      isActive: true,
    },
  });

  const salesStages = [
    { name: 'Lead Nuevo', position: 1, color: '#6366F1', slaHours: 1, isWon: false, isLost: false },
    { name: 'En Conversación', position: 2, color: '#3B82F6', slaHours: 4, isWon: false, isLost: false },
    { name: 'Primera Recarga / Jugada', position: 3, color: '#F59E0B', slaHours: 24, isWon: false, isLost: false },
    { name: 'Jugador Recurrente', position: 4, color: '#10B981', slaHours: null, isWon: true, isLost: false },
    { name: 'VIP', position: 5, color: '#8B5CF6', slaHours: null, isWon: true, isLost: false },
    { name: 'Inactivo / Descartado', position: 6, color: '#94A3B8', slaHours: null, isWon: false, isLost: true },
  ];

  for (const stage of salesStages) {
    await prisma.pipelineStage.upsert({
      where: {
        pipelineId_position: {
          pipelineId: salesPipeline.id,
          position: stage.position,
        },
      },
      update: { name: stage.name, color: stage.color, slaHours: stage.slaHours },
      create: {
        pipelineId: salesPipeline.id,
        ...stage,
      },
    });
  }

  const supportPipeline = await prisma.pipeline.upsert({
    where: { name: 'Soporte y Cobro de Premios B2C' },
    update: {},
    create: {
      name: 'Soporte y Cobro de Premios B2C',
      category: PipelineCategory.B2C_SUPPORT,
      isActive: true,
    },
  });

  const supportStages = [
    { name: 'Solicitud Recibida', position: 1, color: '#EF4444', slaHours: 1, isWon: false, isLost: false },
    { name: 'Validando en Betf4 / Pago', position: 2, color: '#F59E0B', slaHours: 2, isWon: false, isLost: false },
    { name: 'Resuelto', position: 3, color: '#10B981', slaHours: null, isWon: true, isLost: false },
  ];

  for (const stage of supportStages) {
    await prisma.pipelineStage.upsert({
      where: {
        pipelineId_position: {
          pipelineId: supportPipeline.id,
          position: stage.position,
        },
      },
      update: { name: stage.name, color: stage.color, slaHours: stage.slaHours },
      create: {
        pipelineId: supportPipeline.id,
        ...stage,
      },
    });
  }

  // 5. Crear Super Admin inicial si existen variables de entorno
  const adminEmail = process.env.SEED_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_SUPER_ADMIN_PASSWORD;
  const adminName = process.env.SEED_SUPER_ADMIN_NAME ?? 'Super Administrador';

  if (adminEmail && adminPassword) {
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existing) {
      const passwordHash = await argon2.hash(adminPassword, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4,
      });

      const superAdminRole = await prisma.role.findUniqueOrThrow({
        where: { code: 'SUPER_ADMIN' },
      });

      await prisma.user.create({
        data: {
          email: adminEmail,
          fullName: adminName,
          passwordHash,
          isActive: true,
          roles: {
            create: { roleId: superAdminRole.id },
          },
        },
      });
      console.log(`Usuario SUPER_ADMIN inicial creado (${adminEmail}). Activa MFA al iniciar sesión.`);
    }
  } else {
    console.log('SEED_SUPER_ADMIN_EMAIL / SEED_SUPER_ADMIN_PASSWORD no definidos; omitiendo creación de admin.');
  }

  console.log('Seed completado exitosamente.');
}

main()
  .catch((err) => {
    console.error('Error ejecutando seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
