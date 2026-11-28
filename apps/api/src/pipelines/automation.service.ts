import { Injectable } from '@nestjs/common';
import { prisma } from '@crm/database';

/**
 * Motor de Automatizaciones Nativas B2C (sin trabajo manual):
 * - Nuevo jugador / primer mensaje -> crea tarjeta en "Lead Nuevo"
 * - Respuesta de agente -> mueve a "En Conversación"
 * - Solicitud o primer pago confirmado -> mueve a "Primera Recarga / Jugada"
 * - 2+ tickets pagados -> mueve a "Jugador Recurrente"
 */
@Injectable()
export class AutomationService {
  private async getSalesPipeline() {
    return prisma.pipeline.findFirst({
      where: { category: 'B2C_SALES', isActive: true },
      include: { stages: { orderBy: { position: 'asc' } } },
    });
  }

  async ensureContactInSalesPipeline(
    contactId: string,
    contactName: string,
    targetStagePosition = 1,
    addAmountVes = 0,
    reason?: string,
  ): Promise<void> {
    const pipeline = await this.getSalesPipeline();
    if (!pipeline || pipeline.stages.length === 0) return;

    const desiredStage =
      pipeline.stages.find((s) => s.position === targetStagePosition) ?? pipeline.stages[0]!;

    const existing = await prisma.opportunity.findFirst({
      where: {
        pipelineId: pipeline.id,
        contactId,
        deletedAt: null,
      },
      include: { stage: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!existing) {
      const opp = await prisma.opportunity.create({
        data: {
          pipelineId: pipeline.id,
          stageId: desiredStage.id,
          contactId,
          title: `Jugador · ${contactName}`,
          estimatedValue: addAmountVes,
          currency: 'VES',
          status: desiredStage.isWon ? 'WON' : 'OPEN',
        },
      });

      await prisma.activity.create({
        data: {
          contactId,
          opportunityId: opp.id,
          type: 'WORKFLOW',
          body: `⚡ Automatización: tarjeta creada en "${desiredStage.name}"${reason ? ` (${reason})` : ''}`,
        },
      });
      return;
    }

    // Solo avanza hacia adelante en el embudo (nunca retrocede automáticamente a un VIP/Recurrente)
    const shouldAdvance = desiredStage.position > existing.stage.position;
    const nextValue = Number(existing.estimatedValue) + addAmountVes;

    if (!shouldAdvance && addAmountVes <= 0) return;

    const nextStage = shouldAdvance ? desiredStage : existing.stage;
    const nextStatus = nextStage.isWon ? 'WON' : nextStage.isLost ? 'LOST' : 'OPEN';

    await prisma.opportunity.update({
      where: { id: existing.id },
      data: {
        stageId: nextStage.id,
        estimatedValue: nextValue,
        status: nextStatus,
        ...(shouldAdvance ? { stageEnteredAt: new Date() } : {}),
      },
    });

    if (shouldAdvance) {
      await prisma.activity.create({
        data: {
          contactId,
          opportunityId: existing.id,
          type: 'WORKFLOW',
          body: `⚡ Automatización: movido de "${existing.stage.name}" → "${nextStage.name}"${reason ? ` (${reason})` : ''}`,
        },
      });
    }
  }
}
