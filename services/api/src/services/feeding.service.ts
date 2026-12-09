
import type { CreateFeedingInput } from '@bubilo/shared';
import { FeedingModel } from '../models/feeding.model.js';

export async function createFeeding(input: CreateFeedingInput) {
  return FeedingModel.create(input);
}
