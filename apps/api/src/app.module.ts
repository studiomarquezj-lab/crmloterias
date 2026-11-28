import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AiAgentModule } from './ai-agent/ai-agent.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { Betf4Module } from './betf4/betf4.module';
import { ChatwootModule } from './chatwoot/chatwoot.module';
import { CommonModule } from './common/common.module';
import { ContactsModule } from './contacts/contacts.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthController } from './health/health.controller';
import { PipelinesModule } from './pipelines/pipelines.module';
import { PlayerChatModule } from './player-chat/player-chat.module';
import { PermissionsGuard } from './rbac/permissions.guard';
import { ReportsModule } from './reports/reports.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
    AuditModule,
    CommonModule,
    AuthModule,
    ContactsModule,
    PipelinesModule,
    Betf4Module,
    ChatwootModule,
    DashboardModule,
    PlayerChatModule,
    AiAgentModule,
    SettingsModule,
    ReportsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Orden estricto de seguridad global:
    // 1) Rate Limiting  2) Autenticación JWT  3) Autorización RBAC Deny-by-Default
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
