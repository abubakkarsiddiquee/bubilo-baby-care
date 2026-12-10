
import { Router } from 'express';

import {
  googleLoginController,
  refreshTokenController,
  logoutController,
} from '../controllers/auth.controller.js';

export const authRouter = Router();

authRouter.post('/google', googleLoginController);
authRouter.post('/refresh', refreshTokenController);
authRouter.post('/logout', logoutController);
