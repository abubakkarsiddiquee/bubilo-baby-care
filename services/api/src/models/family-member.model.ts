
import { Schema, model } from 'mongoose';

const familyMemberSchema = new Schema(
  {
    familyId: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      unique: true,
    },
    role: {
      type: String,
      enum: ['owner', 'member'],
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'pending', 'removed'],
      required: true,
      default: 'active',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

familyMemberSchema.index({ familyId: 1, status: 1 });

export const FamilyMemberModel = model(
  'FamilyMember',
  familyMemberSchema,
);
