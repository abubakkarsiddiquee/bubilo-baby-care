
import { Router } from 'express';

import {
  googleLoginController,
  registerController,
  verifyEmailController,
  resendVerificationController,
  emailLoginController,
  forgotPasswordController,
  resetPasswordController,
  refreshTokenController,
  logoutController,
} from '../controllers/auth.controller.js';

import {
  googleLoginLimiter,
  registerLimiter,
  verifyEmailLimiter,
  resendVerificationLimiter,
  loginLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  refreshTokenLimiter,
  logoutLimiter,
} from '../middlewares/rate-limit.middleware.js';

export const authRouter = Router();

authRouter.post('/google', googleLoginLimiter, googleLoginController);

authRouter.post('/register', registerLimiter, registerController);

authRouter.post(
  '/verify-email',
  verifyEmailLimiter,
  verifyEmailController,
);

authRouter.post(
  '/resend-verification',
  resendVerificationLimiter,
  resendVerificationController,
);

authRouter.post('/login', loginLimiter, emailLoginController);

authRouter.post(
  '/forgot-password',
  forgotPasswordLimiter,
  forgotPasswordController,
);

authRouter.post(
  '/reset-password',
  resetPasswordLimiter,
  resetPasswordController,
);

authRouter.post(
  '/refresh',
  refreshTokenLimiter,
  refreshTokenController,
);

authRouter.post('/logout', logoutLimiter, logoutController);
