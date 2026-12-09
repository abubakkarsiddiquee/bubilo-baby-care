
import type { CreateFeedingInput } from '@bubilo/shared';
import { FeedingModel } from '../models/feeding.model.js';

export async function createFeeding(input: CreateFeedingInput) {
  return FeedingModel.create(input);
}

export async function getFeedingsByBaby(
  babyId: string,
  startDate?: Date,
  endDate?: Date,
) {
  const filter: {
    babyId: string;
    fedAt?: { $gte?: Date; $lt?: Date };
  } = { babyId };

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
  babyId: string,
  feedingId: string,
) {
  return FeedingModel.findOne({
    _id: feedingId,
    babyId,
  }).exec();
}
