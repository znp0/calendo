import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { environmentConfig } from '@/config/environment';
import { AuthModule } from '@/modules/auth/auth.module';
import { BookingsModule } from '@/modules/bookings/bookings.module';
import { HealthModule } from '@/modules/health/health.module';
import { PrismaModule } from '@/modules/prisma/prisma.module';
import { RoomsModule } from '@/modules/rooms/rooms.module';
import { UsersModule } from '@/modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [environmentConfig] }),
    PrismaModule,
    AuthModule,
    BookingsModule,
    HealthModule,
    RoomsModule,
    UsersModule,
  ],
})
export class AppModule {}
