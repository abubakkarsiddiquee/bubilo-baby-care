
import { Router } from 'express';

import {
  createBabyController,
  getBabiesController,
  getBabyByIdController,
  updateBabyController,
  archiveBabyController,
} from '../controllers/baby.controller.js';

export const babyRouter = Router();

// Create a baby profile.
babyRouter.post('/', createBabyController);

// Get all babies belonging to a family.
babyRouter.get('/family/:familyId', getBabiesController);

// Get a single baby profile.
babyRouter.get('/:familyId/:babyId', getBabyByIdController);

// Update a baby profile.
babyRouter.patch('/:familyId/:babyId', updateBabyController);

// Archive a baby profile.
babyRouter.delete('/:familyId/:babyId', archiveBabyController);
