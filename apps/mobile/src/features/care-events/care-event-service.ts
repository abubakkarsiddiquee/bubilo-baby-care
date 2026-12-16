
import { apiRequest } from '@/lib/api/client';

import type {
  CareEventRecord,
  CreateCareEventInput,
  UpdateCareEventInput,
} from './care-event-types';

type ApiResponse<T> = {
  success: boolean;
  data: T;
};

type RawCareEvent = Omit<CareEventRecord, 'id'> & {
  id?: string;
  _id?: string;
};

function normalizeCareEvent(record: RawCareEvent): CareEventRecord {
  const id = record.id ?? record._id;

  if (!id) {
    throw new Error('Invalid care event returned by API.');
  }

  return {
    ...record,
    id,
  };
}

export async function getCareEvents(
  babyId: string,
  date: string,
  timeZone: string,
  accessToken: string,
): Promise<CareEventRecord[]> {
  const query = new URLSearchParams({
    date,
    timeZone,
  });

  const response = await apiRequest<ApiResponse<RawCareEvent[]>>(
    `/care-events/${babyId}?${query.toString()}`,
    {},
    accessToken,
  );

  return response.data.map(normalizeCareEvent);
}

export async function createCareEvent(
  input: CreateCareEventInput,
  accessToken: string,
): Promise<CareEventRecord> {
  const response = await apiRequest<ApiResponse<RawCareEvent>>(
    '/care-events',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    accessToken,
  );

  return normalizeCareEvent(response.data);
}

export async function updateCareEvent(
  babyId: string,
  eventId: string,
  updates: UpdateCareEventInput,
  accessToken: string,
): Promise<CareEventRecord> {
  const response = await apiRequest<ApiResponse<RawCareEvent>>(
    `/care-events/${babyId}/${eventId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    },
    accessToken,
  );

  return normalizeCareEvent(response.data);
}

export async function deleteCareEvent(
  babyId: string,
  eventId: string,
  accessToken: string,
): Promise<void> {
  await apiRequest<ApiResponse<unknown>>(
    `/care-events/${babyId}/${eventId}`,
    {
      method: 'DELETE',
    },
    accessToken,
  );
}
