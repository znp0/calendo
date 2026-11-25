import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module.js';
import { configureApp } from './app.js';
import { environmentConfig } from './config/environment.js';
import type { Environment } from './config/environment.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    abortOnError: false,
  });
  configureApp(app);

  const { port, host } = app.get<Environment>(environmentConfig.KEY);
  await app.listen(port, host);
}

bootstrap().catch(() => {
  // Environment and connection failures can include credentials; never print raw errors.
  Logger.error(
    'API startup failed. Check environment configuration and service availability.',
    'Bootstrap',
  );
  process.exitCode = 1;
});
