
import mongoose from 'mongoose';
import type { Request, RequestHandler } from 'express';

import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';

import {
  createFeedingSchema,
  idSchema,
  updateFeedingSchema,
} from '@bubilo/shared';

import {
  createFeeding,
  getFeedingById,
  getFeedingsByBaby,
  updateFeeding,
  deleteFeeding,
} from '../services/feeding.service.js';

import { getDateRange } from '../utils/date-range.js';

function getFamilyId(req: Request): string | null {
  const authenticatedRequest = req as AuthenticatedRequest;
  return authenticatedRequest.familyId ?? null;
}

function familyMembershipRequired(res: Parameters<RequestHandler>[1]) {
  res.status(403).json({
    success: false,
    error: {
      code: 'FAMILY_MEMBERSHIP_REQUIRED',
      message: 'An active family membership is required.',
    },
  });
}

export const createFeedingController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);

  if (!familyId) {
    familyMembershipRequired(res);
    return;
  }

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
    const feeding = await createFeeding(familyId, result.data);

    if (!feeding) {
      res.status(404).json({
        success: false,
        error: {
          code: 'BABY_NOT_FOUND',
          message: 'Baby not found.',
        },
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: 'Feeding record created successfully.',
      data: {
        id: feeding.id,
        babyId: feeding.babyId.toString(),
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
  const familyId = getFamilyId(req);

  if (!familyId) {
    familyMembershipRequired(res);
    return;
  }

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

  const dateParam = req.query.date;
  const timeZoneParam = req.query.timeZone;

  if (dateParam !== undefined) {
    if (
      typeof dateParam !== 'string' ||
      typeof timeZoneParam !== 'string'
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Date and timeZone parameters are required.',
        },
      });
      return;
    }

    const range = getDateRange(dateParam, timeZoneParam);

    if (!range) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid date or IANA timeZone.',
        },
      });
      return;
    }

    startDate = range.startDate;
    endDate = range.endDate;
  } else if (timeZoneParam !== undefined) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'A date parameter is required when timeZone is supplied.',
      },
    });
    return;
  }

  try {
    const feedings = await getFeedingsByBaby(
      familyId,
      babyIdResult.data,
      startDate,
      endDate,
    );

    if (!feedings) {
      res.status(404).json({
        success: false,
        error: {
          code: 'BABY_NOT_FOUND',
          message: 'Baby not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      count: feedings.length,
      data: feedings.map((feeding) => ({
        id: feeding.id,
        babyId: feeding.babyId.toString(),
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
  const familyId = getFamilyId(req);

  if (!familyId) {
    familyMembershipRequired(res);
    return;
  }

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
      familyId,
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
        babyId: feeding.babyId.toString(),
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
  const familyId = getFamilyId(req);

  if (!familyId) {
    familyMembershipRequired(res);
    return;
  }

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
      familyId,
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
        babyId: feeding.babyId.toString(),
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
  const familyId = getFamilyId(req);

  if (!familyId) {
    familyMembershipRequired(res);
    return;
  }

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
      familyId,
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
