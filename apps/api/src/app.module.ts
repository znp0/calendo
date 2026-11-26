import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { environmentConfig } from '@/config/environment';
import { AuthModule } from '@/modules/auth/auth.module';
import { HealthModule } from '@/modules/health/health.module';
import { PrismaModule } from '@/modules/prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [environmentConfig] }),
    PrismaModule,
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}
