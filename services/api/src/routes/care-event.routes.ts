
import { Router } from 'express';
import { createCareEventSchema } from '@bubilo/shared';

import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireFamily } from '../middlewares/family.middleware.js';

import {
  createCareEventController,
  getCareEventByIdController,
  getCareEventsController,
  updateCareEventController,
  deleteCareEventController,
} from '../controllers/care-event.controller.js';

export const careEventRouter = Router();

// All care-event endpoints require authentication and
// an active family membership.
careEventRouter.use(requireAuth, requireFamily);

// Create a care event.
careEventRouter.post('/', createCareEventController);

// Validate without saving.
careEventRouter.post('/validate', (req, res) => {
  const result = createCareEventSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid care event.',
        details: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Care event validation successful.',
    data: result.data,
  });
});

// Update a care event.
careEventRouter.patch(
  '/:babyId/:eventId',
  updateCareEventController,
);

// Delete a care event.
careEventRouter.delete(
  '/:babyId/:eventId',
  deleteCareEventController,
);

// Get one care event.
careEventRouter.get(
  '/:babyId/:eventId',
  getCareEventByIdController,
);

// Get all care events for a baby.
careEventRouter.get('/:babyId', getCareEventsController);
