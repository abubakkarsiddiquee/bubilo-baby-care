import { Schema, model } from 'mongoose';

const userSchema = new Schema(
  {
    googleSub: {
      type: String,
      default: undefined,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 320,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    picture: {
      type: String,
      maxlength: 2048,
    },

    passwordHash: {
      type: String,
      select: false,
    },

    emailVerifiedAt: Date,

    emailVerificationOtpHash: {
      type: String,
      select: false,
    },

    emailVerificationOtpExpiresAt: {
      type: Date,
      select: false,
    },

    emailVerificationAttempts: {
      type: Number,
      default: 0,
    },

    emailVerificationLastSentAt: Date,

    passwordResetTokenHash: {
      type: String,
      select: false,
    },

    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },

    passwordResetAttempts: {
      type: Number,
      default: 0,
    },

    passwordResetLastSentAt: Date,
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

userSchema.index(
  { googleSub: 1 },
  {
    unique: true,
    partialFilterExpression: {
      googleSub: { $type: 'string' },
    },
  },
);

export const UserModel = model('User', userSchema);