
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';

import { env } from '../config/env.js';
import { UserModel } from '../models/user.model.js';
import { revokeAllSessionsForUser } from './session.service.js';
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from './email.service.js';

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const RESEND_INTERVAL_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 12;

// Used to keep unknown-email login timing similar to wrong-password login.
const DUMMY_PASSWORD_HASH_PROMISE = bcrypt.hash(
  'bubilo-invalid-dummy-password',
  BCRYPT_ROUNDS,
);

function hashOtp(otp: string): string {
  return createHash('sha256')
    .update(`${env.JWT_ACCESS_SECRET}:${otp}`)
    .digest('hex');
}

function verifyOtp(otp: string, storedHash: string): boolean {
  const suppliedHash = Buffer.from(hashOtp(otp), 'hex');
  const expectedHash = Buffer.from(storedHash, 'hex');

  return (
    suppliedHash.length === expectedHash.length &&
    timingSafeEqual(suppliedHash, expectedHash)
  );
}

function generateOtp(): string {
  return randomInt(100000, 1000000).toString();
}

function validatePassword(password: string): void {
  if (
    typeof password !== 'string' ||
    Buffer.byteLength(password, 'utf8') < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new Error('INVALID_PASSWORD');
  }
}

function checkResendCooldown(lastSentAt?: Date | null): void {
  if (
    lastSentAt &&
    Date.now() - lastSentAt.getTime() < RESEND_INTERVAL_MS
  ) {
    throw new Error('OTP_RESEND_TOO_SOON');
  }
}

export async function authenticateWithGoogle(idToken: string) {
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: [
      env.GOOGLE_CLIENT_ID,
      env.GOOGLE_ANDROID_CLIENT_ID,
      env.GOOGLE_IOS_CLIENT_ID,
    ],
  });

  const payload = ticket.getPayload();

  if (
    !payload?.sub ||
    !payload.email ||
    payload.email_verified !== true
  ) {
    throw new Error('INVALID_GOOGLE_ACCOUNT');
  }

  const email = payload.email.toLowerCase().trim();

  const existingGoogleUser = await UserModel.findOne({
    googleSub: payload.sub,
  }).exec();

  if (existingGoogleUser) {
    if (payload.name) {
      existingGoogleUser.name = payload.name;
    }

    if (payload.picture) {
      existingGoogleUser.picture = payload.picture;
    }

    await existingGoogleUser.save();
    return existingGoogleUser;
  }

  const existingEmailUser = await UserModel.findOne({
    email,
  }).exec();

  if (existingEmailUser) {
    if (
      existingEmailUser.googleSub &&
      existingEmailUser.googleSub !== payload.sub
    ) {
      throw new Error('GOOGLE_ACCOUNT_ALREADY_LINKED');
    }

    const updates: {
      googleSub: string;
      picture?: string;
      emailVerifiedAt?: Date;
    } = {
      googleSub: payload.sub,
    };

    if (payload.picture) {
      updates.picture = payload.picture;
    }

    if (!existingEmailUser.emailVerifiedAt) {
      updates.emailVerifiedAt = new Date();
    }

    try {
      const linkedUser = await UserModel.findOneAndUpdate(
        {
          _id: existingEmailUser._id,
          $or: [
            { googleSub: { $exists: false } },
            { googleSub: null },
            { googleSub: payload.sub },
          ],
        },
        {
          $set: updates,
        },
        {
          new: true,
          runValidators: true,
        },
      ).exec();

      if (linkedUser) {
        return linkedUser;
      }

      const alreadyLinkedUser = await UserModel.findOne({
        googleSub: payload.sub,
      }).exec();

      if (alreadyLinkedUser) {
        return alreadyLinkedUser;
      }

      throw new Error('GOOGLE_ACCOUNT_ALREADY_LINKED');
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new Error('GOOGLE_ACCOUNT_ALREADY_LINKED');
      }

      throw error;
    }
  }

  try {
    return await UserModel.create({
      googleSub: payload.sub,
      email,
      name: payload.name || email,
      ...(payload.picture ? { picture: payload.picture } : {}),
      emailVerifiedAt: new Date(),
    });
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 11000
    ) {
      throw new Error('GOOGLE_ACCOUNT_ALREADY_LINKED');
    }

    throw error;
  }
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string,
) {
  validatePassword(password);

  const normalizedEmail = email.toLowerCase().trim();
  const normalizedName = name.trim();

  if (!normalizedName || normalizedName.length > 100) {
    throw new Error('INVALID_NAME');
  }

  const existingUser = await UserModel.findOne({
    email: normalizedEmail,
  }).exec();

  if (existingUser) {
    throw new Error('EMAIL_ALREADY_REGISTERED');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const otp = generateOtp();

  const user = await UserModel.create({
    email: normalizedEmail,
    name: normalizedName,
    passwordHash,
    emailVerificationOtpHash: hashOtp(otp),
    emailVerificationOtpExpiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
    emailVerificationAttempts: 0,
    emailVerificationLastSentAt: new Date(),
  });

  try {
    await sendVerificationEmail(user.email, user.name, otp);
  } catch {
    await UserModel.deleteOne({
      _id: user._id,
      emailVerifiedAt: { $exists: false },
    }).exec();

    throw new Error('EMAIL_DELIVERY_FAILED');
  }

  return { email: user.email };
}

// Atomically reserve OTP attempts and consume a valid OTP once.
export async function verifyEmailOtp(email: string, otp: string) {
  const normalizedEmail = email.toLowerCase().trim();
  const now = new Date();

  const user = await UserModel.findOneAndUpdate(
    {
      email: normalizedEmail,
      emailVerifiedAt: { $exists: false },
      emailVerificationOtpHash: { $exists: true },
      emailVerificationOtpExpiresAt: { $gt: now },
      emailVerificationAttempts: { $lt: MAX_OTP_ATTEMPTS },
    },
    {
      $inc: {
        emailVerificationAttempts: 1,
      },
    },
    {
      new: true,
    },
  )
    .select('+emailVerificationOtpHash +emailVerificationOtpExpiresAt')
    .exec();

  if (!user) {
    const existingUser = await UserModel.findOne({
      email: normalizedEmail,
    })
      .select('emailVerifiedAt emailVerificationAttempts')
      .exec();

    if (existingUser?.emailVerifiedAt) {
      throw new Error('EMAIL_ALREADY_VERIFIED');
    }

    if (
      existingUser &&
      (existingUser.emailVerificationAttempts ?? 0) >= MAX_OTP_ATTEMPTS
    ) {
      throw new Error('OTP_ATTEMPTS_EXCEEDED');
    }

    throw new Error('INVALID_OR_EXPIRED_OTP');
  }

  if (
    !user.emailVerificationOtpHash ||
    !verifyOtp(otp, user.emailVerificationOtpHash)
  ) {
    throw new Error('INVALID_OR_EXPIRED_OTP');
  }

  const verifiedAt = new Date();

  const result = await UserModel.updateOne(
    {
      _id: user._id,
      emailVerifiedAt: { $exists: false },
      emailVerificationOtpHash: user.emailVerificationOtpHash,
      emailVerificationOtpExpiresAt: { $gt: verifiedAt },
    },
    {
      $set: {
        emailVerifiedAt: verifiedAt,
        emailVerificationAttempts: 0,
      },
      $unset: {
        emailVerificationOtpHash: 1,
        emailVerificationOtpExpiresAt: 1,
      },
    },
  ).exec();

  if (result.modifiedCount !== 1) {
    throw new Error('INVALID_OR_EXPIRED_OTP');
  }

  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    picture: user.picture,
    createdAt: user.createdAt,
  };
}

export async function resendVerificationOtp(email: string) {
  const user = await UserModel.findOne({
    email: email.toLowerCase().trim(),
  })
    .select('+emailVerificationOtpHash')
    .exec();

  if (!user || user.emailVerifiedAt) {
    throw new Error('VERIFICATION_NOT_AVAILABLE');
  }

  checkResendCooldown(user.emailVerificationLastSentAt);

  const otp = generateOtp();

  // Send first so a delivery failure does not overwrite the previous OTP.
  try {
    await sendVerificationEmail(user.email, user.name, otp);
  } catch {
    throw new Error('EMAIL_DELIVERY_FAILED');
  }

  user.emailVerificationOtpHash = hashOtp(otp);
  user.emailVerificationOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  user.emailVerificationAttempts = 0;
  user.emailVerificationLastSentAt = new Date();

  await user.save();

  return { email: user.email };
}

export async function authenticateWithEmail(
  email: string,
  password: string,
) {
  const user = await UserModel.findOne({
    email: email.toLowerCase().trim(),
  })
    .select('+passwordHash')
    .exec();

  const hashToCompare =
    user?.passwordHash ?? (await DUMMY_PASSWORD_HASH_PROMISE);

  const passwordMatches = await bcrypt.compare(
    password,
    hashToCompare,
  );

  if (!user?.passwordHash || !passwordMatches) {
    throw new Error('INVALID_CREDENTIALS');
  }

  if (!user.emailVerifiedAt) {
    throw new Error('EMAIL_NOT_VERIFIED');
  }

  return user;
}

export async function requestPasswordReset(email: string) {
  const user = await UserModel.findOne({
    email: email.toLowerCase().trim(),
  })
    .select('+passwordResetTokenHash')
    .exec();

  if (!user || !user.passwordHash || !user.emailVerifiedAt) {
    return { accepted: true };
  }

  checkResendCooldown(user.passwordResetLastSentAt);

  const otp = generateOtp();

  // Send first so a delivery failure does not overwrite the previous OTP.
  try {
    await sendPasswordResetEmail(user.email, user.name, otp);
  } catch {
    throw new Error('EMAIL_DELIVERY_FAILED');
  }

  user.passwordResetTokenHash = hashOtp(otp);
  user.passwordResetExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  user.passwordResetAttempts = 0;
  user.passwordResetLastSentAt = new Date();

  await user.save();

  return { accepted: true };
}

// Atomically reserve reset attempts and consume a valid reset token once.
export async function resetPassword(
  email: string,
  otp: string,
  newPassword: string,
) {
  validatePassword(newPassword);

  const normalizedEmail = email.toLowerCase().trim();
  const now = new Date();

  const user = await UserModel.findOneAndUpdate(
    {
      email: normalizedEmail,
      passwordHash: { $exists: true },
      passwordResetTokenHash: { $exists: true },
      passwordResetExpiresAt: { $gt: now },
      passwordResetAttempts: { $lt: MAX_OTP_ATTEMPTS },
    },
    {
      $inc: {
        passwordResetAttempts: 1,
      },
    },
    {
      new: true,
    },
  )
    .select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt')
    .exec();

  if (!user) {
    const existingUser = await UserModel.findOne({
      email: normalizedEmail,
    })
      .select('passwordResetAttempts')
      .exec();

    if (
      existingUser &&
      (existingUser.passwordResetAttempts ?? 0) >= MAX_OTP_ATTEMPTS
    ) {
      throw new Error('RESET_ATTEMPTS_EXCEEDED');
    }

    throw new Error('INVALID_OR_EXPIRED_RESET_CODE');
  }

  if (
    !user.passwordHash ||
    !user.passwordResetTokenHash ||
    !verifyOtp(otp, user.passwordResetTokenHash)
  ) {
    throw new Error('INVALID_OR_EXPIRED_RESET_CODE');
  }

  const newPasswordHash = await bcrypt.hash(
    newPassword,
    BCRYPT_ROUNDS,
  );

  const result = await UserModel.updateOne(
    {
      _id: user._id,
      passwordResetTokenHash: user.passwordResetTokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    },
    {
      $set: {
        passwordHash: newPasswordHash,
        passwordResetAttempts: 0,
      },
      $unset: {
        passwordResetTokenHash: 1,
        passwordResetExpiresAt: 1,
      },
    },
  ).exec();

  if (result.modifiedCount !== 1) {
    throw new Error('INVALID_OR_EXPIRED_RESET_CODE');
  }

  await revokeAllSessionsForUser(user.id);

  return { email: user.email };
}
