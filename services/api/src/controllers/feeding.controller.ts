
import type { RequestHandler } from 'express';
import mongoose from 'mongoose';
import { createFeedingSchema, idSchema, updateFeedingSchema } from '@bubilo/shared';
import {
  createFeeding,
  getFeedingById,
  getFeedingsByBaby,
  updateFeeding,
  deleteFeeding,
} from '../services/feeding.service.js';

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

export const getFeedingsController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const babyIdResult = idSchema.safeParse(req.params.babyId);

  if (!babyIdResult.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID.',
      },
    });
    return;
  }

  let startDate: Date | undefined;
  let endDate: Date | undefined;

  const date = req.query.date;

  if (date !== undefined) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_DATE',
          message: 'Date must use YYYY-MM-DD format.',
        },
      });
      return;
    }

    const [year, month, day] = date.split('-').map(Number);
    const calendarDate = new Date(Date.UTC(year, month - 1, day));

    if (
      calendarDate.getUTCFullYear() !== year ||
      calendarDate.getUTCMonth() !== month - 1 ||
      calendarDate.getUTCDate() !== day
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_DATE',
          message: 'The supplied date does not exist.',
        },
      });
      return;
    }

    // Default family timezone: Asia/Dhaka (UTC+06:00).
    startDate = new Date(`${date}T00:00:00+06:00`);
    endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000);
  }

  try {
    const feedings = await getFeedingsByBaby(
      babyIdResult.data,
      startDate,
      endDate,
    );

    res.status(200).json({
      success: true,
      count: feedings.length,
      data: feedings.map((feeding) => ({
        id: feeding.id,
        babyId: feeding.babyId,
        feedingType: feeding.feedingType,
        fedAt: feeding.fedAt.toISOString(),
        amountMl: feeding.amountMl,
        notes: feeding.notes,
        createdAt: feeding.createdAt.toISOString(),
        updatedAt: feeding.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    next(error);
  }
};

export const getFeedingByIdController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const feedingIdParam = req.params.feedingId;

  const feedingId =
    typeof feedingIdParam === 'string' ? feedingIdParam : undefined;

  if (
    !babyIdResult.success ||
    !feedingId ||
    !mongoose.isValidObjectId(feedingId)
  ) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID or feeding ID.',
      },
    });
    return;
  }

  try {
    const feeding = await getFeedingById(
      babyIdResult.data,
      feedingId,
    );

    if (!feeding) {
      res.status(404).json({
        success: false,
        error: {
          code: 'FEEDING_NOT_FOUND',
          message: 'Feeding record not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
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


export const updateFeedingController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const feedingIdParam = req.params.feedingId;

  const feedingId =
    typeof feedingIdParam === 'string' ? feedingIdParam : undefined;

  const result = updateFeedingSchema.safeParse(req.body);

  if (
    !babyIdResult.success ||
    !feedingId ||
    !mongoose.isValidObjectId(feedingId)
  ) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID or feeding ID.',
      },
    });
    return;
  }

  if (!result.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid feeding update.',
        details: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  try {
    const feeding = await updateFeeding(
      babyIdResult.data,
      feedingId,
      result.data,
    );

    if (!feeding) {
      res.status(404).json({
        success: false,
        error: {
          code: 'FEEDING_NOT_FOUND',
          message: 'Feeding record not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Feeding record updated successfully.',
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

export const deleteFeedingController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const feedingIdParam = req.params.feedingId;

  const feedingId =
    typeof feedingIdParam === 'string' ? feedingIdParam : undefined;

  if (
    !babyIdResult.success ||
    !feedingId ||
    !mongoose.isValidObjectId(feedingId)
  ) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID or feeding ID.',
      },
    });
    return;
  }

  try {
    const feeding = await deleteFeeding(
      babyIdResult.data,
      feedingId,
    );

    if (!feeding) {
      res.status(404).json({
        success: false,
        error: {
          code: 'FEEDING_NOT_FOUND',
          message: 'Feeding record not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Feeding record deleted successfully.',
      data: {
        id: feeding.id,
      },
    });
  } catch (error) {
    next(error);
  }
};

