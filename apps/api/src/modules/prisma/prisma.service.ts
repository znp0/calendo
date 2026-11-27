import { Inject, Injectable } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { environmentConfig } from '@/config/environment';
import type { Environment } from '@/config/environment';
import { Prisma, PrismaClient } from '@/generated/prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly schema: string;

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
    this.schema = schema ?? 'public';
  }

  sqlTable(name: string): Prisma.Sql {
    // Raw queries must qualify table names because the adapter schema only applies to model queries.
    const schema = this.schema.replaceAll('"', '""');
    const table = name.replaceAll('"', '""');
    return Prisma.raw(`"${schema}"."${table}"`);
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
