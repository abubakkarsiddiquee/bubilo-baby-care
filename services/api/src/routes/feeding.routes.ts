
import { Router } from 'express';
import { createFeedingSchema } from '@bubilo/shared';

import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireFamily } from '../middlewares/family.middleware.js';

import {
  createFeedingController,
  getFeedingByIdController,
  getFeedingsController,
  updateFeedingController,
  deleteFeedingController,
} from '../controllers/feeding.controller.js';

export const feedingRouter = Router();

// All feeding endpoints require authentication and active family membership.
feedingRouter.use(requireAuth, requireFamily);

feedingRouter.post('/', createFeedingController);

feedingRouter.post('/validate', (req, res) => {
  const result = createFeedingSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid feeding record.',
        details: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Feeding validation successful.',
    data: result.data,
  });
});

feedingRouter.patch('/:babyId/:feedingId', updateFeedingController);
feedingRouter.delete('/:babyId/:feedingId', deleteFeedingController);
feedingRouter.get('/:babyId/:feedingId', getFeedingByIdController);
feedingRouter.get('/:babyId', getFeedingsController);
