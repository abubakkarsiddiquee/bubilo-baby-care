
import { SignJWT, jwtVerify } from 'jose';

import { env } from '../config/env.js';

const accessTokenSecret = new TextEncoder().encode(
  env.JWT_ACCESS_SECRET,
);

export interface AccessTokenPayload {
  userId: string;
  email: string;
}

export async function createAccessToken(
  payload: AccessTokenPayload,
): Promise<string> {
  return new SignJWT({
    email: payload.email,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(env.JWT_ACCESS_EXPIRES_IN)
    .setIssuer('bubilo-api')
    .setAudience('bubilo-mobile')
    .sign(accessTokenSecret);
}

export async function verifyAccessToken(
  token: string,
): Promise<AccessTokenPayload> {
  const { payload } = await jwtVerify(
    token,
    accessTokenSecret,
    {
      issuer: 'bubilo-api',
      audience: 'bubilo-mobile',
      algorithms: ['HS256'],
    },
  );

  if (
    typeof payload.sub !== 'string' ||
    typeof payload.email !== 'string'
  ) {
    throw new Error('INVALID_ACCESS_TOKEN');
  }

  return {
    userId: payload.sub,
    email: payload.email,
  };
}
