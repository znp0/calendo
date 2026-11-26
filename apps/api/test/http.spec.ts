import 'reflect-metadata';

import type { Server } from 'node:http';

import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { ConflictException, Controller, Get, Post, Body } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { IsString } from 'class-validator';
import request from 'supertest';

import { configureApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import {
  environmentConfig,
  validateEnvironment,
} from '../src/config/environment.js';
import { Public } from '../src/modules/auth/auth.decorators.js';
import { CsrfGuard } from '../src/modules/auth/csrf.guard.js';
import { PrismaService } from '../src/modules/prisma/prisma.service.js';
import { createTestApp } from './support/test-app.js';
import { testSessionSecret } from './support/test-session.js';

const testDatabaseUrl = 'postgresql://test:test@localhost/calendo_test';

class TestBodyDto {
  @IsString()
  title!: string;
}

// Test-only routes exercise the global pipeline without adding diagnostic writes to the API.
@Public()
@Controller('test-errors')
class TestErrorsController {
  @Get('unexpected')
  unexpected(): never {
    throw new Error('private-database-credentials');
  }

  @Get('conflict')
  conflict(): never {
    throw new ConflictException('The room is already booked.');
  }

  @Post()
  body(@Body() value: TestBodyDto): TestBodyDto {
    return value;
  }
}

describe('HTTP foundation', () => {
  let app: NestExpressApplication;
  let server: Server;
  const queryRaw = jest.fn<() => Promise<unknown>>();

  beforeAll(async () => {
    const environment = validateEnvironment({
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      SESSION_SECRET: testSessionSecret,
    });
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestErrorsController],
    })
      .overrideProvider(environmentConfig.KEY)
      .useValue(environment)
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: queryRaw })
      .overrideProvider(CsrfGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('serves health with UTC timestamps, security headers, and a request ID', async () => {
    const response = await request(server).get('/api/v1/health').expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'calendo-api',
    });
    expect(response.body.timestamp).toMatch(/Z$/);
    expect(response.body).not.toHaveProperty('uptimeSeconds');
    expect(response.headers['x-request-id']).toMatch(/^[\da-f-]{36}$/);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('accepts valid query values and preserves safe correlation IDs', async () => {
    const response = await request(server)
      .get('/api/v1/health?details=true')
      .set('X-Request-Id', 'test-request-42')
      .expect(200);

    expect(response.body.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(response.headers['x-request-id']).toBe('test-request-42');
  });

  it('returns a sanitized readiness error when the database is unavailable', async () => {
    queryRaw.mockRejectedValueOnce(new Error('private-database-credentials'));

    const response = await request(server)
      .get('/api/v1/health/ready')
      .expect(503);

    expect(response.body).toEqual({
      code: 'SERVICE_UNAVAILABLE',
      message: 'The service could not complete the request.',
      requestId: response.headers['x-request-id'],
    });
    await request(server).get('/api/v1/health').expect(200);
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it.each([
    '/api/v1/health?details=invalid',
    '/api/v1/health?unknown=true',
    '/api/v1/health?details=true&details=false',
  ])('rejects invalid query %s with field errors', async (path) => {
    const response = await request(server).get(path).expect(400);

    expect(response.body).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      fieldErrors: expect.any(Object),
      requestId: response.headers['x-request-id'],
    });
  });

  it('replaces unsafe correlation IDs', async () => {
    const response = await request(server)
      .get('/api/v1/health')
      .set('X-Request-Id', '<unsafe>')
      .expect(200);

    expect(response.headers['x-request-id']).toMatch(/^[\da-f-]{36}$/);
  });

  it('rejects invalid bodies and unknown properties without exposing the submitted value', async () => {
    const response = await request(server)
      .post('/api/v1/test-errors')
      .send({ title: 42, password: 'do-not-echo' })
      .expect(400);

    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(response.body.fieldErrors).toHaveProperty('title');
    expect(response.body.fieldErrors).toHaveProperty('password');
    expect(JSON.stringify(response.body)).not.toContain('do-not-echo');
    await request(server)
      .post('/api/v1/test-errors')
      .send({ title: 'Phòng họp Nguyễn Huệ' })
      .expect(201, { title: 'Phòng họp Nguyễn Huệ' });
  });

  it('normalizes malformed JSON, missing resources, and conflicts', async () => {
    const malformed = await request(server)
      .post('/api/v1/test-errors')
      .set('Content-Type', 'application/json')
      .send('private-malformed-value')
      .expect(400);
    const missing = await request(server)
      .get('/api/v1/does-not-exist')
      .expect(404);
    const conflict = await request(server)
      .get('/api/v1/test-errors/conflict')
      .expect(409);

    expect(malformed.body.code).toBe('BAD_REQUEST');
    expect(JSON.stringify(malformed.body)).not.toContain(
      'private-malformed-value',
    );
    expect(malformed.body.requestId).toBe(malformed.headers['x-request-id']);
    expect(missing.body.code).toBe('NOT_FOUND');
    expect(conflict.body).toMatchObject({
      code: 'CONFLICT',
      message: 'The room is already booked.',
    });
  });

  it('reports oversized JSON as a client error', async () => {
    const response = await request(server)
      .post('/api/v1/test-errors')
      .send({ title: 'x'.repeat(110_000) })
      .expect(413);

    expect(response.body).toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      requestId: response.headers['x-request-id'],
    });
  });

  it('hides unexpected internal errors', async () => {
    const response = await request(server)
      .get('/api/v1/test-errors/unexpected')
      .expect(500);

    expect(response.body).toMatchObject({
      code: 'INTERNAL_ERROR',
      message: 'The service could not complete the request.',
    });
    expect(JSON.stringify(response.body)).not.toContain(
      'private-database-credentials',
    );
  });

  it('serves Swagger and documents the health query, validation errors, and security schemes', async () => {
    await request(server)
      .get('/api/docs/')
      .expect(200)
      .expect('Content-Type', /html/);
    const response = await request(server).get('/api/openapi.json').expect(200);

    expect(response.body.paths['/api/v1/health'].get.responses).toHaveProperty(
      '400',
    );
    expect(
      response.body.paths['/api/v1/health/ready'].get.responses,
    ).toHaveProperty('503');
    expect(
      response.body.components.schemas.ApiErrorDto.properties,
    ).toHaveProperty('fieldErrors');
    expect(response.body.components.securitySchemes).toHaveProperty('session');
    expect(response.body.components.securitySchemes).toHaveProperty('csrf');
    expect(response.body.paths['/api/v1/auth/login'].post.security).toEqual([
      { session: [], csrf: [] },
    ]);
    expect(
      response.body.paths['/api/v1/auth/password'].patch.responses,
    ).toHaveProperty('204');
  });
});

describe('production defaults', () => {
  it('does not expose documentation unless explicitly enabled', async () => {
    const app = await createTestApp({
      NODE_ENV: 'production',
      DATABASE_URL: testDatabaseUrl,
      SESSION_SECRET: testSessionSecret,
    });

    try {
      await app.init();
      await request(app.getHttpServer()).get('/api/docs/').expect(404);
      await request(app.getHttpServer()).get('/api/openapi.json').expect(404);
      await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    } finally {
      await app.close();
    }
  });
});
