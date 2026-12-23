
import * as Network from 'expo-network';

import { apiRequest } from '@/lib/api/client';

import {
  getPendingSyncItems,
  removeSyncItem,
  removeOfflineRecord,
  saveOfflineRecord,
  type OfflineRecord,
  type SyncQueueItem,
} from './offline-database';

type ApiResponse<T> = {
  success: boolean;
  data: T;
};

type SyncResult = {
  synced: number;
  remaining: number;
  stoppedBecauseOffline: boolean;
  error?: string;
};

let activeSync: {
  familyId: string;
  promise: Promise<SyncResult>;
} | null = null;

function normalizeRecord<T extends Record<string, unknown>>(
  value: T,
  fallbackId: string,
): T & { id: string } {
  const id =
    typeof value.id === 'string'
      ? value.id
      : typeof value._id === 'string'
        ? value._id
        : fallbackId;

  return {
    ...value,
    id,
  };
}

async function hasInternet(): Promise<boolean> {
  const state = await Network.getNetworkStateAsync();

  return (
    state.isConnected === true &&
    state.isInternetReachable !== false
  );
}

async function processSyncItem(
  item: SyncQueueItem,
  accessToken: string,
): Promise<void> {
  const payload = JSON.parse(item.payload) as Record<string, unknown>;

  const basePath =
    item.recordType === 'feeding' ? '/feedings' : '/care-events';

  const recordPath =
    `${basePath}/${encodeURIComponent(item.babyId)}/${encodeURIComponent(item.recordId)}`;

  if (item.operation === 'create') {
    const response = await apiRequest<ApiResponse<Record<string, unknown>>>(
      basePath,
      {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          clientRecordId: item.recordId,
        }),
      },
      accessToken,
    );

    if (!response.success || !response.data) {
      throw new Error('Server did not confirm record creation.');
    }

    const record = normalizeRecord(
      response.data,
      item.recordId,
    ) as OfflineRecord;

    await saveOfflineRecord(
      item.familyId,
      item.recordType,
      record,
      'synced',
    );

    return;
  }

  if (item.operation === 'update') {
    const response = await apiRequest<ApiResponse<Record<string, unknown>>>(
      recordPath,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      accessToken,
    );

    if (!response.success || !response.data) {
      throw new Error('Server did not confirm record update.');
    }

    const record = normalizeRecord(
      response.data,
      item.recordId,
    ) as OfflineRecord;

    await saveOfflineRecord(
      item.familyId,
      item.recordType,
      record,
      'synced',
    );

    return;
  }

  await apiRequest<ApiResponse<unknown>>(
    recordPath,
    {
      method: 'DELETE',
    },
    accessToken,
  );

  await removeOfflineRecord(item.recordId);
}

async function runSync(
  familyId: string,
  accessToken: string,
): Promise<SyncResult> {
  const items = await getPendingSyncItems(familyId);

  if (!(await hasInternet())) {
    return {
      synced: 0,
      remaining: items.length,
      stoppedBecauseOffline: true,
    };
  }

  let synced = 0;

  for (const item of items) {
    if (!(await hasInternet())) {
      return {
        synced,
        remaining: items.length - synced,
        stoppedBecauseOffline: true,
      };
    }

    try {
      await processSyncItem(item, accessToken);
      await removeSyncItem(item.id);
      synced += 1;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unknown sync error.';

      return {
        synced,
        remaining: items.length - synced,
        stoppedBecauseOffline: !(await hasInternet()),
        error: message,
      };
    }
  }

  const remainingItems = await getPendingSyncItems(familyId);

  return {
    synced,
    remaining: remainingItems.length,
    stoppedBecauseOffline: false,
  };
}

export function syncPendingRecords(
  familyId: string,
  accessToken: string,
): Promise<SyncResult> {
  if (!familyId) {
    return Promise.reject(
      new Error('Family ID is required for offline sync.'),
    );
  }

  // Prevent overlapping sync runs for the same family.
  if (activeSync?.familyId === familyId) {
    return activeSync.promise;
  }

  const promise = runSync(familyId, accessToken);

  activeSync = {
    familyId,
    promise,
  };

  void promise.finally(() => {
    if (activeSync?.promise === promise) {
      activeSync = null;
    }
  }).catch(() => {
    // The original promise handles the caller's error.
  });

  return promise;
}
