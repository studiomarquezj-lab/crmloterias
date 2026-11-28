import { Controller, Get } from '@nestjs/common';
import { RequirePermission } from '../rbac/rbac.decorators';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @RequirePermission('inbox:view_own')
  @Get('summary')
  getSummary() {
    return this.dashboardService.getSummary();
  }
}
