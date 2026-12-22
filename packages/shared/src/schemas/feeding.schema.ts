
import { z } from 'zod';

import { FEEDING_TYPES } from '../constants/index.js';
import {
  idSchema,
  isoDateTimeSchema,
  optionalNotesSchema,
} from './common.schema.js';

export const feedingTypeSchema = z.enum(FEEDING_TYPES);

export const createFeedingSchema = z.object({
  clientRecordId: idSchema.optional(),
  babyId: idSchema,

  feedingType: feedingTypeSchema,

  fedAt: isoDateTimeSchema,

  amountMl: z
    .number()
    .positive()
    .max(2000)
    .optional(),

  notes: optionalNotesSchema,
});

// Update schema
export const updateFeedingSchema = createFeedingSchema
  .omit({ babyId: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  });

export const feedingSchema = createFeedingSchema.extend({
  id: idSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
