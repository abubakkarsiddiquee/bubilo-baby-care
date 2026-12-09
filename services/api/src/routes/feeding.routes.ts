import { Router } from 'express';
import { createFeedingSchema } from '@bubilo/shared';

export const feedingRouter = Router();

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