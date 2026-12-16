
import type { CreateCareEventInput } from '@bubilo/shared';

import { BabyModel } from '../models/baby.model.js';
import { CareEventModel } from '../models/care-event.model.js';

export async function createCareEvent(
  familyId: string,
  input: CreateCareEventInput,
) {
  const baby = await BabyModel.findOne({
    _id: input.babyId,
    familyId,
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

  return CareEventModel.create({
    ...input,
    occurredAt: new Date(input.occurredAt),
  });
}

export async function getCareEventsByBaby(
  familyId: string,
  babyId: string,
  startDate?: Date,
  endDate?: Date,
) {
  const baby = await BabyModel.findOne({
    _id: babyId,
    familyId,
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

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
  familyId: string,
  babyId: string,
  eventId: string,
) {
  const baby = await BabyModel.findOne({
    _id: babyId,
    familyId,
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

  return CareEventModel.findOne({
    _id: eventId,
    babyId,
  }).exec();
}

export async function updateCareEvent(
  familyId: string,
  babyId: string,
  eventId: string,
  updates: Record<string, unknown>,
) {
  const baby = await BabyModel.findOne({
    _id: babyId,
    familyId,
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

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
  familyId: string,
  babyId: string,
  eventId: string,
) {
  const baby = await BabyModel.findOne({
    _id: babyId,
    familyId,
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

  return CareEventModel.findOneAndDelete({
    _id: eventId,
    babyId,
  }).exec();
}
