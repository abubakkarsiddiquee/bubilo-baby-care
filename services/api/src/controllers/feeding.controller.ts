
import type { RequestHandler } from 'express';
import { createFeedingSchema } from '@bubilo/shared';
import { createFeeding } from '../services/feeding.service.js';

export const createFeedingController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const result = createFeedingSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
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
    return;
  }

  try {
    const feeding = await createFeeding(result.data);

    res.status(201).json({
      success: true,
      message: 'Feeding record created successfully.',
      data: {
        id: feeding.id,
        babyId: feeding.babyId,
        feedingType: feeding.feedingType,
        fedAt: feeding.fedAt.toISOString(),
        amountMl: feeding.amountMl,
        notes: feeding.notes,
        createdAt: feeding.createdAt.toISOString(),
        updatedAt: feeding.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
};
