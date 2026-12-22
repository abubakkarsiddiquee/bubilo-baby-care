
import * as Crypto from 'expo-crypto';
import * as Network from 'expo-network';

import {
  apiRequest,
  isNetworkConnectionError,
} from '@/lib/api/client';

import {
  enqueueSync,
  getCachedBabyFamilyId,
  getOfflineRecords,
  removeOfflineRecord,
  saveOfflineRecord,
} from '@/lib/offline/offline-database';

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

function createLocalId(): string {
  return Array.from(Crypto.getRandomBytes(12))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function isOffline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();

    return (
      state.isConnected !== true ||
      state.isInternetReachable === false
    );
  } catch {
    return true;
  }
}

async function requireFamilyId(babyId: string): Promise<string> {
  const familyId = await getCachedBabyFamilyId(babyId);

  if (!familyId) {
    throw new Error(
      'Baby family information is not cached. Connect to the internet and refresh the baby list first.',
    );
  }

  return familyId;
}

function getDateInTimeZone(
  value: string,
  timeZone: string,
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));

  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

function filterAndSortCareEvents(
  records: CareEventRecord[],
  date: string,
  timeZone: string,
): CareEventRecord[] {
  return records
    .filter(
      (record) =>
        getDateInTimeZone(record.occurredAt, timeZone) === date,
    )
    .sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() -
        new Date(a.occurredAt).getTime(),
    );
}

async function savePendingCareEvent(
  familyId: string,
  input: CreateCareEventInput,
  clientRecordId: string,
  localRecord: CareEventRecord,
): Promise<CareEventRecord> {
  await saveOfflineRecord(
    familyId,
    'care',
    localRecord,
    'pending',
  );

  await enqueueSync({
    familyId,
    babyId: input.babyId,
    recordType: 'care',
    operation: 'create',
    recordId: clientRecordId,
    payload: {
      ...input,
      clientRecordId,
    },
  });

  return localRecord;
}

export async function getCareEvents(
  babyId: string,
  date: string,
  timeZone: string,
  accessToken: string,
): Promise<CareEventRecord[]> {
  const familyId = await requireFamilyId(babyId);

  if (await isOffline()) {
    const records = await getOfflineRecords<CareEventRecord>(
      familyId,
      babyId,
      'care',
    );

    return filterAndSortCareEvents(records, date, timeZone);
  }

  const query = new URLSearchParams({ date, timeZone });

  try {
    const response = await apiRequest<ApiResponse<RawCareEvent[]>>(
      `/care-events/${encodeURIComponent(babyId)}?${query.toString()}`,
      {},
      accessToken,
    );

    const records = response.data.map(normalizeCareEvent);

    for (const record of records) {
      await saveOfflineRecord(
        familyId,
        'care',
        record,
        'synced',
      );
    }

    return filterAndSortCareEvents(records, date, timeZone);
  } catch (error) {
    if (!isNetworkConnectionError(error)) {
      throw error;
    }

    const records = await getOfflineRecords<CareEventRecord>(
      familyId,
      babyId,
      'care',
    );

    return filterAndSortCareEvents(records, date, timeZone);
  }
}

export async function createCareEvent(
  input: CreateCareEventInput,
  accessToken: string,
): Promise<CareEventRecord> {
  const familyId = await requireFamilyId(input.babyId);
  const clientRecordId = input.clientRecordId ?? createLocalId();

  const now = new Date().toISOString();

  const localRecord: CareEventRecord = {
    ...input,
    id: clientRecordId,
    babyId: input.babyId,
    createdAt: now,
    updatedAt: now,
  };

  if (await isOffline()) {
    return savePendingCareEvent(
      familyId,
      input,
      clientRecordId,
      localRecord,
    );
  }

  try {
    const response = await apiRequest<ApiResponse<RawCareEvent>>(
      '/care-events',
      {
        method: 'POST',
        body: JSON.stringify({
          ...input,
          clientRecordId,
        }),
      },
      accessToken,
    );

    const record = normalizeCareEvent(response.data);

    await saveOfflineRecord(
      familyId,
      'care',
      record,
      'synced',
    );

    return record;
  } catch (error) {
    if (!isNetworkConnectionError(error)) {
      throw error;
    }

    return savePendingCareEvent(
      familyId,
      input,
      clientRecordId,
      localRecord,
    );
  }
}

export async function updateCareEvent(
  babyId: string,
  eventId: string,
  updates: UpdateCareEventInput,
  accessToken: string,
): Promise<CareEventRecord> {
  const familyId = await requireFamilyId(babyId);

  const updateLocally = async (): Promise<CareEventRecord> => {
    const records = await getOfflineRecords<CareEventRecord>(
      familyId,
      babyId,
      'care',
    );

    const existing = records.find(
      (record) => record.id === eventId,
    );

    if (!existing) {
      throw new Error(
        'This care event is not cached. Connect to the internet before editing it.',
      );
    }

    const updated: CareEventRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    await saveOfflineRecord(
      familyId,
      'care',
      updated,
      'pending',
    );

    await enqueueSync({
      familyId,
      babyId,
      recordType: 'care',
      operation: 'update',
      recordId: eventId,
      payload: updates,
    });

    return updated;
  };

  if (await isOffline()) {
    return updateLocally();
  }

  try {
    const response = await apiRequest<ApiResponse<RawCareEvent>>(
      `/care-events/${encodeURIComponent(babyId)}/${encodeURIComponent(eventId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      },
      accessToken,
    );

    const record = normalizeCareEvent(response.data);

    await saveOfflineRecord(
      familyId,
      'care',
      record,
      'synced',
    );

    return record;
  } catch (error) {
    if (!isNetworkConnectionError(error)) {
      throw error;
    }

    return updateLocally();
  }
}

export async function deleteCareEvent(
  babyId: string,
  eventId: string,
  accessToken: string,
): Promise<void> {
  const familyId = await requireFamilyId(babyId);

  const deleteLocally = async (): Promise<void> => {
    await enqueueSync({
      familyId,
      babyId,
      recordType: 'care',
      operation: 'delete',
      recordId: eventId,
      payload: {},
    });

    await removeOfflineRecord(eventId);
  };

  if (await isOffline()) {
    await deleteLocally();
    return;
  }

  try {
    await apiRequest<ApiResponse<unknown>>(
      `/care-events/${encodeURIComponent(babyId)}/${encodeURIComponent(eventId)}`,
      { method: 'DELETE' },
      accessToken,
    );

    await removeOfflineRecord(eventId);
  } catch (error) {
    if (!isNetworkConnectionError(error)) {
      throw error;
    }

    await deleteLocally();
  }
}
