import { Schema, model } from 'mongoose';

const babySchema = new Schema(
  {
    familyId: {
      type: Schema.Types.ObjectId,
      ref: 'Family',
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    dateOfBirth: {
      type: Date,
      required: true,
    },

    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      required: true,
    },

    birthWeight: {
      type: Number,
      required: true,
      min: 0,
      max: 20,
    },

    currentWeight: {
      type: Number,
      min: 0,
      max: 100,
    },

    photoUrl: {
      type: String,
      maxlength: 2048,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    archivedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

babySchema.index({
  familyId: 1,
  createdAt: -1,
});

export const BabyModel = model('Baby', babySchema);