import { Injectable } from '@nestjs/common';
import { prisma, type Prisma } from '@crm/database';

export interface AuditLogInput {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  beforeJson?: Prisma.InputJsonValue;
  afterJson?: Prisma.InputJsonValue;
  betf4RequestId?: string | null;
}

@Injectable()
export class AuditService {
  async record(input: AuditLogInput): Promise<void> {
    await prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        actorRole: input.actorRole ?? null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        beforeJson: input.beforeJson,
        afterJson: input.afterJson,
        betf4RequestId: input.betf4RequestId ?? null,
      },
    });
  }
}
