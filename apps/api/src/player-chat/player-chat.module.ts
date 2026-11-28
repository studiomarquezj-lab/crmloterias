import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ChatwootModule } from '../chatwoot/chatwoot.module';
import { PlayerChatController } from './player-chat.controller';
import { PlayerChatService } from './player-chat.service';

@Module({
  imports: [AuthModule, ChatwootModule],
  controllers: [PlayerChatController],
  providers: [PlayerChatService],
})
export class PlayerChatModule {}
