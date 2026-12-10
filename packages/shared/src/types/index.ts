
import type { z } from 'zod';

import type {
  createFeedingSchema,
  feedingSchema,
} from '../schemas/feeding.schema.js';

import type {
  createCareEventSchema,
  updateCareEventSchema,
  careEventSchema,
} from '../schemas/care-event.schema.js';

export type CreateFeedingInput = z.infer<
  typeof createFeedingSchema
>;

export type Feeding = z.infer<typeof feedingSchema>;

export type CreateCareEventInput = z.infer<
  typeof createCareEventSchema
>;

export type UpdateCareEventInput = z.infer<
  typeof updateCareEventSchema
>;

export type CareEvent = z.infer<typeof careEventSchema>;
