import type { z } from 'zod';

import type {
  createFeedingSchema,
  feedingSchema,
} from '../schemas/feeding.schema.js';

export type CreateFeedingInput = z.infer<
  typeof createFeedingSchema
>;

export type Feeding = z.infer<typeof feedingSchema>;