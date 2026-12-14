
import { Router } from 'express';

import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireFamily } from '../middlewares/family.middleware.js';

import {
  createBabyController,
  getBabiesController,
  getBabyByIdController,
  updateBabyController,
  archiveBabyController,
} from '../controllers/baby.controller.js';

export const babyRouter = Router();

// All baby routes require authentication and active family membership.
babyRouter.use(requireAuth, requireFamily);

// Create a baby profile.
babyRouter.post('/', createBabyController);

// Get all babies in the authenticated user's family.
babyRouter.get('/', getBabiesController);

// Get a single baby profile.
babyRouter.get('/:babyId', getBabyByIdController);

// Update a baby profile.
babyRouter.patch('/:babyId', updateBabyController);

// Archive a baby profile.
babyRouter.delete('/:babyId', archiveBabyController);
