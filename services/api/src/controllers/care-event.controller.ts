
import mongoose from 'mongoose';
import type { Request, RequestHandler } from 'express';

import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';

import {
  createCareEventSchema,
  idSchema,
  updateCareEventSchema,
} from '@bubilo/shared';

import {
  createCareEvent,
  getCareEventById,
  getCareEventsByBaby,
  updateCareEvent,
  deleteCareEvent,
} from '../services/care-event.service.js';

import { getDateRange } from '../utils/date-range.js';

function getFamilyId(req: Request): string | null {
  const authenticatedRequest = req as AuthenticatedRequest;
  return authenticatedRequest.familyId ?? null;
}

/**
 * Converts a Mongoose CareEvent document into an API response.
 */
function serializeCareEvent(event: {
  id: string;
  babyId: mongoose.Types.ObjectId | string;
  eventType: string;
  occurredAt: Date;
  notes?: string | null;
  hasUrine?: boolean | null;
  hasStool?: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: event.id,
    babyId: event.babyId.toString(),
    eventType: event.eventType,
    occurredAt: event.occurredAt.toISOString(),
    notes: event.notes ?? undefined,
    hasUrine: event.hasUrine ?? undefined,
    hasStool: event.hasStool ?? undefined,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export const createCareEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);

  if (!familyId) {
    res.status(403).json({
      success: false,
      error: {
        code: 'FAMILY_MEMBERSHIP_REQUIRED',
        message: 'An active family membership is required.',
      },
    });
    return;
  }

  const result = createCareEventSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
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
    return;
  }

  try {
    const event = await createCareEvent(familyId, result.data);

    if (!event) {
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
      message: 'Care event created successfully.',
      data: serializeCareEvent(event),
    });
  } catch (error) {
    next(error);
  }
};

export const getCareEventsController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const dateParam = req.query.date;
  const timeZoneParam = req.query.timeZone;

  if (!familyId) {
    res.status(403).json({
      success: false,
      error: {
        code: 'FAMILY_MEMBERSHIP_REQUIRED',
        message: 'An active family membership is required.',
      },
    });
    return;
  }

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
    const events = await getCareEventsByBaby(
      familyId,
      babyIdResult.data,
      startDate,
      endDate,
    );

    if (!events) {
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
      data: events.map(serializeCareEvent),
    });
  } catch (error) {
    next(error);
  }
};

export const getCareEventByIdController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const eventIdParam = req.params.eventId;

  const eventId =
    typeof eventIdParam === 'string' ? eventIdParam : undefined;

  if (!familyId) {
    res.status(403).json({
      success: false,
      error: {
        code: 'FAMILY_MEMBERSHIP_REQUIRED',
        message: 'An active family membership is required.',
      },
    });
    return;
  }

  if (
    !babyIdResult.success ||
    !eventId ||
    !mongoose.isValidObjectId(eventId)
  ) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID or care event ID.',
      },
    });
    return;
  }

  try {
    const event = await getCareEventById(
      familyId,
      babyIdResult.data,
      eventId,
    );

    if (!event) {
      res.status(404).json({
        success: false,
        error: {
          code: 'CARE_EVENT_NOT_FOUND',
          message: 'Care event not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: serializeCareEvent(event),
    });
  } catch (error) {
    next(error);
  }
};

export const updateCareEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const eventIdParam = req.params.eventId;

  const eventId =
    typeof eventIdParam === 'string' ? eventIdParam : undefined;

  const result = updateCareEventSchema.safeParse(req.body);

  if (!familyId) {
    res.status(403).json({
      success: false,
      error: {
        code: 'FAMILY_MEMBERSHIP_REQUIRED',
        message: 'An active family membership is required.',
      },
    });
    return;
  }

  if (
    !babyIdResult.success ||
    !eventId ||
    !mongoose.isValidObjectId(eventId)
  ) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID or care event ID.',
      },
    });
    return;
  }

  if (!result.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid care event update.',
        details: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  try {
    const existingEvent = await getCareEventById(
      familyId,
      babyIdResult.data,
      eventId,
    );

    if (!existingEvent) {
      res.status(404).json({
        success: false,
        error: {
          code: 'CARE_EVENT_NOT_FOUND',
          message: 'Care event not found.',
        },
      });
      return;
    }

    const mergedEvent = {
      eventType: result.data.eventType ?? existingEvent.eventType,
      hasUrine: result.data.hasUrine ?? existingEvent.hasUrine,
      hasStool: result.data.hasStool ?? existingEvent.hasStool,
    };

    if (
      mergedEvent.eventType === 'diaper_change' &&
      mergedEvent.hasUrine !== true &&
      mergedEvent.hasStool !== true
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'A diaper change must include urine, stool, or both.',
        },
      });
      return;
    }

    if (
      mergedEvent.eventType !== 'diaper_change' &&
      (mergedEvent.hasUrine !== undefined ||
        mergedEvent.hasStool !== undefined)
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Diaper details are only allowed for diaper changes.',
        },
      });
      return;
    }

    const event = await updateCareEvent(
      familyId,
      babyIdResult.data,
      eventId,
      result.data,
    );

    if (!event) {
      res.status(404).json({
        success: false,
        error: {
          code: 'CARE_EVENT_NOT_FOUND',
          message: 'Care event not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Care event updated successfully.',
      data: serializeCareEvent(event),
    });
  } catch (error) {
    next(error);
  }
};

export const deleteCareEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const eventIdParam = req.params.eventId;

  const eventId =
    typeof eventIdParam === 'string' ? eventIdParam : undefined;

  if (!familyId) {
    res.status(403).json({
      success: false,
      error: {
        code: 'FAMILY_MEMBERSHIP_REQUIRED',
        message: 'An active family membership is required.',
      },
    });
    return;
  }

  if (
    !babyIdResult.success ||
    !eventId ||
    !mongoose.isValidObjectId(eventId)
  ) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID or care event ID.',
      },
    });
    return;
  }

  try {
    const event = await deleteCareEvent(
      familyId,
      babyIdResult.data,
      eventId,
    );

    if (!event) {
      res.status(404).json({
        success: false,
        error: {
          code: 'CARE_EVENT_NOT_FOUND',
          message: 'Care event not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Care event deleted successfully.',
      data: {
        id: event.id,
      },
    });
  } catch (error) {
    next(error);
  }
};
