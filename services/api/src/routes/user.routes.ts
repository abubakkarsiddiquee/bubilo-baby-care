
import { Router } from 'express';

import { getCurrentUserController } from '../controllers/user.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

export const userRouter = Router();

userRouter.get('/me', requireAuth, getCurrentUserController);
