
import mongoose from 'mongoose';

import type { CreateCareEventInput } from '@bubilo/shared';

import { BabyModel } from '../models/baby.model.js';
import { CareEventModel } from '../models/care-event.model.js';

export async function createCareEvent(
  familyId: string,
  input: CreateCareEventInput,
) {
  const baby = await BabyModel.findOne({
    _id: new mongoose.Types.ObjectId(input.babyId),
    familyId: new mongoose.Types.ObjectId(familyId),
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

  const { clientRecordId, ...recordInput } = input;

  // Backward compatibility for existing clients.
  if (!clientRecordId) {
    return CareEventModel.create({
      ...recordInput,
      babyId: baby._id,
      occurredAt: new Date(input.occurredAt),
    });
  }

  const recordId = new mongoose.Types.ObjectId(clientRecordId);

  // Check whether this record was already synced.
  const existing = await CareEventModel.findById(recordId).exec();

  if (existing) {
    return existing.babyId.equals(baby._id) ? existing : null;
  }

  try {
    return await CareEventModel.create({
      ...recordInput,
      _id: recordId,
      babyId: baby._id,
      occurredAt: new Date(input.occurredAt),
    });
  } catch (error) {
    // Handle duplicate-key errors from simultaneous retries.
    if ((error as { code?: number }).code !== 11000) {
      throw error;
    }

    const duplicate = await CareEventModel.findById(recordId).exec();

    if (!duplicate || !duplicate.babyId.equals(baby._id)) {
      return null;
    }

    return duplicate;
  }
}

export async function getCareEventsByBaby(
  familyId: string,
  babyId: string,
  startDate?: Date,
  endDate?: Date,
) {
  const baby = await BabyModel.findOne({
    _id: new mongoose.Types.ObjectId(babyId),
    familyId: new mongoose.Types.ObjectId(familyId),
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

  const filter: {
    babyId: mongoose.Types.ObjectId;
    occurredAt?: { $gte?: Date; $lt?: Date };
  } = {
    babyId: baby._id,
  };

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
    _id: new mongoose.Types.ObjectId(babyId),
    familyId: new mongoose.Types.ObjectId(familyId),
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

  return CareEventModel.findOne({
    _id: new mongoose.Types.ObjectId(eventId),
    babyId: baby._id,
  }).exec();
}

export async function updateCareEvent(
  familyId: string,
  babyId: string,
  eventId: string,
  updates: Record<string, unknown>,
) {
  const baby = await BabyModel.findOne({
    _id: new mongoose.Types.ObjectId(babyId),
    familyId: new mongoose.Types.ObjectId(familyId),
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
    {
      _id: new mongoose.Types.ObjectId(eventId),
      babyId: baby._id,
    },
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
    _id: new mongoose.Types.ObjectId(babyId),
    familyId: new mongoose.Types.ObjectId(familyId),
    archivedAt: { $exists: false },
  })
    .select('_id')
    .lean()
    .exec();

  if (!baby) {
    return null;
  }

  return CareEventModel.findOneAndDelete({
    _id: new mongoose.Types.ObjectId(eventId),
    babyId: baby._id,
  }).exec();
}
