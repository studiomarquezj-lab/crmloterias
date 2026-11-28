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
  Req,
  Res,
  Sse,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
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
import { getApiEnv } from '../common/env';
import { Public } from '../rbac/rbac.decorators';
import { PlayerChatService } from './player-chat.service';

const PLAYER_COOKIE_NAME = 'crm_player_session';
const PLAYER_COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // 30 días

const ReportPaymentSchema = z.object({
  currency: CurrencyCodeSchema,
  method: PaymentMethodSchema,
  amount: z.coerce.number().positive('Monto inválido'),
  referenceNumber: z.string().trim().min(4, 'Número de referencia obligatorio').max(120),
  senderBankOrName: z.string().trim().min(2, 'Banco o titular obligatorio').max(120),
  screenshotDataUrl: z.string().min(30, 'Captura de pantalla obligatoria').max(5_500_000),
  notes: z.string().trim().max(500).optional(),
});

function setPlayerSessionCookie(reply: FastifyReply, token: string): void {
  const env = getApiEnv();
  reply.setCookie(PLAYER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: PLAYER_COOKIE_MAX_AGE,
  });
}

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
  async verifyOtp(
    @Body() rawBody: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const parsed = PlayerVerifyOtpSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const session = await this.playerChatService.verifyOtp(parsed.data);
    setPlayerSessionCookie(reply, session.playerToken);
    return session;
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() rawBody: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const parsed = PlayerLoginSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const session = await this.playerChatService.login(parsed.data);
    setPlayerSessionCookie(reply, session.playerToken);
    return session;
  }

  @Get('me')
  async getSession(
    @Req() req: FastifyRequest,
    @Headers('authorization') authHeader?: string,
  ) {
    const cookieToken = req.cookies?.[PLAYER_COOKIE_NAME];
    const player = await this.playerChatService.verifyPlayerToken(authHeader, cookieToken);
    const profile = await this.playerChatService.getSessionProfile(player);
    return {
      ...profile,
      playerToken: cookieToken ?? authHeader?.slice(7) ?? '',
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) reply: FastifyReply) {
    reply.clearCookie(PLAYER_COOKIE_NAME, { path: '/' });
    return { ok: true };
  }

  @Get('payment-methods')
  async getPaymentMethods(
    @Req() req: FastifyRequest,
    @Headers('authorization') authHeader?: string,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(
      authHeader,
      req.cookies?.[PLAYER_COOKIE_NAME],
    );
    return this.playerChatService.getPaymentMethods(player);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('payment-methods')
  async savePaymentMethod(
    @Req() req: FastifyRequest,
    @Headers('authorization') authHeader: string | undefined,
    @Body() rawBody: unknown,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(
      authHeader,
      req.cookies?.[PLAYER_COOKIE_NAME],
    );
    const parsed = PlayerPaymentMethodInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.savePaymentMethod(player, parsed.data);
  }

  @Get('messages')
  async getMessages(
    @Req() req: FastifyRequest,
    @Headers('authorization') authHeader?: string,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(
      authHeader,
      req.cookies?.[PLAYER_COOKIE_NAME],
    );
    return this.playerChatService.getMessages(player);
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @Post('messages')
  async sendMessage(
    @Req() req: FastifyRequest,
    @Headers('authorization') authHeader: string | undefined,
    @Body() rawBody: unknown,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(
      authHeader,
      req.cookies?.[PLAYER_COOKIE_NAME],
    );
    const parsed = PlayerSendMessageSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.sendMessage(player, parsed.data);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('report-payment')
  async reportPayment(
    @Req() req: FastifyRequest,
    @Headers('authorization') authHeader: string | undefined,
    @Body() rawBody: unknown,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(
      authHeader,
      req.cookies?.[PLAYER_COOKIE_NAME],
    );
    const parsed = ReportPaymentSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.playerChatService.reportPayment(player, parsed.data);
  }

  @Get('tickets')
  async getMyTickets(
    @Req() req: FastifyRequest,
    @Headers('authorization') authHeader?: string,
    @Query('lottery') lottery?: string,
    @Query('status') status?: string,
  ) {
    const player = await this.playerChatService.verifyPlayerToken(
      authHeader,
      req.cookies?.[PLAYER_COOKIE_NAME],
    );
    return this.playerChatService.getMyTickets(player, lottery, status);
  }

  @Get('results')
  getResults(@Query('lottery') lottery?: string) {
    return this.playerChatService.getLotteryResults(lottery);
  }

  @Sse('stream')
  async streamEvents(@Req() req: FastifyRequest, @Query('token') token?: string) {
    const rawToken = token || req.cookies?.[PLAYER_COOKIE_NAME];
    const player = await this.playerChatService.verifyRawToken(rawToken);
    return this.playerChatService.streamForPlayer(player.conversationId);
  }
}
