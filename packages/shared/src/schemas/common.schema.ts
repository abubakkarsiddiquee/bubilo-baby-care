
import { z } from 'zod';

export const idSchema = z.uuid();

export const isoDateTimeSchema = z
  .string()
  .datetime({ offset: true });

export const optionalNotesSchema = z
  .string()
  .trim()
  .max(500)
  .optional();
