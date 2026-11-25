import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module.js';
import { ApiExceptionFilter } from './common/http/api-exception.filter.js';
import { requestContext } from './common/http/request-context.middleware.js';
import { createValidationPipe } from './common/http/validation.js';
import type { Environment } from './config/environment.js';

export async function createApp(
  environment: Environment,
  logger: false | undefined = undefined,
): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(environment),
    { logger },
  );

  configureApp(app, environment);
  return app;
}

export function configureApp(
  app: NestExpressApplication,
  environment: Environment,
): void {
  app.disable('x-powered-by');
  app.use(requestContext);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();

  if (environment.swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('Calendo API')
      .setDescription(
        'Internal meeting room booking API. Health is public. Future protected endpoints use a session cookie and require X-CSRF-Token on state-changing requests.',
      )
      .setVersion('1.0.0')
      .addCookieAuth('calendo.sid', { type: 'apiKey', in: 'cookie' }, 'session')
      .addApiKey({ type: 'apiKey', in: 'header', name: 'X-CSRF-Token' }, 'csrf')
      .build();

    SwaggerModule.setup(
      'api/docs',
      app,
      () => SwaggerModule.createDocument(app, config),
      {
        jsonDocumentUrl: 'api/openapi.json',
        swaggerOptions: { persistAuthorization: false },
      },
    );
  }
}
