import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Sse,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import {
  CurrencyCodeSchema,
  PaymentMethodSchema,
  PlayerLoginSchema,
  PlayerPaymentMethodInputSchema,
  PlayerRegisterSchema,
  PlayerSendMessageSchema,
  PlayerVerifyOtpSchema,
} from '@crm/contracts';
import { Public } from '../rbac/rbac.decorators';
import { PlayerChatService } from './player-chat.service';

const ReportPaymentSchema = z.object({
  currency: CurrencyCodeSchema,
  method: PaymentMethodSchema,
  amount: z.coerce.number().positive('Monto inválido'),
  referenceNumber: z.string().trim().min(4, 'Número de referencia obligatorio').max(120),
  senderBankOrName: z.string().trim().min(2, 'Banco o titular obligatorio').max(120),
  screenshotDataUrl: z.string().min(30, 'Captura de pantalla obligatoria').max(5_500_000),
  notes: z.string().trim().max(500).optional(),
});

@Public()
@Controller('player-chat')
export class PlayerChatController {
  constructor(private readonly playerChatService: PlayerChatService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @HttpCode(HttpStatus.OK)
  register(@Body() rawBody: unknown) {
    const parsed = PlayerRegisterSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.register(parsed.data);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  verifyOtp(@Body() rawBody: unknown) {
    const parsed = PlayerVerifyOtpSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.verifyOtp(parsed.data);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() rawBody: unknown) {
    const parsed = PlayerLoginSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.login(parsed.data);
  }

  @Get('payment-methods')
  async getPaymentMethods(@Headers('authorization') authHeader?: string) {
    const player = await this.playerChatService.verifyPlayerToken(authHeader);
    return this.playerChatService.getPaymentMethods(player);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('payment-methods')
  async savePaymentMethod(
    @Headers('authorization') authHeader: string | undefined,
    @Body() rawBody: unknown,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(authHeader);
    const parsed = PlayerPaymentMethodInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.savePaymentMethod(player, parsed.data);
  }

  @Get('messages')
  async getMessages(@Headers('authorization') authHeader?: string) {
    const player = await this.playerChatService.verifyPlayerToken(authHeader);
    return this.playerChatService.getMessages(player);
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @Post('messages')
  async sendMessage(
    @Headers('authorization') authHeader: string | undefined,
    @Body() rawBody: unknown,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(authHeader);
    const parsed = PlayerSendMessageSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.sendMessage(player, parsed.data);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('report-payment')
  async reportPayment(
    @Headers('authorization') authHeader: string | undefined,
    @Body() rawBody: unknown,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(authHeader);
    const parsed = ReportPaymentSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.reportPayment(player, parsed.data);
  }

  @Get('tickets')
  async getMyTickets(
    @Headers('authorization') authHeader?: string,
    @Query('lottery') lottery?: string,
    @Query('status') status?: string,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(authHeader);
    return this.playerChatService.getMyTickets(player, lottery, status);
  }

  @Get('results')
  getResults(@Query('lottery') lottery?: string) {
    return this.playerChatService.getLotteryResults(lottery);
  }

  @Sse('stream')
  async streamEvents(@Query('token') token?: string) {
    const player = await this.playerChatService.verifyRawToken(token);
    return this.playerChatService.streamForPlayer(player.conversationId);
  }
}
