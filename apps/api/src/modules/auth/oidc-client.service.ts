import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as oidc from 'openid-client';

import { environmentConfig } from '@/config/environment';
import type { Environment } from '@/config/environment';

export class SsoFailure extends Error {
  constructor(
    readonly notice:
      | 'sso-failed'
      | 'sso-expired'
      | 'sso-cancelled'
      | 'sso-unconnected'
      | 'sso-unavailable'
      | 'sso-conflict',
  ) {
    super(notice);
  }
}

@Injectable()
export class OidcClientService {
  private configuration?: Promise<oidc.Configuration>;

  constructor(
    @Inject(environmentConfig.KEY) private readonly environment: Environment,
  ) {}

  get settings(): NonNullable<Environment['sso']> {
    if (!this.environment.sso) {
      throw new ServiceUnavailableException('SSO is not enabled.');
    }
    return this.environment.sso;
  }

  private getConfiguration(): Promise<oidc.Configuration> {
    const { issuer, clientId, clientSecret } = this.settings;
    if (!this.configuration) {
      const execute = [oidc.enableNonRepudiationChecks];
      if (new URL(issuer).protocol === 'http:') {
        execute.push(oidc.allowInsecureRequests);
      }
      this.configuration = oidc
        .discovery(
          new URL(issuer),
          clientId,
          { client_secret: clientSecret },
          oidc.ClientSecretBasic(clientSecret),
          { timeout: 5, execute },
        )
        .catch(() => {
          this.configuration = undefined;
          throw new SsoFailure('sso-unavailable');
        });
    }
    return this.configuration;
  }

  async authorizationRequest(linking: boolean) {
    const configuration = await this.getConfiguration();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const parameters: Record<string, string> = {
      redirect_uri: this.settings.callbackUrl,
      scope: 'openid',
      response_mode: 'query',
      state,
      nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(codeVerifier),
      code_challenge_method: 'S256',
    };
    if (linking) {
      // Account linking should let the user deliberately choose the central identity.
      parameters.prompt = 'login';
      parameters.max_age = '0';
    }
    return {
      state,
      nonce,
      codeVerifier,
      authorizationUrl: oidc.buildAuthorizationUrl(configuration, parameters)
        .href,
    };
  }

  async subject(
    callback: URL,
    transaction: {
      state: string;
      nonce: string;
      codeVerifier: string;
      userId: string | null;
    },
  ): Promise<string> {
    const configuration = await this.getConfiguration();
    try {
      const tokens = await oidc.authorizationCodeGrant(
        configuration,
        callback,
        {
          expectedState: transaction.state,
          expectedNonce: transaction.nonce,
          pkceCodeVerifier: transaction.codeVerifier,
          idTokenExpected: true,
          ...(transaction.userId ? { maxAge: 0 } : {}),
        },
      );
      const subject = tokens.claims()?.sub;
      if (!subject) {
        throw new Error('Missing subject.');
      }
      return subject;
    } catch {
      throw new SsoFailure('sso-failed');
    }
  }
}
