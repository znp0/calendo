import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';

import { AppModule } from '@/app.module';
import { configureApp } from '@/app';
import { environmentConfig, validateEnvironment } from '@/config/environment';

export async function createTestApp(
  values: NodeJS.ProcessEnv,
  controllers: Type[] = [],
): Promise<NestExpressApplication> {
  const module = await Test.createTestingModule({
    imports: [AppModule],
    controllers,
  })
    .overrideProvider(environmentConfig.KEY)
    .useValue(validateEnvironment(values))
    .compile();
  const app = module.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureApp(app);
  return app;
}
