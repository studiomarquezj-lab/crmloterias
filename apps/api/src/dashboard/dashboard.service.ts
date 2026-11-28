import { Injectable } from '@nestjs/common';
import { prisma } from '@crm/database';

@Injectable()
export class DashboardService {
  async getSummary() {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalContacts,
      linkedBetf4Contacts,
      openConversations,
      resolvedConversations,
      openOpportunities,
      wonOpportunities,
      recentBetf4Actions,
      recentActivities,
      salesPipeline,
    ] = await Promise.all([
      prisma.contact.count({ where: { deletedAt: null } }),
      prisma.contact.count({ where: { deletedAt: null, betf4PlayerId: { not: null } } }),
      prisma.conversation.count({ where: { status: { in: ['OPEN', 'PENDING'] } } }),
      prisma.conversation.count({ where: { status: 'RESOLVED' } }),
      prisma.opportunity.aggregate({
        where: { deletedAt: null, status: 'OPEN' },
        _count: { id: true },
        _sum: { estimatedValue: true },
      }),
      prisma.opportunity.aggregate({
        where: { deletedAt: null, status: 'WON' },
        _count: { id: true },
        _sum: { estimatedValue: true },
      }),
      prisma.betf4ManualAction.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.activity.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          contact: { select: { id: true, fullName: true } },
          author: { select: { id: true, fullName: true } },
        },
      }),
      prisma.pipeline.findFirst({
        where: { category: 'B2C_SALES', isActive: true },
        include: {
          stages: {
            orderBy: { position: 'asc' },
            include: {
              opportunities: {
                where: { deletedAt: null },
                select: { estimatedValue: true },
              },
            },
          },
        },
      }),
    ]);

    // Serie diaria últimos 7 días (Recargas vs Premios en VES)
    const dailyMap = new Map<string, { day: string; recargasVes: number; premiosVes: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('es-VE', { weekday: 'short', day: '2-digit' });
      dailyMap.set(key, { day: label, recargasVes: 0, premiosVes: 0 });
    }

    let totalRecharges7dVes = 0;
    let totalPrizes7dVes = 0;

    for (const act of recentBetf4Actions) {
      const key = act.createdAt.toISOString().slice(0, 10);
      const entry = dailyMap.get(key);
      const amount = act.amount ? Number(act.amount) : 0;
      if (act.actionType === 'RECHARGE_CONFIRMED') {
        totalRecharges7dVes += amount;
        if (entry) entry.recargasVes += amount;
      } else if (act.actionType === 'PRIZE_PAYOUT_CONFIRMED') {
        totalPrizes7dVes += amount;
        if (entry) entry.premiosVes += amount;
      }
    }

    const funnel =
      salesPipeline?.stages.map((s) => ({
        stage: s.name,
        color: s.color,
        count: s.opportunities.length,
        valueVes: s.opportunities.reduce((acc, o) => acc + Number(o.estimatedValue), 0),
      })) ?? [];

    return {
      kpis: {
        totalContacts,
        linkedBetf4Contacts,
        openConversations,
        resolvedConversations,
        openOpportunitiesCount: openOpportunities._count.id,
        openPipelineValueVes: Number(openOpportunities._sum.estimatedValue ?? 0),
        wonOpportunitiesCount: wonOpportunities._count.id,
        wonValueVes: Number(wonOpportunities._sum.estimatedValue ?? 0),
        totalRecharges7dVes,
        totalPrizes7dVes,
      },
      dailySeries: Array.from(dailyMap.values()),
      funnel,
      recentActivities: recentActivities.map((a) => ({
        id: a.id,
        type: a.type,
        body: a.body,
        contactName: a.contact.fullName,
        authorName: a.author?.fullName ?? 'Sistema',
        createdAt: a.createdAt.toISOString(),
      })),
    };
  }
}
