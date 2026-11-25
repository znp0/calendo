import { randomBytes } from 'node:crypto';
import { promisify } from 'node:util';

import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import connectPgSimple from 'connect-pg-simple';
import session from 'express-session';
import type { Request } from 'express';

import { environmentConfig } from '../../config/environment.js';
import type { Environment } from '../../config/environment.js';

declare module 'express-session' {
  interface SessionData {
    csrfToken?: string;
    userId?: string;
  }
}

const PgSession = connectPgSimple(session);
const sessionLifetimeMs = 8 * 60 * 60 * 1000;

export const sessionCookieName = 'calendo.sid';

@Injectable()
export class SessionService implements OnApplicationShutdown {
  private readonly logger = new Logger(SessionService.name);
  private readonly store: InstanceType<typeof PgSession>;
  readonly middleware: ReturnType<typeof session>;

  constructor(@Inject(environmentConfig.KEY) environment: Environment) {
    const schemaName =
      new URL(environment.databaseUrl).searchParams.get('schema') ?? 'public';

    this.store = new PgSession({
      conObject: {
        connectionString: environment.databaseUrl,
        connectionTimeoutMillis: 2000,
      },
      schemaName,
      createTableIfMissing: false,
      disableTouch: true,
      errorLog: () => this.logger.error('PostgreSQL session store error.'),
    });

    this.middleware = session({
      store: this.store,
      name: sessionCookieName,
      secret: environment.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: environment.nodeEnv === 'production' ? true : 'auto',
        maxAge: sessionLifetimeMs,
      },
    });
  }

  onApplicationShutdown(): Promise<void> {
    return Promise.resolve(this.store.close());
  }

  async getCsrfToken(currentSession: Request['session']): Promise<string> {
    if (currentSession.csrfToken) {
      return currentSession.csrfToken;
    }

    const token = randomBytes(32).toString('hex');
    currentSession.csrfToken = token;

    try {
      await promisify(currentSession.save.bind(currentSession))();
    } catch {
      // Remove the failed session from the request before sending the error response.
      currentSession.destroy(() => {});
      throw new ServiceUnavailableException();
    }

    return token;
  }
}
