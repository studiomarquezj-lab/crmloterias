import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  CreateOpportunitySchema,
  MoveOpportunityStageSchema,
  UpdateOpportunitySchema,
  type AuthUser,
} from '@crm/contracts';
import { RequirePermission } from '../rbac/rbac.decorators';
import { PipelinesService } from './pipelines.service';

@Controller('pipelines')
export class PipelinesController {
  constructor(private readonly pipelinesService: PipelinesService) {}

  @RequirePermission('pipelines:b2c_manage')
  @Get()
  list() {
    return this.pipelinesService.listB2CPipelines();
  }

  @RequirePermission('pipelines:b2c_manage')
  @Get(':id/board')
  getBoard(@Param('id') id: string, @Req() req: FastifyRequest & { user: AuthUser }) {
    return this.pipelinesService.getBoard(id, req.user);
  }

  @RequirePermission('pipelines:b2c_manage')
  @Post('opportunities')
  createOpportunity(@Body() rawBody: unknown, @Req() req: FastifyRequest & { user: AuthUser }) {
    const parsed = CreateOpportunitySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.pipelinesService.createOpportunity(parsed.data, req.user);
  }

  @RequirePermission('pipelines:b2c_manage')
  @Patch('opportunities/:id/move')
  moveStage(
    @Param('id') id: string,
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = MoveOpportunityStageSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.pipelinesService.moveStage(id, parsed.data, req.user);
  }

  @RequirePermission('pipelines:b2c_manage')
  @Patch('opportunities/:id')
  updateOpportunity(@Param('id') id: string, @Body() rawBody: unknown) {
    const parsed = UpdateOpportunitySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.pipelinesService.updateOpportunity(id, parsed.data);
  }
}
