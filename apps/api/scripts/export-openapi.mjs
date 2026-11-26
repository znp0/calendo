import 'reflect-metadata';

import { Test } from '@nestjs/testing';

import { AppModule } from '../dist/app.module.js';
import { configureApp, createOpenApiDocument } from '../dist/app.js';
import {
  environmentConfig,
  validateEnvironment,
} from '../dist/config/environment.js';

const module = await Test.createTestingModule({ imports: [AppModule] })
  .overrideProvider(environmentConfig.KEY)
  .useValue(
    validateEnvironment({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://schema:unused@127.0.0.1/calendo_test',
      SESSION_SECRET: 'disposable-openapi-export-session-secret',
      SWAGGER_ENABLED: 'false',
    }),
  )
  .compile();
const app = module.createNestApplication({ logger: false });

try {
  configureApp(app);
  process.stdout.write(JSON.stringify(createOpenApiDocument(app)));
} finally {
  await app.close();
}
