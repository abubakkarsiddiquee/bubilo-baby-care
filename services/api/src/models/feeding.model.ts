import { Schema, model } from 'mongoose';
import { FEEDING_TYPES } from '@bubilo/shared';

const feedingSchema = new Schema(
  {
    babyId: {
      type: Schema.Types.ObjectId,
      ref: 'Baby',
      required: true,
      index: true,
    },

    feedingType: {
      type: String,
      enum: [...FEEDING_TYPES],
      required: true,
    },

    fedAt: {
      type: Date,
      required: true,
    },

    amountMl: {
      type: Number,
      min: 0.1,
      max: 2000,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const FeedingModel = model('Feeding', feedingSchema);