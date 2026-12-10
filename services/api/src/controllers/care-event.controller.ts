import mongoose from 'mongoose';
import type { RequestHandler } from 'express';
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

function getDateRange(date: string): {
  startDate: Date;
  endDate: Date;
} | null {
  const startDate = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(startDate.getTime()) ||
    startDate.toISOString().slice(0, 10) !== date
  ) {
    return null;
  }

  const endDate = new Date(startDate);
  endDate.setUTCDate(endDate.getUTCDate() + 1);

  return { startDate, endDate };
}

export const createCareEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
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
    const event = await createCareEvent(result.data);

    res.status(201).json({
      success: true,
      message: 'Care event created successfully.',
      data: {
        id: event.id,
        babyId: event.babyId,
        eventType: event.eventType,
        occurredAt: event.occurredAt.toISOString(),
        notes: event.notes,
        hasUrine: event.hasUrine,
        hasStool: event.hasStool,
        createdAt: event.createdAt.toISOString(),
        updatedAt: event.updatedAt.toISOString(),
      },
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
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const dateParam = req.query.date;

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
    if (typeof dateParam !== 'string') {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid date parameter.',
        },
      });
      return;
    }

    const range = getDateRange(dateParam);

    if (!range) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Date must be a valid YYYY-MM-DD date.',
        },
      });
      return;
    }

    startDate = range.startDate;
    endDate = range.endDate;
  }

  try {
    const events = await getCareEventsByBaby(
      babyIdResult.data,
      startDate,
      endDate,
    );

    res.status(200).json({
      success: true,
      data: events.map((event) => ({
        id: event.id,
        babyId: event.babyId,
        eventType: event.eventType,
        occurredAt: event.occurredAt.toISOString(),
        notes: event.notes,
        hasUrine: event.hasUrine,
        hasStool: event.hasStool,
        createdAt: event.createdAt.toISOString(),
        updatedAt: event.updatedAt.toISOString(),
      })),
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
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const eventIdParam = req.params.eventId;

  const eventId =
    typeof eventIdParam === 'string' ? eventIdParam : undefined;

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
      data: {
        id: event.id,
        babyId: event.babyId,
        eventType: event.eventType,
        occurredAt: event.occurredAt.toISOString(),
        notes: event.notes,
        hasUrine: event.hasUrine,
        hasStool: event.hasStool,
        createdAt: event.createdAt.toISOString(),
        updatedAt: event.updatedAt.toISOString(),
      },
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
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const eventIdParam = req.params.eventId;

  const eventId =
    typeof eventIdParam === 'string' ? eventIdParam : undefined;

  const result = updateCareEventSchema.safeParse(req.body);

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
    // Fetch the existing event before applying updates.
    const existingEvent = await getCareEventById(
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

    // Merge existing data with the requested updates.
    const mergedEvent = {
      eventType: result.data.eventType ?? existingEvent.eventType,
      hasUrine: result.data.hasUrine ?? existingEvent.hasUrine,
      hasStool: result.data.hasStool ?? existingEvent.hasStool,
    };

    // Validate the complete event state.
    if (
      mergedEvent.eventType === 'diaper_change' &&
      mergedEvent.hasUrine !== true &&
      mergedEvent.hasStool !== true
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message:
            'A diaper change must include urine, stool, or both.',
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
          message:
            'Diaper details are only allowed for diaper changes.',
        },
      });
      return;
    }

    const event = await updateCareEvent(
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
      data: {
        id: event.id,
        babyId: event.babyId,
        eventType: event.eventType,
        occurredAt: event.occurredAt.toISOString(),
        notes: event.notes,
        hasUrine: event.hasUrine,
        hasStool: event.hasStool,
        createdAt: event.createdAt.toISOString(),
        updatedAt: event.updatedAt.toISOString(),
      },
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
  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const eventIdParam = req.params.eventId;

  const eventId =
    typeof eventIdParam === 'string' ? eventIdParam : undefined;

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
