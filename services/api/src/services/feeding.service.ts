
import mongoose from 'mongoose';

import type { CreateFeedingInput } from '@bubilo/shared';

import { BabyModel } from '../models/baby.model.js';
import { FeedingModel } from '../models/feeding.model.js';

export async function createFeeding(
  familyId: string,
  input: CreateFeedingInput,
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

  if (!clientRecordId) {
    return FeedingModel.create({
      ...recordInput,
      babyId: baby._id,
      fedAt: new Date(input.fedAt),
    });
  }

  const recordId = new mongoose.Types.ObjectId(clientRecordId);

  const existing = await FeedingModel.findById(recordId).exec();

  if (existing) {
    return existing.babyId.equals(baby._id) ? existing : null;
  }

  try {
    return await FeedingModel.create({
      ...recordInput,
      _id: recordId,
      babyId: baby._id,
      fedAt: new Date(input.fedAt),
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) {
      throw error;
    }

    const duplicate = await FeedingModel.findById(recordId).exec();

    if (!duplicate || !duplicate.babyId.equals(baby._id)) {
      return null;
    }

    return duplicate;
  }
}

export async function getFeedingsByBaby(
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
    fedAt?: { $gte?: Date; $lt?: Date };
  } = {
    babyId: baby._id,
  };

  if (startDate && endDate) {
    filter.fedAt = {
      $gte: startDate,
      $lt: endDate,
    };
  }

  return FeedingModel.find(filter)
    .sort({ fedAt: -1, createdAt: -1 })
    .exec();
}

export async function getFeedingById(
  familyId: string,
  babyId: string,
  feedingId: string,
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

  return FeedingModel.findOne({
    _id: new mongoose.Types.ObjectId(feedingId),
    babyId: baby._id,
  }).exec();
}

export async function updateFeeding(
  familyId: string,
  babyId: string,
  feedingId: string,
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

  if (typeof normalizedUpdates.fedAt === 'string') {
    normalizedUpdates.fedAt = new Date(normalizedUpdates.fedAt);
  }

  return FeedingModel.findOneAndUpdate(
    {
      _id: new mongoose.Types.ObjectId(feedingId),
      babyId: baby._id,
    },
    { $set: normalizedUpdates },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).exec();
}

export async function deleteFeeding(
  familyId: string,
  babyId: string,
  feedingId: string,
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

  return FeedingModel.findOneAndDelete({
    _id: new mongoose.Types.ObjectId(feedingId),
    babyId: baby._id,
  }).exec();
}
