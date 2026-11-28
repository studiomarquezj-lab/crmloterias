import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma, type Prisma } from '@crm/database';
import type {
  AuthUser,
  CreateContactB2C,
  CreateContactNoteInput,
  UpdateContactB2CInput,
} from '@crm/contracts';
import {
  computeBlindIndexHmac,
  encryptAes256Gcm,
  hasPermission,
  maskPhoneE164,
} from '@crm/security';
import { AuditService } from '../audit/audit.service';
import { getApiEnv } from '../common/env';

@Injectable()
export class ContactsService {
  constructor(private readonly auditService: AuditService) {}

  private sanitizeContact<T extends { phoneE164: string; idDocNumberEnc?: string | null }>(
    contact: T,
    user: AuthUser,
  ) {
    const canRevealPhone = hasPermission(user.permissions, 'contacts:reveal_full_phone');
    const { idDocNumberEnc: _hidden, ...rest } = contact;
    return {
      ...rest,
      phoneE164: canRevealPhone ? contact.phoneE164 : maskPhoneE164(contact.phoneE164),
      phoneMasked: !canRevealPhone,
    };
  }

  async list(user: AuthUser, query: { search?: string; tag?: string; limit?: number }) {
    const take = Math.min(Math.max(query.limit ?? 50, 1), 100);
    const where: Prisma.ContactWhereInput = {
      deletedAt: null,
      contactType: { in: ['PLAYER_B2C', 'BOTH'] },
    };

    if (user.scope === 'OWN') {
      where.OR = [{ ownerUserId: user.id }, { ownerUserId: null }];
    }

    if (query.search && query.search.trim().length > 0) {
      const term = query.search.trim();
      const env = getApiEnv();
      const docHash = computeBlindIndexHmac(term, env.PII_HASH_SECRET);
      where.AND = [
        {
          OR: [
            { fullName: { contains: term, mode: 'insensitive' } },
            { phoneE164: { contains: term } },
            { betf4PlayerId: { contains: term, mode: 'insensitive' } },
            { idDocHash: docHash },
          ],
        },
      ];
    }

    if (query.tag) {
      where.tags = { some: { tag: { name: query.tag } } };
    }

    const items = await prisma.contact.findMany({
      where,
      take,
      orderBy: { updatedAt: 'desc' },
      include: {
        tags: { include: { tag: true } },
        owner: { select: { id: true, fullName: true } },
        betf4Snapshots: { take: 1, orderBy: { syncedAt: 'desc' } },
      },
    });

    return items.map((c) => this.sanitizeContact(c, user));
  }

  async getById(id: string, user: AuthUser) {
    const contact = await prisma.contact.findFirst({
      where: { id, deletedAt: null },
      include: {
        tags: { include: { tag: true } },
        owner: { select: { id: true, fullName: true } },
        opportunities: {
          where: { deletedAt: null },
          include: { pipeline: true, stage: true },
          orderBy: { createdAt: 'desc' },
        },
        activities: {
          take: 30,
          orderBy: { createdAt: 'desc' },
          include: { author: { select: { id: true, fullName: true } } },
        },
        betf4Snapshots: { take: 1, orderBy: { syncedAt: 'desc' } },
        betf4ManualActions: {
          take: 15,
          orderBy: { createdAt: 'desc' },
          include: { performedBy: { select: { id: true, fullName: true } } },
        },
      },
    });

    if (!contact) {
      throw new NotFoundException('Cliente no encontrado');
    }

    return this.sanitizeContact(contact, user);
  }

  async create(input: CreateContactB2C, user: AuthUser) {
    const existing = await prisma.contact.findUnique({ where: { phoneE164: input.phoneE164 } });
    if (existing) {
      throw new ConflictException('Ya existe un cliente registrado con ese teléfono');
    }

    const env = getApiEnv();
    let idDocType: string | null = null;
    let idDocNumberEnc: string | null = null;
    let idDocHash: string | null = null;

    if (input.idDoc) {
      idDocType = input.idDoc.type;
      const fullDoc = `${input.idDoc.type}-${input.idDoc.number}`;
      idDocNumberEnc = JSON.stringify(encryptAes256Gcm(fullDoc, env.APP_ENCRYPTION_MASTER_KEY));
      idDocHash = computeBlindIndexHmac(fullDoc, env.PII_HASH_SECRET);
    }

    const created = await prisma.contact.create({
      data: {
        contactType: 'PLAYER_B2C',
        fullName: input.fullName,
        phoneE164: input.phoneE164,
        email: input.email ?? null,
        idDocType,
        idDocNumberEnc,
        idDocHash,
        betf4PlayerId: input.betf4PlayerId ?? null,
        sourceChannel: input.sourceChannel,
        optInWhatsapp: input.optInWhatsapp,
        ownerUserId: user.id,
      },
    });

    if (input.notes) {
      await prisma.activity.create({
        data: {
          contactId: created.id,
          type: 'NOTE',
          body: input.notes,
          createdBy: user.id,
        },
      });
    }

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: 'contacts:create_b2c',
      resourceType: 'contact',
      resourceId: created.id,
      afterJson: { fullName: created.fullName, betf4PlayerId: created.betf4PlayerId },
    });

    return this.sanitizeContact(created, user);
  }

  async update(id: string, input: UpdateContactB2CInput, user: AuthUser) {
    const existing = await prisma.contact.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      throw new NotFoundException('Cliente no encontrado');
    }

    const updated = await prisma.contact.update({
      where: { id },
      data: {
        fullName: input.fullName,
        email: input.email,
        betf4PlayerId: input.betf4PlayerId,
        optInWhatsapp: input.optInWhatsapp,
        doNotContact: input.doNotContact,
      },
    });

    await this.auditService.record({
      actorUserId: user.id,
      actorRole: user.roles[0] ?? null,
      action: 'contacts:update',
      resourceType: 'contact',
      resourceId: id,
      afterJson: { betf4PlayerId: updated.betf4PlayerId, doNotContact: updated.doNotContact },
    });

    return this.sanitizeContact(updated, user);
  }

  async addNote(contactId: string, input: CreateContactNoteInput, user: AuthUser) {
    const existing = await prisma.contact.findFirst({ where: { id: contactId, deletedAt: null } });
    if (!existing) {
      throw new NotFoundException('Cliente no encontrado');
    }

    return prisma.activity.create({
      data: {
        contactId,
        opportunityId: input.opportunityId ?? null,
        type: 'NOTE',
        body: input.body,
        createdBy: user.id,
      },
      include: { author: { select: { id: true, fullName: true } } },
    });
  }

  async addTag(contactId: string, tagName: string) {
    const cleanName = tagName.trim();
    if (!cleanName || cleanName.length > 60) {
      throw new BadRequestException('Nombre de etiqueta inválido');
    }

    const tag = await prisma.tag.upsert({
      where: { name: cleanName },
      update: {},
      create: { name: cleanName, category: 'B2C' },
    });

    await prisma.contactTag.upsert({
      where: { contactId_tagId: { contactId, tagId: tag.id } },
      update: {},
      create: { contactId, tagId: tag.id },
    });

    return tag;
  }
}
