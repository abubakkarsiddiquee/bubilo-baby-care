
import { OAuth2Client } from 'google-auth-library';

import { env } from '../config/env.js';
import { UserModel } from '../models/user.model.js';

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

export async function authenticateWithGoogle(idToken: string) {
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: env.GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();

  if (
    !payload ||
    !payload.sub ||
    !payload.email ||
    payload.email_verified !== true
  ) {
    throw new Error('INVALID_GOOGLE_ACCOUNT');
  }

  const user = await UserModel.findOneAndUpdate(
    { googleSub: payload.sub },
    {
      $set: {
        email: payload.email.toLowerCase(),
        name: payload.name || payload.email,
        ...(payload.picture ? { picture: payload.picture } : {}),
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  ).exec();

  return user;
}
