import { Inject, Injectable } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { environmentConfig } from '../../config/environment.js';
import type { Environment } from '../../config/environment.js';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(@Inject(environmentConfig.KEY) { databaseUrl }: Environment) {
    const url = new URL(databaseUrl);
    const schema = url.searchParams.get('schema') ?? undefined;
    const options = url.searchParams.get('options') ?? '';

    // The Prisma adapter interprets PostgreSQL timestamptz output as UTC.
    url.searchParams.set('options', `${options} -c TimeZone=UTC`.trimStart());

    const adapter = new PrismaPg(
      { connectionString: url.toString(), connectionTimeoutMillis: 2000 },
      { schema },
    );

    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
