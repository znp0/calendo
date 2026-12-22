import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import type { JWTPayload } from 'jose';

const clientId = 'calendo-test';
const clientSecret = 'disposable-oidc-client-secret';

export async function createOidcProvider() {
  const keys = await generateKeyPair('RS256');
  const otherKeys = await generateKeyPair('RS256');
  const jwk = {
    ...(await exportJWK(keys.publicKey)),
    kid: 'test-key',
    alg: 'RS256',
    use: 'sig',
  };
  const codes = new Map<
    string,
    {
      nonce: string;
      challenge: string;
      subject: string;
      claims: JWTPayload;
      wrongKey: boolean;
    }
  >();
  let exchanges = 0;

  async function handle(request: IncomingMessage, response: ServerResponse) {
    response.setHeader('Content-Type', 'application/json');
    if (request.url === '/.well-known/openid-configuration') {
      response.end(
        JSON.stringify({
          issuer,
          authorization_endpoint: new URL('authorize', issuer).href,
          token_endpoint: new URL('token', issuer).href,
          jwks_uri: new URL('jwks', issuer).href,
          response_types_supported: ['code'],
          subject_types_supported: ['public'],
          id_token_signing_alg_values_supported: ['RS256'],
          token_endpoint_auth_methods_supported: ['client_secret_basic'],
          code_challenge_methods_supported: ['S256'],
        }),
      );
      return;
    }
    if (request.url === '/jwks') {
      response.end(JSON.stringify({ keys: [jwk] }));
      return;
    }
    if (request.url !== '/token' || request.method !== 'POST') {
      response.writeHead(404).end('{}');
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    const parameters = new URLSearchParams(Buffer.concat(chunks).toString());
    const code = parameters.get('code') ?? '';
    const data = codes.get(code);
    codes.delete(code);
    exchanges++;
    const challenge = createHash('sha256')
      .update(parameters.get('code_verifier') ?? '')
      .digest('base64url');
    const authorization = request.headers.authorization ?? '';
    const [encodedId, encodedSecret] = Buffer.from(
      authorization.slice(6),
      'base64',
    )
      .toString()
      .split(':');
    const credentials = new URLSearchParams(
      `id=${encodedId ?? ''}&secret=${encodedSecret ?? ''}`,
    );
    if (
      !data ||
      challenge !== data.challenge ||
      !authorization.startsWith('Basic ') ||
      credentials.get('id') !== clientId ||
      credentials.get('secret') !== clientSecret
    ) {
      response.writeHead(400).end(JSON.stringify({ error: 'invalid_grant' }));
      return;
    }
    const now = Math.floor(Date.now() / 1000);
    const idToken = await new SignJWT({
      iss: issuer,
      aud: clientId,
      sub: data.subject,
      iat: now,
      exp: now + 300,
      nonce: data.nonce,
      auth_time: now,
      ...data.claims,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .sign(data.wrongKey ? otherKeys.privateKey : keys.privateKey);
    response.end(
      JSON.stringify({
        access_token: 'disposable-access-token',
        token_type: 'Bearer',
        expires_in: 300,
        id_token: idToken,
      }),
    );
  }

  const server = createServer((request, response) => {
    void handle(request, response).catch(() =>
      response.writeHead(500).end('{}'),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Expected an OIDC fixture port.');
  }
  const issuer = `http://127.0.0.1:${address.port}/`;

  return {
    issuer,
    clientId,
    clientSecret,
    get exchanges() {
      return exchanges;
    },
    callback(
      authorizationUrl: string,
      subject = 'central-user',
      claims: JWTPayload = {},
      wrongKey = false,
    ) {
      const authorization = new URL(authorizationUrl);
      const code = randomUUID();
      codes.set(code, {
        subject,
        claims,
        wrongKey,
        nonce: authorization.searchParams.get('nonce')!,
        challenge: authorization.searchParams.get('code_challenge')!,
      });
      const callback = new URL(authorization.searchParams.get('redirect_uri')!);
      callback.searchParams.set(
        'state',
        authorization.searchParams.get('state')!,
      );
      callback.searchParams.set('code', code);
      return callback.pathname + callback.search;
    },
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}
