import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';

import type { Environment } from './config/environment.js';
import { HealthModule } from './modules/health/health.module.js';
import { PrismaModule } from './modules/prisma/prisma.module.js';

@Module({ imports: [HealthModule] })
export class AppModule {
  static register(environment: Environment): DynamicModule {
    return {
      module: AppModule,
      imports: [PrismaModule.register(environment.databaseUrl)],
    };
  }
}
