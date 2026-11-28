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
  CreateContactB2CSchema,
  CreateContactNoteSchema,
  UpdateContactB2CSchema,
  type AuthUser,
} from '@crm/contracts';
import { RequirePermission } from '../rbac/rbac.decorators';
import { ContactsService } from './contacts.service';

@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @RequirePermission('contacts:read')
  @Get()
  list(
    @Req() req: FastifyRequest & { user: AuthUser },
    @Query('search') search?: string,
    @Query('tag') tag?: string,
    @Query('limit') limit?: string,
  ) {
    return this.contactsService.list(req.user, {
      search,
      tag,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @RequirePermission('contacts:read')
  @Get(':id')
  getById(@Param('id') id: string, @Req() req: FastifyRequest & { user: AuthUser }) {
    return this.contactsService.getById(id, req.user);
  }

  @RequirePermission('contacts:write')
  @Post()
  create(@Body() rawBody: unknown, @Req() req: FastifyRequest & { user: AuthUser }) {
    const parsed = CreateContactB2CSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.contactsService.create(parsed.data, req.user);
  }

  @RequirePermission('contacts:write')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = UpdateContactB2CSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.contactsService.update(id, parsed.data, req.user);
  }

  @RequirePermission('contacts:write')
  @Post(':id/notes')
  addNote(
    @Param('id') id: string,
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest & { user: AuthUser },
  ) {
    const parsed = CreateContactNoteSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.contactsService.addNote(id, parsed.data, req.user);
  }

  @RequirePermission('contacts:write')
  @Post(':id/tags')
  addTag(@Param('id') id: string, @Body() body: { name?: string }) {
    return this.contactsService.addTag(id, body?.name ?? '');
  }
}
