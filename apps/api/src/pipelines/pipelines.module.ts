import { Global, Module } from '@nestjs/common';
import { AutomationService } from './automation.service';
import { PipelinesController } from './pipelines.controller';
import { PipelinesService } from './pipelines.service';

@Global()
@Module({
  controllers: [PipelinesController],
  providers: [PipelinesService, AutomationService],
  exports: [PipelinesService, AutomationService],
})
export class PipelinesModule {}
