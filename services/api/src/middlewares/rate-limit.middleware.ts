
import { rateLimit } from 'express-rate-limit';

const createAuthLimiter = (limit: number, windowMs: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,

    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many requests. Please try again later.',
        },
      });
    },
  });

// Login: maximum 10 requests per 15 minutes per IP.
export const loginLimiter = createAuthLimiter(10, 15 * 60 * 1000);

// Google login: maximum 20 requests per 15 minutes per IP.
export const googleLoginLimiter = createAuthLimiter(
  20,
  15 * 60 * 1000,
);

// Registration: maximum 5 requests per hour per IP.
export const registerLimiter = createAuthLimiter(
  5,
  60 * 60 * 1000,
);

// OTP verification: maximum 10 requests per 15 minutes per IP.
export const verifyEmailLimiter = createAuthLimiter(
  10,
  15 * 60 * 1000,
);

// OTP resend: maximum 3 requests per hour per IP.
export const resendVerificationLimiter = createAuthLimiter(
  3,
  60 * 60 * 1000,
);

// Forgot password: maximum 5 requests per hour per IP.
export const forgotPasswordLimiter = createAuthLimiter(
  5,
  60 * 60 * 1000,
);

// Password reset: maximum 5 requests per hour per IP.
export const resetPasswordLimiter = createAuthLimiter(
  5,
  60 * 60 * 1000,
);

// Refresh token: maximum 30 requests per 15 minutes per IP.
export const refreshTokenLimiter = createAuthLimiter(
  30,
  15 * 60 * 1000,
);

// Logout: maximum 30 requests per 15 minutes per IP.
export const logoutLimiter = createAuthLimiter(
  30,
  15 * 60 * 1000,
);
