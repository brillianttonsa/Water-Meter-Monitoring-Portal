import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/db.module';
import { MetersModule } from './meters/meters.module';
import { AlertsModule } from './alerts/alerts.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [DatabaseModule, MetersModule, AlertsModule, HealthModule],
})
export class AppModule {}
