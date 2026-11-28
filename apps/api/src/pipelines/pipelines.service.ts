import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@crm/database';
import type {
  AuthUser,
  CreateOpportunityInput,
  MoveOpportunityStageInput,
  UpdateOpportunityInput,
} from '@crm/contracts';
import { hasPermission, maskPhoneE164 } from '@crm/security';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class PipelinesService {
  constructor(private readonly auditService: AuditService) {}

  async listB2CPipelines() {
    return prisma.pipeline.findMany({
      where: {
        isActive: true,
        category: { in: ['B2C_SALES', 'B2C_SUPPORT', 'CUSTOM'] },
      },
      include: {
        stages: { orderBy: { position: 'asc' } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getBoard(pipelineId: string, user: AuthUser) {
    const pipeline = await prisma.pipeline.findUnique({
      where: { id: pipelineId },
      include: {
        stages: {
          orderBy: { position: 'asc' },
          include: {
            opportunities: {
              where: {
                deletedAt: null,
                ...(user.scope === 'OWN'
                  ? { OR: [{ ownerUserId: user.id }, { ownerUserId: null }] }
                  : {}),
              },
              orderBy: { stageEnteredAt: 'desc' },
              include: {
                contact: {
                  select: {
                    id: true,
                    fullName: true,
                    phoneE164: true,
                    betf4PlayerId: true,
                    tags: { include: { tag: true } },
                  },
                },
                owner: { select: { id: true, fullName: true } },
              },
            },
          },
        },
      },
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline no encontrado');
    }

    const canRevealPhone = hasPermission(user.permissions, 'contacts:reveal_full_phone');

    return {
      ...pipeline,
      stages: pipeline.stages.map((stage) => ({
        ...stage,
        totalValueVes: stage.opportunities.reduce((acc, o) => acc + Number(o.estimatedValue), 0),
        opportunities: stage.opportunities.map((opp) => ({
          ...opp,
          estimatedValue: Number(opp.estimatedValue),
          referenceUsd: opp.referenceUsd ? Number(opp.referenceUsd) : null,
          contact: {
            ...opp.contact,
            phoneE164: canRevealPhone
              ? opp.contact.phoneE164
              : maskPhoneE164(opp.contact.phoneE164),
          },
        })),
      })),
    };
  }

  async createOpportunity(input: CreateOpportunityInput, user: AuthUser) {
    const pipeline = await prisma.pipeline.findUnique({
      where: { id: input.pipelineId },
      include: { stages: { orderBy: { position: 'asc' } } },
    });
    if (!pipeline || pipeline.stages.length === 0) {
      throw new NotFoundException('Pipeline o etapas no encontradas');
    }

    const targetStageId = input.stageId ?? pipeline.stages[0]!.id;

    const opp = await prisma.opportunity.create({
      data: {
        pipelineId: input.pipelineId,
        stageId: targetStageId,
        contactId: input.contactId,
        title: input.title,
        estimatedValue: input.estimatedValue,
        currency: input.currency,
        referenceUsd: input.referenceUsd ?? null,
        exchangeRateBcv: input.exchangeRateBcv ?? null,
        ownerUserId: user.id,
      },
      include: {
        stage: true,
        contact: { select: { id: true, fullName: true } },
      },
    });

    await prisma.activity.create({
      data: {
        contactId: input.contactId,
        opportunityId: opp.id,
        type: 'STAGE_CHANGE',
        body: `Oportunidad creada en "${pipeline.name}" → etapa "${opp.stage.name}"`,
        createdBy: user.id,
      },
    });

    return {
      ...opp,
      estimatedValue: Number(opp.estimatedValue),
    };
  }

  async moveStage(opportunityId: string, input: MoveOpportunityStageInput, user: AuthUser) {
    const opp = await prisma.opportunity.findFirst({
      where: { id: opportunityId, deletedAt: null },
      include: { stage: true },
    });
    if (!opp) {
      throw new NotFoundException('Oportunidad no encontrada');
    }

    const newStage = await prisma.pipelineStage.findFirst({
      where: { id: input.stageId, pipelineId: opp.pipelineId },
    });
    if (!newStage) {
      throw new NotFoundException('Etapa destino no pertenece a este pipeline');
    }

    const status = newStage.isWon ? 'WON' : newStage.isLost ? 'LOST' : 'OPEN';
    const closedAt = status === 'OPEN' ? null : new Date();

    const updated = await prisma.opportunity.update({
      where: { id: opportunityId },
      data: {
        stageId: newStage.id,
        status,
        closedAt,
        lostReason: status === 'LOST' ? (input.lostReason ?? null) : null,
        stageEnteredAt: new Date(),
      },
      include: { stage: true },
    });

    await prisma.activity.create({
      data: {
        contactId: opp.contactId,
        opportunityId: opp.id,
        type: 'STAGE_CHANGE',
        body: `Movida de "${opp.stage.name}" a "${newStage.name}"`,
        createdBy: user.id,
      },
    });

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: 'pipelines:move_opportunity',
      resourceType: 'opportunity',
      resourceId: opp.id,
      beforeJson: { stage: opp.stage.name },
      afterJson: { stage: newStage.name, status },
    });

    return {
      ...updated,
      estimatedValue: Number(updated.estimatedValue),
    };
  }

  async updateOpportunity(opportunityId: string, input: UpdateOpportunityInput) {
    const existing = await prisma.opportunity.findFirst({
      where: { id: opportunityId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Oportunidad no encontrada');
    }

    const updated = await prisma.opportunity.update({
      where: { id: opportunityId },
      data: {
        title: input.title,
        estimatedValue: input.estimatedValue,
        currency: input.currency,
        referenceUsd: input.referenceUsd,
        exchangeRateBcv: input.exchangeRateBcv,
        ownerUserId: input.ownerUserId,
      },
    });

    return {
      ...updated,
      estimatedValue: Number(updated.estimatedValue),
    };
  }
}
