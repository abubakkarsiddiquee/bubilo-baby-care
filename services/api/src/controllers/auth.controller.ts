
import type { Request, Response, NextFunction } from 'express';
import { ensureFamilyForUser } from '../services/family.service.js';

import {
  authenticateWithGoogle,
  registerWithEmail,
  verifyEmailOtp,
  resendVerificationOtp,
  authenticateWithEmail,
  requestPasswordReset,
  resetPassword,
} from '../services/auth.service.js';

import { createAccessToken } from '../services/token.service.js';
import {
  createSession,
  findSessionByRefreshToken,
  revokeSession,
} from '../services/session.service.js';
import { UserModel } from '../models/user.model.js';

function getString(
  body: unknown,
  key: string,
  trim = true,
): string | undefined {
  if (!body || typeof body !== 'object') return undefined;

  const value = (body as Record<string, unknown>)[key];

  if (typeof value !== 'string') return undefined;

  return trim ? value.trim() : value;
}

function invalidRequest(res: Response, message: string) {
  return res.status(400).json({
    success: false,
    error: { code: 'INVALID_REQUEST', message },
  });
}

function handleAuthError(
  error: unknown,
  res: Response,
  next: NextFunction,
) {
  if (!(error instanceof Error)) {
    next(error);
    return;
  }

  const errors: Record<string, { status: number; message: string }> = {
    INVALID_GOOGLE_ACCOUNT: {
      status: 401,
      message: 'Google account verification failed.',
    },

    ACCOUNT_LINK_REQUIRED: {
      status: 409,
      message: 'An account with this email already exists. Sign in using your existing method.',
    },

    GOOGLE_ACCOUNT_ALREADY_LINKED: {
      status: 409,
      message: 'This Google account is already linked to another account.',
    },

    EMAIL_ALREADY_REGISTERED: {
      status: 409,
      message: 'An account with this email already exists.',
    },

    INVALID_NAME: {
      status: 400,
      message: 'Please provide a valid name.',
    },

    INVALID_PASSWORD: {
      status: 400,
      message: 'Password must be between 8 and 72 bytes.',
    },

    INVALID_CREDENTIALS: {
      status: 401,
      message: 'Email or password is incorrect.',
    },

    EMAIL_NOT_VERIFIED: {
      status: 403,
      message: 'Please verify your email before signing in.',
    },

    EMAIL_ALREADY_VERIFIED: {
      status: 409,
      message: 'This email has already been verified. Please sign in.',
    },

    INVALID_OR_EXPIRED_OTP: {
      status: 400,
      message: 'The verification code is invalid or expired.',
    },

    INVALID_OR_EXPIRED_RESET_CODE: {
      status: 400,
      message: 'The reset code is invalid or expired.',
    },

    OTP_ATTEMPTS_EXCEEDED: {
      status: 429,
      message: 'Too many verification attempts. Request a new code.',
    },

    RESET_ATTEMPTS_EXCEEDED: {
      status: 429,
      message: 'Too many reset attempts. Request a new code.',
    },

    OTP_RESEND_TOO_SOON: {
      status: 429,
      message: 'Please wait before requesting another code.',
    },

    VERIFICATION_NOT_AVAILABLE: {
      status: 400,
      message: 'Email verification is not available for this account.',
    },

    EMAIL_DELIVERY_FAILED: {
      status: 503,
      message: 'Email delivery failed. Please try again later.',
    },

    EMAIL_SERVICE_NOT_CONFIGURED: {
      status: 503,
      message: 'Email service is not configured.',
    },
  };

  const known = errors[error.message];

  if (known) {
    res.status(known.status).json({
      success: false,
      error: {
        code: error.message,
        message: known.message,
      },
    });
    return;
  }

  next(error);
}

function createUserResponse(user: {
  id: string;
  email: string;
  name: string;
  picture?: string | null;
  createdAt?: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    picture: user.picture,
    createdAt: user.createdAt,
  };
}

async function createAuthResponse(
  user: {
    id: string;
    email: string;
    name: string;
    picture?: string | null;
    createdAt?: Date;
  },
  res: Response,
) {
  await ensureFamilyForUser(user.id);

  const accessToken = await createAccessToken({
    userId: user.id,
    email: user.email,
  });

  const session = await createSession(user.id);

  return res.status(200).json({
    success: true,
    data: {
      user: createUserResponse(user),
      accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
    },
  });
}

// Google Sign In
export async function googleLoginController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const idToken = getString(req.body, 'idToken');

    if (!idToken || idToken.length > 10000) {
      invalidRequest(res, 'A valid Google ID token is required.');
      return;
    }

    const user = await authenticateWithGoogle(idToken);

    await createAuthResponse(user, res);
  } catch (error) {
    handleAuthError(error, res, next);
  }
}

// Email Signup
export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const name = getString(req.body, 'name');
    const email = getString(req.body, 'email');
    const password = getString(req.body, 'password', false);

    if (!name || !email || !password || email.length > 254) {
      invalidRequest(res, 'Name, email and password are required.');
      return;
    }

    const result = await registerWithEmail(name, email, password);

    res.status(201).json({
      success: true,
      data: result,
      message: 'Verification code sent to your email.',
    });
  } catch (error) {
    handleAuthError(error, res, next);
  }
}

// Verify Email OTP
export async function verifyEmailController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const email = getString(req.body, 'email');
    const otp = getString(req.body, 'otp');

    if (!email || !otp || !/^\d{6}$/.test(otp)) {
      invalidRequest(
        res,
        'A valid email and 6-digit verification code are required.',
      );
      return;
    }

    const user = await verifyEmailOtp(email, otp);

    await createAuthResponse(user, res);
  } catch (error) {
    handleAuthError(error, res, next);
  }
}

// Resend Verification OTP
export async function resendVerificationController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const email = getString(req.body, 'email');

    if (!email) {
      invalidRequest(res, 'Email is required.');
      return;
    }

    const result = await resendVerificationOtp(email);

    res.status(200).json({
      success: true,
      data: result,
      message: 'A new verification code has been sent.',
    });
  } catch (error) {
    handleAuthError(error, res, next);
  }
}

// Email Login
export async function emailLoginController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const email = getString(req.body, 'email');
    const password = getString(req.body, 'password', false);

    if (!email || !password) {
      invalidRequest(res, 'Email and password are required.');
      return;
    }

    const user = await authenticateWithEmail(email, password);

    await createAuthResponse(user, res);
  } catch (error) {
    handleAuthError(error, res, next);
  }
}

// Forgot Password
export async function forgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const email = getString(req.body, 'email');

    if (!email) {
      invalidRequest(res, 'Email is required.');
      return;
    }

    await requestPasswordReset(email);

    // Always return the same response to avoid account enumeration.
    res.status(200).json({
      success: true,
      data: { accepted: true },
      message: 'If an eligible account exists, a reset code will be sent.',
    });
  } catch (error) {
    handleAuthError(error, res, next);
  }
}

// Reset Password
export async function resetPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const email = getString(req.body, 'email');
    const otp = getString(req.body, 'otp');
    const newPassword = getString(req.body, 'newPassword', false);

    if (
      !email ||
      !otp ||
      !/^\d{6}$/.test(otp) ||
      !newPassword
    ) {
      invalidRequest(
        res,
        'Email, 6-digit reset code and new password are required.',
      );
      return;
    }

    const result = await resetPassword(email, otp, newPassword);

    res.status(200).json({
      success: true,
      data: result,
      message: 'Password reset successfully. Please sign in again.',
    });
  } catch (error) {
    handleAuthError(error, res, next);
  }
}

// Refresh Session
export async function refreshTokenController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const refreshToken = getString(req.body, 'refreshToken');

    if (!refreshToken || refreshToken.length > 500) {
      invalidRequest(res, 'A valid refresh token is required.');
      return;
    }

    const session = await findSessionByRefreshToken(refreshToken);

    if (!session) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token is invalid or expired.',
        },
      });
      return;
    }

    const user = await UserModel.findById(session.userId).exec();

    if (!user) {
      await revokeSession(refreshToken);

      res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User account was not found.',
        },
      });
      return;
    }

    const revokedSession = await revokeSession(refreshToken);

    if (!revokedSession) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token has already been used.',
        },
      });
      return;
    }

    const accessToken = await createAccessToken({
      userId: user.id,
      email: user.email,
    });

    const newSession = await createSession(user.id);

    res.status(200).json({
      success: true,
      data: {
        accessToken,
        refreshToken: newSession.refreshToken,
        expiresAt: newSession.expiresAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Logout
export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const refreshToken = getString(req.body, 'refreshToken');

    if (!refreshToken || refreshToken.length > 500) {
      invalidRequest(res, 'A valid refresh token is required.');
      return;
    }

    await revokeSession(refreshToken);

    res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    next(error);
  }
}
