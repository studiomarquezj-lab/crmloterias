import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { authenticator } from 'otplib';
import { prisma } from '@crm/database';
import type { AccessScope, AuthUser, LoginRequest, PermissionCode, RoleCode } from '@crm/contracts';
import {
  decryptAes256Gcm,
  encryptAes256Gcm,
  resolveHighestScope,
  type EncryptedPayload,
} from '@crm/security';
import { AuditService } from '../audit/audit.service';
import { getApiEnv } from '../common/env';

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export interface AuthTokenResult {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
  ) {}

  private async buildAuthUser(userId: string): Promise<AuthUser> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Cuenta inactiva o inexistente');
    }

    const roleCodes: RoleCode[] = [];
    const scopes: AccessScope[] = [];
    const permissionSet = new Set<PermissionCode>();

    for (const ur of user.roles) {
      roleCodes.push(ur.role.code as RoleCode);
      scopes.push(ur.role.defaultScope as AccessScope);
      for (const rp of ur.role.permissions) {
        permissionSet.add(rp.permission.code as PermissionCode);
      }
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: roleCodes,
      permissions: Array.from(permissionSet),
      scope: resolveHighestScope(scopes),
      mfaEnabled: user.mfaEnabled,
    };
  }

  private async issueTokens(
    authUser: AuthUser,
    meta: { ipAddress?: string; userAgent?: string },
    existingFamilyId?: string,
  ): Promise<AuthTokenResult> {
    const env = getApiEnv();
    const accessToken = await this.jwtService.signAsync(
      {
        sub: authUser.id,
        email: authUser.email,
        fullName: authUser.fullName,
        roles: authUser.roles,
        permissions: authUser.permissions,
        scope: authUser.scope,
        mfaEnabled: authUser.mfaEnabled,
      },
      {
        secret: env.JWT_ACCESS_SECRET,
        expiresIn: env.JWT_ACCESS_TTL,
        audience: 'crm-agent',
      },
    );

    const refreshToken = randomBytes(48).toString('base64url');
    const tokenFamilyId = existingFamilyId ?? randomUUID();
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await prisma.refreshSession.create({
      data: {
        userId: authUser.id,
        tokenFamilyId,
        tokenHash: sha256Hex(refreshToken),
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
        expiresAt,
      },
    });

    return { accessToken, refreshToken, user: authUser };
  }

  async login(
    input: LoginRequest,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthTokenResult> {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const validPassword = await argon2.verify(user.passwordHash, input.password);
    if (!validPassword) {
      await this.auditService.record({
        actorUserId: user.id,
        action: 'auth:login_failed',
        resourceType: 'user',
        resourceId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (user.mfaEnabled) {
      if (!input.mfaCode) {
        throw new ForbiddenException('MFA_REQUIRED');
      }
      if (!user.mfaSecretEnc) {
        throw new UnauthorizedException('Configuración MFA corrupta');
      }
      const env = getApiEnv();
      const payload = JSON.parse(user.mfaSecretEnc) as EncryptedPayload;
      const secret = decryptAes256Gcm(payload, env.APP_ENCRYPTION_MASTER_KEY);
      const isValidTotp = authenticator.verify({ token: input.mfaCode, secret });
      if (!isValidTotp) {
        throw new UnauthorizedException('Código MFA inválido');
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const authUser = await this.buildAuthUser(user.id);
    const result = await this.issueTokens(authUser, meta);

    await this.auditService.record({
      actorUserId: authUser.id,
      actorRole: authUser.roles[0] ?? null,
      action: 'auth:login_success',
      resourceType: 'user',
      resourceId: authUser.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return result;
  }

  async rotateRefreshToken(
    rawRefreshToken: string,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthTokenResult> {
    const hash = sha256Hex(rawRefreshToken);
    const session = await prisma.refreshSession.findUnique({ where: { tokenHash: hash } });

    if (!session) {
      throw new UnauthorizedException('Sesión de actualización inválida');
    }

    // Detección de reutilización de Refresh Token (posible robo): revocar toda la familia
    if (session.revokedAt) {
      await prisma.refreshSession.updateMany({
        where: { tokenFamilyId: session.tokenFamilyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.auditService.record({
        actorUserId: session.userId,
        action: 'auth:refresh_token_reuse_detected',
        resourceType: 'refresh_session',
        resourceId: session.tokenFamilyId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Sesión comprometida; inicia sesión nuevamente');
    }

    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('Sesión expirada');
    }

    await prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const authUser = await this.buildAuthUser(session.userId);
    return this.issueTokens(authUser, meta, session.tokenFamilyId);
  }

  async logout(rawRefreshToken: string | undefined, actorUserId?: string): Promise<void> {
    if (rawRefreshToken) {
      const hash = sha256Hex(rawRefreshToken);
      await prisma.refreshSession.updateMany({
        where: { tokenHash: hash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    if (actorUserId) {
      await this.auditService.record({
        actorUserId,
        action: 'auth:logout',
        resourceType: 'user',
        resourceId: actorUserId,
      });
    }
  }

  async setupMfa(userId: string): Promise<{ otpauthUrl: string }> {
    const env = getApiEnv();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = authenticator.generateSecret();
    const encrypted = encryptAes256Gcm(secret, env.APP_ENCRYPTION_MASTER_KEY);

    await prisma.user.update({
      where: { id: userId },
      data: { mfaSecretEnc: JSON.stringify(encrypted), mfaEnabled: false },
    });

    const otpauthUrl = authenticator.keyuri(user.email, env.MFA_ISSUER, secret);
    return { otpauthUrl };
  }

  async enableMfa(userId: string, code: string): Promise<{ enabled: boolean }> {
    const env = getApiEnv();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.mfaSecretEnc) {
      throw new BadRequestException('Primero debes inicializar el MFA');
    }
    const payload = JSON.parse(user.mfaSecretEnc) as EncryptedPayload;
    const secret = decryptAes256Gcm(payload, env.APP_ENCRYPTION_MASTER_KEY);
    const valid = authenticator.verify({ token: code, secret });
    if (!valid) {
      throw new BadRequestException('Código MFA inválido');
    }

    await prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: true },
    });

    await this.auditService.record({
      actorUserId: userId,
      action: 'auth:mfa_enabled',
      resourceType: 'user',
      resourceId: userId,
    });

    return { enabled: true };
  }
}
