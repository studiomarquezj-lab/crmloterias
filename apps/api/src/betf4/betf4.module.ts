import { Module } from '@nestjs/common';
import { ChatwootModule } from '../chatwoot/chatwoot.module';
import { Betf4Controller } from './betf4.controller';
import { Betf4Service } from './betf4.service';

@Module({
  imports: [ChatwootModule],
  controllers: [Betf4Controller],
  providers: [Betf4Service],
  exports: [Betf4Service],
})
export class Betf4Module {}
