import 'reflect-metadata';

import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module.js';
import { validateEnvironment } from './config/environment.js';

async function bootstrap(): Promise<void> {
  if (existsSync('.env')) {
    loadEnvFile('.env');
  }

  const environment = validateEnvironment(process.env);
  const app = await NestFactory.create(AppModule);

  app.enableShutdownHooks();
  await app.listen(environment.port, environment.host);
}

bootstrap().catch(() => {
  // Environment and connection failures can include credentials; never print raw errors.
  Logger.error(
    'API startup failed. Check environment configuration and service availability.',
    'Bootstrap',
  );
  process.exitCode = 1;
});
