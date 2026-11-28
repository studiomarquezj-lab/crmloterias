import { Module } from '@nestjs/common';
import { ChatwootController } from './chatwoot.controller';
import { ChatwootService } from './chatwoot.service';
import { RealtimeService } from './realtime.service';

@Module({
  controllers: [ChatwootController],
  providers: [ChatwootService, RealtimeService],
  exports: [ChatwootService, RealtimeService],
})
export class ChatwootModule {}
