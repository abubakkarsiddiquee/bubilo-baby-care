
import type { CreateCareEventInput } from '@bubilo/shared';
import { CareEventModel } from '../models/care-event.model.js';

export async function createCareEvent(input: CreateCareEventInput) {
  return CareEventModel.create({
    ...input,
    occurredAt: new Date(input.occurredAt),
  });
}

export async function getCareEventsByBaby(
  babyId: string,
  startDate?: Date,
  endDate?: Date,
) {
  const filter: {
    babyId: string;
    occurredAt?: { $gte?: Date; $lt?: Date };
  } = { babyId };

  if (startDate && endDate) {
    filter.occurredAt = {
      $gte: startDate,
      $lt: endDate,
    };
  }

  return CareEventModel.find(filter)
    .sort({ occurredAt: -1, createdAt: -1 })
    .exec();
}

export async function getCareEventById(
  babyId: string,
  eventId: string,
) {
  return CareEventModel.findOne({
    _id: eventId,
    babyId,
  }).exec();
}

export async function updateCareEvent(
  babyId: string,
  eventId: string,
  updates: Record<string, unknown>,
) {
  const normalizedUpdates = { ...updates };

  if (typeof normalizedUpdates.occurredAt === 'string') {
    normalizedUpdates.occurredAt = new Date(
      normalizedUpdates.occurredAt,
    );
  }

  return CareEventModel.findOneAndUpdate(
    { _id: eventId, babyId },
    { $set: normalizedUpdates },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).exec();
}

export async function deleteCareEvent(
  babyId: string,
  eventId: string,
) {
  return CareEventModel.findOneAndDelete({
    _id: eventId,
    babyId,
  }).exec();
}
