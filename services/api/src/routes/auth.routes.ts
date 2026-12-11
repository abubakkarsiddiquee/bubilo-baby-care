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

export const authRouter = Router();

authRouter.post('/google', googleLoginController);

authRouter.post('/register', registerController);
authRouter.post('/verify-email', verifyEmailController);
authRouter.post('/resend-verification', resendVerificationController);
authRouter.post('/login', emailLoginController);

authRouter.post('/forgot-password', forgotPasswordController);
authRouter.post('/reset-password', resetPasswordController);

authRouter.post('/refresh', refreshTokenController);
authRouter.post('/logout', logoutController);