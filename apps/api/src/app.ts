import 'reflect-metadata';

import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { ApiExceptionFilter } from './common/http/api-exception.filter.js';
import { requestContext } from './common/http/request-context.middleware.js';
import { createValidationPipe } from './common/http/validation.js';
import { environmentConfig } from './config/environment.js';
import type { Environment } from './config/environment.js';
import { csrfHeader } from './modules/auth/csrf.guard.js';
import { sessionCookieName } from './modules/auth/session.service.js';

export function configureApp(app: NestExpressApplication): void {
  const environment = app.get<Environment>(environmentConfig.KEY);

  app.disable('x-powered-by');
  if (environment.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(requestContext);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();

  if (environment.swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('Calendo API')
      .setDescription(
        'Internal meeting room booking API. Protected endpoints use a session cookie. State-changing requests require X-CSRF-Token from GET /api/v1/auth/csrf.',
      )
      .setVersion('1.0.0')
      .addCookieAuth(
        sessionCookieName,
        { type: 'apiKey', in: 'cookie' },
        'session',
      )
      .addApiKey({ type: 'apiKey', in: 'header', name: csrfHeader }, 'csrf')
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
