
import mongoose from 'mongoose';

import type {
  CreateBabyInput,
  UpdateBabyInput,
} from '@bubilo/shared';

import { BabyModel } from '../models/baby.model.js';

export async function createBaby(
  familyId: string,
  input: CreateBabyInput,
) {
  return BabyModel.create({
    ...input,
    familyId: new mongoose.Types.ObjectId(familyId),
    dateOfBirth: new Date(input.dateOfBirth),
  });
}

export async function getBabiesByFamily(familyId: string) {
  return BabyModel.find({
    familyId: new mongoose.Types.ObjectId(familyId),
    archivedAt: { $exists: false },
  })
    .sort({ createdAt: -1 })
    .exec();
}

export async function getBabyById(
  familyId: string,
  babyId: string,
) {
  return BabyModel.findOne({
    _id: new mongoose.Types.ObjectId(babyId),
    familyId: new mongoose.Types.ObjectId(familyId),
    archivedAt: { $exists: false },
  }).exec();
}

export async function updateBaby(
  familyId: string,
  babyId: string,
  updates: UpdateBabyInput,
) {
  const normalizedUpdates: Record<string, unknown> = {
    ...updates,
  };

  if (typeof normalizedUpdates.dateOfBirth === 'string') {
    normalizedUpdates.dateOfBirth = new Date(
      normalizedUpdates.dateOfBirth,
    );
  }

  return BabyModel.findOneAndUpdate(
    {
      _id: new mongoose.Types.ObjectId(babyId),
      familyId: new mongoose.Types.ObjectId(familyId),
      archivedAt: { $exists: false },
    },
    {
      $set: normalizedUpdates,
    },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).exec();
}

export async function archiveBaby(
  familyId: string,
  babyId: string,
) {
  return BabyModel.findOneAndUpdate(
    {
      _id: new mongoose.Types.ObjectId(babyId),
      familyId: new mongoose.Types.ObjectId(familyId),
      archivedAt: { $exists: false },
    },
    {
      $set: {
        archivedAt: new Date(),
      },
    },
    {
      returnDocument: 'after',
    },
  ).exec();
}
