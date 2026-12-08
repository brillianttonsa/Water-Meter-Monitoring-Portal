import { Controller, Get } from '@nestjs/common';
import { AlertsService } from './alerts.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('alerts')
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all leak, offline, and low-balance alerts' })
  list() {
    return this.alerts.list();
  }
}
