
export const FEEDING_TYPES = [
  'formula',
  'breast_milk',
  'solid_food',
  'other',
] as const;

export type FeedingType = (typeof FEEDING_TYPES)[number];

export type FeedingRecord = {
  id: string;
  babyId: string;
  feedingType: FeedingType;
  fedAt: string;
  amountMl?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateFeedingInput = {
  /** Stable Mongo-compatible ID used for duplicate-safe offline sync. */
  clientRecordId?: string;
  babyId: string;
  feedingType: FeedingType;
  fedAt: string;
  amountMl?: number;
  notes?: string;
};

export type UpdateFeedingInput = {
  feedingType?: FeedingType;
  fedAt?: string;
  amountMl?: number;
  notes?: string;
};
