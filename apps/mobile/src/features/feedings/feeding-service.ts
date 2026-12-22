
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

function filterAndSortFeedings(
  records: FeedingRecord[],
  date: string,
  timeZone: string,
): FeedingRecord[] {
  return records
    .filter(
      (record) =>
        getDateInTimeZone(record.fedAt, timeZone) === date,
    )
    .sort(
      (a, b) =>
        new Date(b.fedAt).getTime() -
        new Date(a.fedAt).getTime(),
    );
}

async function savePendingFeeding(
  familyId: string,
  input: CreateFeedingInput,
  clientRecordId: string,
  localRecord: FeedingRecord,
): Promise<FeedingRecord> {
  await saveOfflineRecord(
    familyId,
    'feeding',
    localRecord,
    'pending',
  );

  await enqueueSync({
    familyId,
    babyId: input.babyId,
    recordType: 'feeding',
    operation: 'create',
    recordId: clientRecordId,
    payload: {
      ...input,
      clientRecordId,
    },
  });

  return localRecord;
}

export async function getFeedings(
  babyId: string,
  date: string,
  timeZone: string,
  accessToken: string,
): Promise<FeedingRecord[]> {
  const familyId = await requireFamilyId(babyId);

  if (await isOffline()) {
    const records = await getOfflineRecords<FeedingRecord>(
      familyId,
      babyId,
      'feeding',
    );

    return filterAndSortFeedings(records, date, timeZone);
  }

  const query = new URLSearchParams({ date, timeZone });

  try {
    const response = await apiRequest<ApiResponse<RawFeeding[]>>(
      `/feedings/${encodeURIComponent(babyId)}?${query.toString()}`,
      {},
      accessToken,
    );

    const records = response.data.map(normalizeFeeding);

    for (const record of records) {
      await saveOfflineRecord(
        familyId,
        'feeding',
        record,
        'synced',
      );
    }

    return filterAndSortFeedings(records, date, timeZone);
  } catch (error) {
    if (!isNetworkConnectionError(error)) {
      throw error;
    }

    const records = await getOfflineRecords<FeedingRecord>(
      familyId,
      babyId,
      'feeding',
    );

    return filterAndSortFeedings(records, date, timeZone);
  }
}

export async function createFeeding(
  input: CreateFeedingInput,
  accessToken: string,
): Promise<FeedingRecord> {
  const familyId = await requireFamilyId(input.babyId);
  const clientRecordId = input.clientRecordId ?? createLocalId();

  const now = new Date().toISOString();

  const localRecord: FeedingRecord = {
    ...input,
    id: clientRecordId,
    babyId: input.babyId,
    createdAt: now,
    updatedAt: now,
  };

  if (await isOffline()) {
    return savePendingFeeding(
      familyId,
      input,
      clientRecordId,
      localRecord,
    );
  }

  try {
    const response = await apiRequest<ApiResponse<RawFeeding>>(
      '/feedings',
      {
        method: 'POST',
        body: JSON.stringify({
          ...input,
          clientRecordId,
        }),
      },
      accessToken,
    );

    const record = normalizeFeeding(response.data);

    await saveOfflineRecord(
      familyId,
      'feeding',
      record,
      'synced',
    );

    return record;
  } catch (error) {
    if (!isNetworkConnectionError(error)) {
      throw error;
    }

    return savePendingFeeding(
      familyId,
      input,
      clientRecordId,
      localRecord,
    );
  }
}

export async function updateFeeding(
  babyId: string,
  feedingId: string,
  updates: UpdateFeedingInput,
  accessToken: string,
): Promise<FeedingRecord> {
  const familyId = await requireFamilyId(babyId);

  const updateLocally = async (): Promise<FeedingRecord> => {
    const records = await getOfflineRecords<FeedingRecord>(
      familyId,
      babyId,
      'feeding',
    );

    const existing = records.find(
      (record) => record.id === feedingId,
    );

    if (!existing) {
      throw new Error(
        'This feeding record is not cached. Connect to the internet before editing it.',
      );
    }

    const updated: FeedingRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    await saveOfflineRecord(
      familyId,
      'feeding',
      updated,
      'pending',
    );

    await enqueueSync({
      familyId,
      babyId,
      recordType: 'feeding',
      operation: 'update',
      recordId: feedingId,
      payload: updates,
    });

    return updated;
  };

  if (await isOffline()) {
    return updateLocally();
  }

  try {
    const response = await apiRequest<ApiResponse<RawFeeding>>(
      `/feedings/${encodeURIComponent(babyId)}/${encodeURIComponent(feedingId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      },
      accessToken,
    );

    const record = normalizeFeeding(response.data);

    await saveOfflineRecord(
      familyId,
      'feeding',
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

export async function deleteFeeding(
  babyId: string,
  feedingId: string,
  accessToken: string,
): Promise<void> {
  const familyId = await requireFamilyId(babyId);

  const deleteLocally = async (): Promise<void> => {
    await enqueueSync({
      familyId,
      babyId,
      recordType: 'feeding',
      operation: 'delete',
      recordId: feedingId,
      payload: {},
    });

    await removeOfflineRecord(feedingId);
  };

  if (await isOffline()) {
    await deleteLocally();
    return;
  }

  try {
    await apiRequest<ApiResponse<unknown>>(
      `/feedings/${encodeURIComponent(babyId)}/${encodeURIComponent(feedingId)}`,
      { method: 'DELETE' },
      accessToken,
    );

    await removeOfflineRecord(feedingId);
  } catch (error) {
    if (!isNetworkConnectionError(error)) {
      throw error;
    }

    await deleteLocally();
  }
}
