import { BadRequestException, Body, Controller, Get, Post, Put, Query, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { CurrencyCodeSchema } from '@crm/contracts';
import { Public, RequirePermission } from '../rbac/rbac.decorators';
import { SettingsService } from './settings.service';

interface AuthedReq extends FastifyRequest {
  user?: { id: string };
}

const FinanceSettingsSchema = z.object({
  ratesToVes: z.object({
    USD: z.coerce.number().positive(),
    COP: z.coerce.number().positive(),
    BRL: z.coerce.number().positive(),
  }),
  receivingAccounts: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        title: z.string().trim().min(2).max(100),
        currency: CurrencyCodeSchema,
        copyText: z.string().trim().min(4).max(300),
        details: z.string().trim().min(2).max(200),
      }),
    )
    .min(1)
    .max(15),
});

const CreateUserSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(128),
  roleCode: z.string().trim().min(2).max(60),
});

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Public()
  @Get('finance/public')
  getPublicFinance() {
    return this.settingsService.getFinanceSettings();
  }

  @Get('finance')
  @RequirePermission('inbox:view_own')
  getFinance() {
    return this.settingsService.getFinanceSettings();
  }

  @Put('finance')
  @RequirePermission('workflows:manage')
  saveFinance(@Req() req: AuthedReq, @Body() rawBody: unknown) {
    const parsed = FinanceSettingsSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.settingsService.saveFinanceSettings(req.user?.id ?? 'system', parsed.data);
  }

  @Post('finance/sync-bcv')
  @RequirePermission('inbox:view_own')
  syncBcv(@Req() req: AuthedReq) {
    return this.settingsService.syncOfficialBcvRates(req.user?.id ?? 'system');
  }

  @Get('roles')
  @RequirePermission('users:manage')
  listRoles() {
    return this.settingsService.listRoles();
  }

  @Get('users')
  @RequirePermission('users:manage')
  listUsers() {
    return this.settingsService.listUsers();
  }

  @Post('users')
  @RequirePermission('users:manage')
  createUser(@Req() req: AuthedReq, @Body() rawBody: unknown) {
    const parsed = CreateUserSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.settingsService.createUser(req.user?.id ?? 'system', parsed.data);
  }

  @Get('audit')
  @RequirePermission('audit:read')
  listAudit(@Query('limit') limit?: string) {
    return this.settingsService.listAuditLogs(limit ? Number(limit) : 60);
  }
}
