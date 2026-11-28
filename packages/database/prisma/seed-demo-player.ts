import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { computeBlindIndexHmac, encryptAes256Gcm } from '@crm/security';

const prisma = new PrismaClient();

async function main() {
  const masterKey = process.env.APP_ENCRYPTION_MASTER_KEY!;
  const hashSecret = process.env.PII_HASH_SECRET!;
  const admin = await prisma.user.findFirstOrThrow();

  const fullDoc = 'V-18456789';
  const contact = await prisma.contact.upsert({
    where: { phoneE164: '+584129998877' },
    update: {
      fullName: 'Carlos Demo',
      email: 'jugador.demo@loterias.local',
      idDocType: 'V',
      idDocNumberEnc: JSON.stringify(encryptAes256Gcm(fullDoc, masterKey)),
      idDocHash: computeBlindIndexHmac(fullDoc, hashSecret),
      betf4PlayerId: 'B4-DEMO-001',
    },
    create: {
      contactType: 'PLAYER_B2C',
      fullName: 'Carlos Demo',
      phoneE164: '+584129998877',
      email: 'jugador.demo@loterias.local',
      idDocType: 'V',
      idDocNumberEnc: JSON.stringify(encryptAes256Gcm(fullDoc, masterKey)),
      idDocHash: computeBlindIndexHmac(fullDoc, hashSecret),
      betf4PlayerId: 'B4-DEMO-001',
      sourceChannel: 'WEB',
    },
  });

  // 1. Auth verificado (jugador.demo@loterias.local / Demo1234!)
  const authDef = await prisma.customFieldDefinition.upsert({
    where: { key: 'player_auth_v1' },
    update: {},
    create: {
      entityType: 'CONTACT',
      key: 'player_auth_v1',
      label: 'Autenticación de Jugador',
      fieldType: 'JSON',
    },
  });

  const passwordHash = await argon2.hash('Demo1234!', { type: argon2.argon2id });
  await prisma.customFieldValue.upsert({
    where: { contactId_fieldId: { contactId: contact.id, fieldId: authDef.id } },
    update: { valueJson: { passwordHash, verified: true, otpCodeHash: null, otpExpiresAt: null } },
    create: {
      contactId: contact.id,
      fieldId: authDef.id,
      valueJson: { passwordHash, verified: true, otpCodeHash: null, otpExpiresAt: null },
    },
  });

  // 2. Métodos de pago demo (VES Pago Móvil + USD Zelle)
  const payDef = await prisma.customFieldDefinition.upsert({
    where: { key: 'player_payment_methods_v1' },
    update: {},
    create: {
      entityType: 'CONTACT',
      key: 'player_payment_methods_v1',
      label: 'Métodos de Pago del Jugador',
      fieldType: 'JSON',
    },
  });

  await prisma.customFieldValue.upsert({
    where: { contactId_fieldId: { contactId: contact.id, fieldId: payDef.id } },
    update: {},
    create: {
      contactId: contact.id,
      fieldId: payDef.id,
      valueJson: [
        {
          id: 'pm_demo_ves',
          currency: 'VES',
          method: 'PAGO_MOVIL',
          holderName: 'Carlos Demo',
          bankOrProvider: 'Banesco',
          accountOrPhone: '0412-9998877',
          holderDocId: 'V-18456789',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'pm_demo_usd',
          currency: 'USD',
          method: 'ZELLE',
          holderName: 'Carlos Demo',
          bankOrProvider: 'Chase / Zelle',
          accountOrPhone: 'carlos.demo@zelle.com',
          createdAt: new Date().toISOString(),
        },
      ],
    },
  });

  // 3. Tickets demo (1 SOLICITUD, 1 PAGADO, 1 COBRADO) si no existen
  const existingTickets = await prisma.betf4ManualAction.count({ where: { contactId: contact.id } });
  if (existingTickets === 0) {
    await prisma.betf4ManualAction.createMany({
      data: [
        {
          contactId: contact.id,
          actionType: 'RECHARGE_CONFIRMED',
          amount: 250,
          currency: 'VES',
          referenceCode: 'TK-DEMO-SOL1',
          performedByUserId: admin.id,
          notes: JSON.stringify({
            ticketCode: 'TK-DEMO-SOL1',
            lotteryName: 'Triple Pirámide de Oro',
            playMode: 'Triple (×600)',
            drawTime: '01:00 PM',
            numbers: '452 Triple A · 809 Terminal',
            currency: 'VES',
            paymentMethod: 'PAGO_MOVIL',
            paymentReference: '482910',
            playerName: 'Carlos Demo',
            status: 'SOLICITUD',
          }),
        },
        {
          contactId: contact.id,
          actionType: 'RECHARGE_CONFIRMED',
          amount: 5,
          currency: 'USD',
          referenceCode: 'TK-DEMO-PAG1',
          performedByUserId: admin.id,
          notes: JSON.stringify({
            ticketCode: 'TK-DEMO-PAG1',
            lotteryName: 'Zoológico Activo',
            playMode: 'Animalito Directo (×60)',
            drawTime: '11:00 AM',
            numbers: '66 Jaguar · 63 Comodín',
            currency: 'USD',
            paymentMethod: 'ZELLE',
            paymentReference: 'ZLL-99321',
            playerName: 'Carlos Demo',
            status: 'PAGADO',
          }),
        },
        {
          contactId: contact.id,
          actionType: 'PRIZE_PAYOUT_CONFIRMED',
          amount: 1500,
          currency: 'VES',
          referenceCode: 'TK-DEMO-COB1',
          performedByUserId: admin.id,
          notes: JSON.stringify({
            ticketCode: 'TK-DEMO-COB1',
            lotteryName: 'Triple Pirámide de Oro',
            playMode: 'Zodiacal (×6.000)',
            drawTime: '07:00 PM',
            numbers: '719 Leo',
            currency: 'VES',
            paymentMethod: 'PAGO_MOVIL',
            paymentReference: 'PREMIO-7712',
            playerName: 'Carlos Demo',
            status: 'COBRADO',
          }),
        },
      ],
    });
  }

  // 4. Conversación + oportunidad en Pipeline B2C
  let conv = await prisma.conversation.findFirst({ where: { contactId: contact.id, channel: 'WEB' } });
  if (!conv) {
    conv = await prisma.conversation.create({
      data: {
        chatwootConversationId: BigInt(-9990001),
        chatwootInboxId: 0,
        channel: 'WEB',
        contactId: contact.id,
        status: 'OPEN',
        lastMessageAt: new Date(),
        lastMessagePreview: 'Hola! Quiero jugar 452 en Triple Pirámide de Oro',
      },
    });
    await prisma.message.create({
      data: {
        conversationId: conv.id,
        direction: 'INBOUND',
        senderType: 'CONTACT',
        content: 'Hola! Quiero jugar 452 en Triple Pirámide de Oro, ya envié el Pago Móvil.',
        deliveryStatus: 'DELIVERED',
      },
    });
  }

  const salesPipe = await prisma.pipeline.findFirst({
    where: { category: 'B2C_SALES' },
    include: { stages: { orderBy: { position: 'asc' } } },
  });
  if (salesPipe && salesPipe.stages[2]) {
    const hasOpp = await prisma.opportunity.findFirst({
      where: { contactId: contact.id, pipelineId: salesPipe.id },
    });
    if (!hasOpp) {
      await prisma.opportunity.create({
        data: {
          pipelineId: salesPipe.id,
          stageId: salesPipe.stages[2].id,
          contactId: contact.id,
          title: 'Jugador · Carlos Demo',
          estimatedValue: 250,
          currency: 'VES',
        },
      });
    }
  }

  console.log('Usuario Demo verificado listo: jugador.demo@loterias.local / Demo1234! (+584129998877)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
