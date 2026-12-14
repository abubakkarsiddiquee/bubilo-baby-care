
import { z } from 'zod';

import {
  idSchema,
  isoDateTimeSchema,
  optionalNotesSchema,
} from './common.schema.js';

export const babyGenderSchema = z.enum([
  'male',
  'female',
]);

const babyBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Baby name is required.')
    .max(100),

  dateOfBirth: isoDateTimeSchema,

  gender: babyGenderSchema,

  birthWeight: z
    .number()
    .positive()
    .max(20),

  currentWeight: z
    .number()
    .positive()
    .max(100)
    .optional(),

  photoUrl: z
    .string()
    .url()
    .max(2048)
    .optional(),

  notes: optionalNotesSchema,
});

export const createBabySchema = babyBaseSchema;

export const updateBabySchema = babyBaseSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  });

export const babySchema = babyBaseSchema.extend({
  id: idSchema,
  familyId: idSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  archivedAt: isoDateTimeSchema.optional(),
});
