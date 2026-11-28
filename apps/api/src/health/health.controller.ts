import { Controller, Get } from '@nestjs/common';
import { Public } from '../rbac/rbac.decorators';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'crm-loterias-api',
      stage: 'phase-0-b2c-core',
      currency: 'VES',
      timestamp: new Date().toISOString(),
    };
  }
}
