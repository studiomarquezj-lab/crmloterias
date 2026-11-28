import { BadRequestException, Body, Controller, Get, Header, Post, Put, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { RequirePermission } from '../rbac/rbac.decorators';
import { ReportsService } from './reports.service';

interface AuthedReq extends FastifyRequest {
  user?: { id: string };
}

const RecipientsConfigSchema = z.object({
  scheduleTimeCaracas: z.string().regex(/^\d{2}:\d{2}$/, 'Formato HH:MM'),
  telegramBotToken: z.string().trim().max(200).optional(),
  webhookUrl: z.string().trim().max(500).optional(),
  recipients: z
    .array(
      z.object({
        role: z.enum(['OWNER', 'ADMIN', 'ACCOUNTANT']),
        label: z.string().trim().min(2).max(80),
        name: z.string().trim().max(80),
        email: z.string().trim().max(120),
        telegramChatId: z.string().trim().max(60),
        whatsappPhone: z.string().trim().max(30),
        enabled: z.boolean(),
      }),
    )
    .min(1)
    .max(10),
});

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('daily-summary')
  @RequirePermission('inbox:view_own')
  getDailySummary(@Query('date') date?: string) {
    return this.reportsService.getDailySummary(date);
  }

  @Get('daily-csv')
  @RequirePermission('inbox:view_own')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="cierre-contable-loterias.csv"')
  getDailyCsv(@Query('date') date?: string) {
    return this.reportsService.getDailyCsv(date);
  }

  @Get('recipients')
  @RequirePermission('inbox:view_own')
  getRecipients() {
    return this.reportsService.getRecipientsConfig();
  }

  @Put('recipients')
  @RequirePermission('workflows:manage')
  saveRecipients(@Req() req: AuthedReq, @Body() rawBody: unknown) {
    const parsed = RecipientsConfigSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.reportsService.saveRecipientsConfig(req.user?.id ?? 'system', parsed.data);
  }

  @Post('dispatch-daily')
  @RequirePermission('inbox:view_own')
  dispatchDaily(@Req() req: AuthedReq, @Query('date') date?: string) {
    return this.reportsService.dispatchDailyReports(req.user?.id ?? 'system', date);
  }

  @Post('check-winners')
  @RequirePermission('inbox:view_own')
  checkWinners(@Req() req: AuthedReq) {
    return this.reportsService.checkWinnersToday(req.user?.id ?? 'system');
  }
}
