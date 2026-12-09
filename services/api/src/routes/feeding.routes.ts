
import { Router } from 'express';
import { createFeedingSchema } from '@bubilo/shared';
import {
  createFeedingController,
  getFeedingByIdController,
  getFeedingsController,
  updateFeedingController,
  deleteFeedingController,
} from '../controllers/feeding.controller.js';

export const feedingRouter = Router();

// Create a feeding record.
feedingRouter.post('/', createFeedingController);

// Validate without saving.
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
    message: 'Feeding record validation successful.',
    data: result.data,
  });
});

// Update a feeding record.
feedingRouter.patch(
  '/:babyId/:feedingId',
  updateFeedingController,
);

// Delete a feeding record.
feedingRouter.delete(
  '/:babyId/:feedingId',
  deleteFeedingController,
);

// Get one feeding record.
feedingRouter.get(
  '/:babyId/:feedingId',
  getFeedingByIdController,
);

// Get all feeding records for a baby.
feedingRouter.get('/:babyId', getFeedingsController);
