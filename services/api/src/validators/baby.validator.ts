
import { z } from 'zod';

export const createBabySchema = z.object({
  name: z.string().trim().min(1).max(100),

  dateOfBirth: z.coerce.date().refine(
    (date) => date <= new Date(),
    'Date of birth cannot be in the future.',
  ),

  sex: z.enum(['male', 'female', 'unknown']).default('unknown'),

  birthWeightGrams: z.number().int().min(1).max(10000).optional(),

  photoUrl: z.string().url().max(2048).optional(),

  notes: z.string().trim().max(500).optional(),
}).strict();

export const updateBabySchema = createBabySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  });

export const babyIdSchema = z.object({
  babyId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid baby ID.'),
});

export type CreateBabyInput = z.infer<typeof createBabySchema>;
export type UpdateBabyInput = z.infer<typeof updateBabySchema>;
