
import { z } from 'zod';

import { CARE_EVENT_TYPES } from '../constants/index.js';
import {
  idSchema,
  isoDateTimeSchema,
  optionalNotesSchema,
} from './common.schema.js';

export const careEventTypeSchema = z.enum(CARE_EVENT_TYPES);

// Base schema
const careEventBaseSchema = z.object({
  clientRecordId: idSchema.optional(),
  babyId: idSchema,
  eventType: careEventTypeSchema,
  occurredAt: isoDateTimeSchema,
  notes: optionalNotesSchema,
  hasUrine: z.boolean().optional(),
  hasStool: z.boolean().optional(),
});

// Create schema
export const createCareEventSchema = careEventBaseSchema.superRefine(
  (data, ctx) => {
    if (data.eventType === 'diaper_change') {
      if (data.hasUrine !== true && data.hasStool !== true) {
        ctx.addIssue({
          code: 'custom',
          path: ['hasUrine'],
          message:
            'A diaper change must include urine, stool, or both.',
        });
      }
    } else if (
      data.hasUrine !== undefined ||
      data.hasStool !== undefined
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['eventType'],
        message:
          'Diaper details are only allowed for diaper changes.',
      });
    }
  },
);

// Update schema
export const updateCareEventSchema = careEventBaseSchema
  .omit({ babyId: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  });

// Persisted care event schema
export const careEventSchema = careEventBaseSchema.extend({
  id: idSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
