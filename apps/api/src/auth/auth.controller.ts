import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { LoginRequestSchema, MfaVerifyRequestSchema, type AuthUser } from '@crm/contracts';
import { Public, RequirePermission } from '../rbac/rbac.decorators';
import { getApiEnv } from '../common/env';
import { AuthService } from './auth.service';

const REFRESH_COOKIE_NAME = 'crm_refresh_token';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const parsed = LoginRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const result = await this.authService.login(parsed.data, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const env = getApiEnv();
    reply.setCookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/api/v1/auth',
      maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60,
    });

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const rawRefreshToken = req.cookies[REFRESH_COOKIE_NAME];
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token ausente');
    }

    const result = await this.authService.rotateRefreshToken(rawRefreshToken, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const env = getApiEnv();
    reply.setCookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/api/v1/auth',
      maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60,
    });

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: FastifyRequest & { user?: AuthUser },
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const rawRefreshToken = req.cookies[REFRESH_COOKIE_NAME];
    await this.authService.logout(rawRefreshToken, req.user?.id);
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  }

  @RequirePermission('inbox:view_own')
  @Get('me')
  me(@Req() req: FastifyRequest & { user: AuthUser }) {
    return { user: req.user };
  }

  @RequirePermission('inbox:view_own')
  @Post('mfa/setup')
  setupMfa(@Req() req: FastifyRequest & { user: AuthUser }) {
    return this.authService.setupMfa(req.user.id);
  }

  @RequirePermission('inbox:view_own')
  @Post('mfa/enable')
  enableMfa(@Req() req: FastifyRequest & { user: AuthUser }, @Body() rawBody: unknown) {
    const parsed = MfaVerifyRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.authService.enableMfa(req.user.id, parsed.data.code);
  }
}
