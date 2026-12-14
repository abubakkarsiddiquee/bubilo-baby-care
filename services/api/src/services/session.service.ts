
import { createHash, randomBytes } from 'node:crypto';

import { env } from '../config/env.js';
import { SessionModel } from '../models/session.model.js';

function hashToken(token: string): string {
  return createHash('sha256')
    .update(token)
    .digest('hex');
}

export async function createSession(userId: string) {
  const refreshToken = randomBytes(48).toString('base64url');

  const tokenHash = hashToken(refreshToken);

  const expiresAt = new Date(
    Date.now() +
      env.REFRESH_TOKEN_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000,
  );

  await SessionModel.create({
    userId,
    tokenHash,
    expiresAt,
  });

  return {
    refreshToken,
    expiresAt,
  };
}

export async function findSessionByRefreshToken(
  refreshToken: string,
) {
  return SessionModel.findOne({
    tokenHash: hashToken(refreshToken),
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).exec();
}

export async function revokeSession(refreshToken: string) {
  return SessionModel.findOneAndUpdate(
    {
      tokenHash: hashToken(refreshToken),
      revokedAt: { $exists: false },
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
    {
      returnDocument: 'after',
    },
  ).exec();
}

export async function revokeAllSessionsForUser(userId: string): Promise<void> {
  await SessionModel.updateMany(
    {
      userId,
      revokedAt: { $exists: false },
    },
    {
      $set: { revokedAt: new Date() },
    },
  ).exec();
}
