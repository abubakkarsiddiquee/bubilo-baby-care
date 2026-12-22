import { Schema, model } from 'mongoose';

const familyInvitationSchema = new Schema(
  {
    familyId: {
      type: Schema.Types.ObjectId,
      ref: 'Family',
      required: true,
      index: true,
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 320,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    acceptedAt: Date,
    rejectedAt: Date,
    revokedAt: Date,
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

familyInvitationSchema.index({ familyId: 1, email: 1, createdAt: -1 });

export const FamilyInvitationModel = model(
  'FamilyInvitation',
  familyInvitationSchema,
);
