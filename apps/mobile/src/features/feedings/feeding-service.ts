
import { apiRequest } from '@/lib/api/client';

import type {
  CreateFeedingInput,
  FeedingRecord,
  UpdateFeedingInput,
} from './feeding-types';

type ApiResponse<T> = {
  success: boolean;
  data: T;
};

type RawFeeding = Omit<FeedingRecord, 'id'> & {
  id?: string;
  _id?: string;
};

function normalizeFeeding(record: RawFeeding): FeedingRecord {
  const id = record.id ?? record._id;

  if (!id) {
    throw new Error('Invalid feeding record returned by API.');
  }

  return {
    ...record,
    id,
  };
}

export async function getFeedings(
  babyId: string,
  date: string,
  timeZone: string,
  accessToken: string,
): Promise<FeedingRecord[]> {
  const query = new URLSearchParams({
    date,
    timeZone,
  });

  const response = await apiRequest<ApiResponse<RawFeeding[]>>(
    `/feedings/${babyId}?${query.toString()}`,
    {},
    accessToken,
  );

  return response.data.map(normalizeFeeding);
}

export async function createFeeding(
  input: CreateFeedingInput,
  accessToken: string,
): Promise<FeedingRecord> {
  const response = await apiRequest<ApiResponse<RawFeeding>>(
    '/feedings',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    accessToken,
  );

  return normalizeFeeding(response.data);
}

export async function updateFeeding(
  babyId: string,
  feedingId: string,
  updates: UpdateFeedingInput,
  accessToken: string,
): Promise<FeedingRecord> {
  const response = await apiRequest<ApiResponse<RawFeeding>>(
    `/feedings/${babyId}/${feedingId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    },
    accessToken,
  );

  return normalizeFeeding(response.data);
}

export async function deleteFeeding(
  babyId: string,
  feedingId: string,
  accessToken: string,
): Promise<void> {
  await apiRequest<ApiResponse<unknown>>(
    `/feedings/${babyId}/${feedingId}`,
    {
      method: 'DELETE',
    },
    accessToken,
  );
}
