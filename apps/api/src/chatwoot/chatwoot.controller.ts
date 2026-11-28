import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Sse,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  AssignConversationSchema,
  ChatwootWebhookPayloadSchema,
  ConversationStatusSchema,
  SendMessageSchema,
  UpdateConversationStatusSchema,
  type AuthUser,
} from '@crm/contracts';
import { Public, RequirePermission } from '../rbac/rbac.decorators';
import { ChatwootService } from './chatwoot.service';
import { RealtimeService } from './realtime.service';

@Controller()
export class ChatwootController {
  constructor(
    private readonly chatwootService: ChatwootService,
    private readonly realtimeService: RealtimeService,
  ) {}

  @Public()
  @Post('webhooks/chatwoot')
  @HttpCode(HttpStatus.OK)
  async receiveWebhook(
    @Body() rawBody: unknown,
    @Headers('x-chatwoot-signature') signature?: string,
  ) {
    const parsed = ChatwootWebhookPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const serialized = JSON.stringify(rawBody);
    return this.chatwootService.processWebhook(serialized, signature, parsed.data);
  }

  @RequirePermission('inbox:view_own')
  @Sse('conversations/stream')
  streamEvents() {
    return this.realtimeService.stream();
  }

  @RequirePermission('inbox:view_own')
  @Get('conversations')
  listConversations(
    @Req() req: FastifyRequest & { user: AuthUser },
    @Query('status') status?: string,
    @Query('channel') channel?: string,
    @Query('search') search?: string,
  ) {
    const parsedStatus = status ? ConversationStatusSchema.safeParse(status) : null;
    const validChannel =
      channel === 'WHATSAPP' || channel === 'TELEGRAM' || channel === 'WEB' ? channel : undefined;
    return this.chatwootService.listConversations(req.user, {
      status: parsedStatus?.success ? parsedStatus.data : undefined,
      channel: validChannel,
      search,
    });
  }

  @RequirePermission('inbox:reply')
  @Post('conversations')
  createLocalConversation(
    @Body() body: { contactId?: string; initialMessage?: string },
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    if (!body?.contactId) {
      throw new BadRequestException('contactId es obligatorio');
    }
    return this.chatwootService.createLocalConversation(body.contactId, body.initialMessage, req.user);
  }

  @RequirePermission('inbox:view_own')
  @Get('conversations/:id/messages')
  getMessages(@Param('id') id: string, @Req() req: FastifyRequest & { user: AuthUser }) {
    return this.chatwootService.getMessages(id, req.user);
  }

  @RequirePermission('inbox:reply')
  @Post('conversations/:id/messages')
  sendMessage(
    @Param('id') id: string,
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = SendMessageSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.chatwootService.sendMessage(id, parsed.data, req.user);
  }

  @RequirePermission('inbox:reply')
  @Patch('conversations/:id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = UpdateConversationStatusSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.chatwootService.updateStatus(id, parsed.data.status, req.user);
  }

  @RequirePermission('inbox:reassign')
  @Patch('conversations/:id/assign')
  assign(
    @Param('id') id: string,
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = AssignConversationSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.chatwootService.assign(id, parsed.data.assignedUserId, req.user);
  }
}
