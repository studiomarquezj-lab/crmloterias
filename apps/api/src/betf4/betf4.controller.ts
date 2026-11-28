import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  Betf4ManualActionSchema,
  CreateLotteryTicketSchema,
  UpdateTicketStatusSchema,
  type AuthUser,
} from '@crm/contracts';
import { RequirePermission } from '../rbac/rbac.decorators';
import { Betf4Service } from './betf4.service';

@Controller('betf4')
export class Betf4Controller {
  constructor(private readonly betf4Service: Betf4Service) {}

  @RequirePermission('betf4:read_player')
  @Get('contacts/:contactId')
  getPlayerContext(
    @Param('contactId') contactId: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.betf4Service.getPlayerContext(contactId, refresh === 'true');
  }

  @RequirePermission('betf4:log_manual_action')
  @Post('contacts/:contactId/link')
  linkPlayer(
    @Param('contactId') contactId: string,
    @Body() body: { betf4PlayerId?: string },
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    if (!body?.betf4PlayerId || body.betf4PlayerId.trim().length < 2) {
      throw new BadRequestException('betf4PlayerId es obligatorio');
    }
    return this.betf4Service.linkPlayerId(contactId, body.betf4PlayerId, req.user);
  }

  @RequirePermission('betf4:log_manual_action')
  @Post('manual-actions')
  logManualAction(
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = Betf4ManualActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.betf4Service.logManualAction(parsed.data, req.user);
  }

  @RequirePermission('betf4:log_manual_action')
  @Post('tickets')
  issueTicket(
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = CreateLotteryTicketSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.betf4Service.issueLotteryTicket(parsed.data, req.user);
  }

  @RequirePermission('betf4:log_manual_action')
  @Patch('tickets/:id/status')
  updateTicketStatus(
    @Param('id') id: string,
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = UpdateTicketStatusSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.betf4Service.updateTicketStatus(id, parsed.data, req.user);
  }

  @RequirePermission('betf4:read_player')
  @Get('payments')
  listPayments(@Query('status') status?: string) {
    return this.betf4Service.listPaymentReports(status);
  }

  @RequirePermission('betf4:log_manual_action')
  @Patch('payments/:id/review')
  reviewPayment(
    @Param('id') id: string,
    @Body() body: { decision?: 'APROBADO' | 'RECHAZADO'; reason?: string },
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    if (body?.decision !== 'APROBADO' && body?.decision !== 'RECHAZADO') {
      throw new BadRequestException('decision debe ser APROBADO o RECHAZADO');
    }
    return this.betf4Service.reviewPaymentReport(id, body.decision, body.reason, req.user);
  }
}
