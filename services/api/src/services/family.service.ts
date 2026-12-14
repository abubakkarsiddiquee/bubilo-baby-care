
import mongoose from 'mongoose';

import { FamilyModel } from '../models/family.model.js';
import { FamilyMemberModel } from '../models/family-member.model.js';

export async function ensureFamilyForUser(userId: string) {
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error('Invalid user ID.');
  }

  const existingMembership = await FamilyMemberModel.findOne({
    userId,
    status: 'active',
  }).exec();

  if (existingMembership) {
    return existingMembership;
  }

  const family = await FamilyModel.create({
    name: 'My Family',
    createdBy: userId,
  });

  try {
    return await FamilyMemberModel.create({
      familyId: family._id.toString(),
      userId,
      role: 'owner',
      status: 'active',
    });
  } catch (error) {
    await FamilyModel.deleteOne({ _id: family._id }).exec();

    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    ) {
      const existing = await FamilyMemberModel.findOne({
        userId,
        status: 'active',
      }).exec();

      if (existing) {
        return existing;
      }
    }

    throw error;
  }
}

export async function getActiveFamilyMembership(userId: string) {
  return FamilyMemberModel.findOne({
    userId,
    status: 'active',
  }).exec();
}
