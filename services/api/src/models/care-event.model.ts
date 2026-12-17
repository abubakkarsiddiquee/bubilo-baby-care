import { Schema, model } from 'mongoose';
import { CARE_EVENT_TYPES } from '@bubilo/shared';

const careEventSchema = new Schema(
  {
    babyId: {
      type: Schema.Types.ObjectId,
      ref: 'Baby',
      required: true,
      index: true,
    },

    eventType: {
      type: String,
      enum: [...CARE_EVENT_TYPES],
      required: true,
    },

    occurredAt: {
      type: Date,
      required: true,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    hasUrine: {
      type: Boolean,
    },

    hasStool: {
      type: Boolean,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

careEventSchema.index({
  babyId: 1,
  occurredAt: -1,
});

export const CareEventModel = model('CareEvent', careEventSchema);