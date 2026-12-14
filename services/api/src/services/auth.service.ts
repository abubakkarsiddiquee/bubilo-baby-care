
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { revokeAllSessionsForUser } from './session.service.js';

import { env } from '../config/env.js';
import { UserModel } from '../models/user.model.js';
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from './email.service.js';

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const RESEND_INTERVAL_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 12;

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

function checkResendCooldown(
  lastSentAt?: Date | null,
): void {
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
    const emailOwner = await UserModel.findOne({
      email,
      _id: { $ne: existingGoogleUser._id },
    }).exec();

    if (emailOwner) {
      throw new Error('ACCOUNT_LINK_REQUIRED');
    }

    existingGoogleUser.email = email;
    existingGoogleUser.name = payload.name || existingGoogleUser.name;

    if (payload.picture) {
      existingGoogleUser.picture = payload.picture;
    }

    await existingGoogleUser.save();
    return existingGoogleUser;
  }

  const existingEmailUser = await UserModel.findOne({ email }).exec();

  if (existingEmailUser) {
    throw new Error('ACCOUNT_LINK_REQUIRED');
  }

  return UserModel.create({
    googleSub: payload.sub,
    email,
    name: payload.name || email,
    ...(payload.picture ? { picture: payload.picture } : {}),
    emailVerifiedAt: new Date(),
  });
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

export async function verifyEmailOtp(email: string, otp: string) {
  const user = await UserModel.findOne({
    email: email.toLowerCase().trim(),
  })
    .select('+emailVerificationOtpHash +emailVerificationOtpExpiresAt')
    .exec();

  if (!user) {
    throw new Error('INVALID_OR_EXPIRED_OTP');
  }

  if (user.emailVerifiedAt) {
    throw new Error('EMAIL_ALREADY_VERIFIED');
  }

  if (
    !user.emailVerificationOtpHash ||
    !user.emailVerificationOtpExpiresAt ||
    user.emailVerificationOtpExpiresAt.getTime() <= Date.now()
  ) {
    throw new Error('INVALID_OR_EXPIRED_OTP');
  }

  if ((user.emailVerificationAttempts ?? 0) >= MAX_OTP_ATTEMPTS) {
    throw new Error('OTP_ATTEMPTS_EXCEEDED');
  }

  user.emailVerificationAttempts =
    (user.emailVerificationAttempts ?? 0) + 1;

  if (!verifyOtp(otp, user.emailVerificationOtpHash)) {
    await user.save();
    throw new Error('INVALID_OR_EXPIRED_OTP');
  }

  user.emailVerifiedAt = new Date();
  user.emailVerificationOtpHash = undefined;
  user.emailVerificationOtpExpiresAt = undefined;
  user.emailVerificationAttempts = 0;

  await user.save();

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
  }).select('+emailVerificationOtpHash').exec();

  if (!user || user.emailVerifiedAt) {
    throw new Error('VERIFICATION_NOT_AVAILABLE');
  }

  checkResendCooldown(user.emailVerificationLastSentAt);

  const otp = generateOtp();

  user.emailVerificationOtpHash = hashOtp(otp);
  user.emailVerificationOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  user.emailVerificationAttempts = 0;
  user.emailVerificationLastSentAt = new Date();

  await user.save();
  await sendVerificationEmail(user.email, user.name, otp);

  return { email: user.email };
}

export async function authenticateWithEmail(
  email: string,
  password: string,
) {
  const user = await UserModel.findOne({
    email: email.toLowerCase().trim(),
  }).select('+passwordHash').exec();

  if (!user?.passwordHash) {
    throw new Error('INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user.passwordHash,
  );

  if (!passwordMatches) {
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
  }).select('+passwordResetTokenHash').exec();

  // Do not reveal whether an account exists.
  if (!user || !user.passwordHash || !user.emailVerifiedAt) {
    return { accepted: true };
  }

  checkResendCooldown(user.passwordResetLastSentAt);

  const otp = generateOtp();

  user.passwordResetTokenHash = hashOtp(otp);
  user.passwordResetExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  user.passwordResetAttempts = 0;
  user.passwordResetLastSentAt = new Date();

  await user.save();

  await sendPasswordResetEmail(user.email, user.name, otp);

  return { accepted: true };
}

export async function resetPassword(
  email: string,
  otp: string,
  newPassword: string,
) {
  validatePassword(newPassword);

  const user = await UserModel.findOne({
    email: email.toLowerCase().trim(),
  }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt').exec();

  if (
    !user ||
    !user.passwordHash ||
    !user.passwordResetTokenHash ||
    !user.passwordResetExpiresAt ||
    user.passwordResetExpiresAt.getTime() <= Date.now()
  ) {
    throw new Error('INVALID_OR_EXPIRED_RESET_CODE');
  }

  if ((user.passwordResetAttempts ?? 0) >= MAX_OTP_ATTEMPTS) {
    throw new Error('RESET_ATTEMPTS_EXCEEDED');
  }

  user.passwordResetAttempts =
    (user.passwordResetAttempts ?? 0) + 1;

  if (!verifyOtp(otp, user.passwordResetTokenHash)) {
    await user.save();
    throw new Error('INVALID_OR_EXPIRED_RESET_CODE');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.passwordResetAttempts = 0;

    await user.save();

  await revokeAllSessionsForUser(user.id);

  return { email: user.email };
}
