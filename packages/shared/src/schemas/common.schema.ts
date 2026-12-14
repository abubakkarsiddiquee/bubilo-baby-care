
import { z } from 'zod';

export const idSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId.')
  .transform((value) => value.toLowerCase());

export const isoDateTimeSchema = z.string().datetime({
  offset: true,
});

export const optionalNotesSchema = z
  .string()
  .trim()
  .max(500)
  .optional();
