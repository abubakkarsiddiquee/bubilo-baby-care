
import { z } from 'zod';

import {
  idSchema,
  isoDateTimeSchema,
  optionalNotesSchema,
} from './common.schema.js';

export const babyGenderSchema = z.enum([
  'male',
  'female',
  'other',
]);

const babyBaseSchema = z.object({
  familyId: idSchema,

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
  .omit({ familyId: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  });

export const babySchema = babyBaseSchema.extend({
  id: idSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  archivedAt: isoDateTimeSchema.optional(),
});