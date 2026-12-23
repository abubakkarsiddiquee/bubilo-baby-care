
import * as SQLite from 'expo-sqlite';

export type OfflineRecordType = 'feeding' | 'care';
export type SyncOperation = 'create' | 'update' | 'delete';

export type OfflineRecord = {
  id: string;
  babyId: string;
  [key: string]: unknown;
};

export type SyncQueueItem = {
  id: number;
  family_id: string;
  baby_id: string;
  record_type: OfflineRecordType;
  operation: SyncOperation;
  record_id: string;
  payload: string;
  created_at: string;
  familyId: string;
  babyId: string;
  recordType: OfflineRecordType;
  recordId: string;
  createdAt: string;
};

type QueueInput = {
  familyId: string;
  babyId: string;
  recordType: OfflineRecordType;
  operation: SyncOperation;
  recordId: string;
  payload: unknown;
};

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
let initializationPromise: Promise<SQLite.SQLiteDatabase> | null = null;

// Serialize every operation using this database connection.
let operationQueue: Promise<unknown> = Promise.resolve();

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = operationQueue.then(operation, operation);

  operationQueue = result.then(
    () => undefined,
    () => undefined,
  );

  return result;
}

async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync('bubilo-offline.db').catch(
      (error) => {
        databasePromise = null;
        initializationPromise = null;
        throw error;
      },
    );
  }

  const db = await databasePromise;

  // Run schema initialization only once per app session.
  if (!initializationPromise) {
    initializationPromise = (async () => {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;

        CREATE TABLE IF NOT EXISTS cached_babies (
          id TEXT PRIMARY KEY NOT NULL,
          family_id TEXT NOT NULL,
          data TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_cached_babies_family
        ON cached_babies(family_id);

        CREATE TABLE IF NOT EXISTS offline_records (
          id TEXT PRIMARY KEY NOT NULL,
          family_id TEXT NOT NULL,
          baby_id TEXT NOT NULL,
          record_type TEXT NOT NULL,
          data TEXT NOT NULL,
          sync_status TEXT NOT NULL DEFAULT 'synced',
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_offline_records_baby
        ON offline_records(family_id, baby_id, record_type);

        CREATE TABLE IF NOT EXISTS sync_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          family_id TEXT NOT NULL,
          baby_id TEXT NOT NULL,
          record_type TEXT NOT NULL,
          operation TEXT NOT NULL,
          record_id TEXT NOT NULL,
          payload TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_sync_queue_order
        ON sync_queue(id);

        CREATE INDEX IF NOT EXISTS idx_sync_queue_family
        ON sync_queue(family_id, id);
      `);

      return db;
    })().catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  return initializationPromise;
}

function parsePayload(value: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value);

    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
    ) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Invalid stored payload is treated as an empty object.
  }

  return {};
}

function mergePayloads(
  previous: unknown,
  updates: unknown,
): Record<string, unknown> {
  const previousObject =
    previous &&
    typeof previous === 'object' &&
    !Array.isArray(previous)
      ? (previous as Record<string, unknown>)
      : {};

  const updateObject =
    updates &&
    typeof updates === 'object' &&
    !Array.isArray(updates)
      ? (updates as Record<string, unknown>)
      : {};

  return {
    ...previousObject,
    ...updateObject,
  };
}

export async function initializeOfflineDatabase(): Promise<void> {
  await serialize(async () => {
    await getDatabase();
  });
}

export async function cacheBabies(
  babies: Array<{
    id: string;
    familyId: string;
    [key: string]: unknown;
  }>,
): Promise<void> {
  await serialize(async () => {
    const db = await getDatabase();
    const now = new Date().toISOString();

    await db.withExclusiveTransactionAsync(async (txn) => {
      for (const baby of babies) {
        await txn.runAsync(
          `INSERT INTO cached_babies
            (id, family_id, data, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             family_id = excluded.family_id,
             data = excluded.data,
             updated_at = excluded.updated_at`,
          baby.id,
          baby.familyId,
          JSON.stringify(baby),
          now,
        );
      }
    });
  });
}

export async function getCachedBabies(
  familyId: string,
): Promise<Array<Record<string, unknown>>> {
  if (!familyId) {
    throw new Error('Family ID is required to read cached babies.');
  }

  return serialize(async () => {
    const db = await getDatabase();

    const rows = await db.getAllAsync<{ data: string }>(
      `SELECT data FROM cached_babies
       WHERE family_id = ?
       ORDER BY updated_at DESC`,
      familyId,
    );

    return rows.map(
      (row) => JSON.parse(row.data) as Record<string, unknown>,
    );
  });
}

export async function getCachedBabyFamilyId(
  babyId: string,
): Promise<string | null> {
  return serialize(async () => {
    const db = await getDatabase();

    const row = await db.getFirstAsync<{ family_id: string }>(
      `SELECT family_id
       FROM cached_babies
       WHERE id = ?`,
      babyId,
    );

    return row?.family_id ?? null;
  });
}

export async function saveOfflineRecord<T extends OfflineRecord>(
  familyId: string,
  recordType: OfflineRecordType,
  record: T,
  syncStatus: 'pending' | 'synced' = 'synced',
): Promise<void> {
  if (!familyId || !record.id || !record.babyId) {
    throw new Error('Invalid offline record information.');
  }

  await serialize(async () => {
    const db = await getDatabase();

    await db.runAsync(
      `INSERT INTO offline_records
        (id, family_id, baby_id, record_type, data, sync_status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         family_id = excluded.family_id,
         baby_id = excluded.baby_id,
         record_type = excluded.record_type,
         data = excluded.data,
         sync_status = excluded.sync_status,
         updated_at = excluded.updated_at`,
      record.id,
      familyId,
      record.babyId,
      recordType,
      JSON.stringify(record),
      syncStatus,
      new Date().toISOString(),
    );
  });
}

export async function getOfflineRecords<T>(
  familyId: string,
  babyId: string,
  recordType: OfflineRecordType,
): Promise<T[]> {
  if (!familyId || !babyId) {
    throw new Error('Family ID and baby ID are required.');
  }

  return serialize(async () => {
    const db = await getDatabase();

    const rows = await db.getAllAsync<{ data: string }>(
      `SELECT data FROM offline_records
       WHERE family_id = ?
         AND baby_id = ?
         AND record_type = ?
       ORDER BY updated_at DESC`,
      familyId,
      babyId,
      recordType,
    );

    return rows.map((row) => JSON.parse(row.data) as T);
  });
}

export async function removeOfflineRecord(
  recordId: string,
): Promise<void> {
  await serialize(async () => {
    const db = await getDatabase();

    await db.runAsync(
      `DELETE FROM offline_records WHERE id = ?`,
      recordId,
    );
  });
}

export async function enqueueSync(
  input: QueueInput,
): Promise<void> {
  if (!input.familyId || !input.babyId || !input.recordId) {
    throw new Error('Invalid sync queue information.');
  }

  await serialize(async () => {
    const db = await getDatabase();
    const now = new Date().toISOString();

    await db.withExclusiveTransactionAsync(async (txn) => {
      const existingCreate = await txn.getFirstAsync<{
        id: number;
        payload: string;
      }>(
        `SELECT id, payload
         FROM sync_queue
         WHERE family_id = ?
           AND baby_id = ?
           AND record_type = ?
           AND record_id = ?
           AND operation = 'create'
         ORDER BY id ASC
         LIMIT 1`,
        input.familyId,
        input.babyId,
        input.recordType,
        input.recordId,
      );

      if (input.operation === 'update' && existingCreate) {
        const mergedPayload = mergePayloads(
          parsePayload(existingCreate.payload),
          input.payload,
        );

        await txn.runAsync(
          `UPDATE sync_queue SET payload = ? WHERE id = ?`,
          JSON.stringify(mergedPayload),
          existingCreate.id,
        );

        return;
      }

      if (input.operation === 'delete' && existingCreate) {
        await txn.runAsync(
          `DELETE FROM sync_queue
           WHERE family_id = ?
             AND baby_id = ?
             AND record_type = ?
             AND record_id = ?`,
          input.familyId,
          input.babyId,
          input.recordType,
          input.recordId,
        );

        await txn.runAsync(
          `DELETE FROM offline_records WHERE id = ?`,
          input.recordId,
        );

        return;
      }

      if (input.operation === 'update') {
        const existingUpdate = await txn.getFirstAsync<{
          id: number;
          payload: string;
        }>(
          `SELECT id, payload
           FROM sync_queue
           WHERE family_id = ?
             AND baby_id = ?
             AND record_type = ?
             AND record_id = ?
             AND operation = 'update'
           ORDER BY id ASC
           LIMIT 1`,
          input.familyId,
          input.babyId,
          input.recordType,
          input.recordId,
        );

        if (existingUpdate) {
          const mergedPayload = mergePayloads(
            parsePayload(existingUpdate.payload),
            input.payload,
          );

          await txn.runAsync(
            `UPDATE sync_queue SET payload = ? WHERE id = ?`,
            JSON.stringify(mergedPayload),
            existingUpdate.id,
          );

          return;
        }
      }

      if (input.operation === 'delete') {
        await txn.runAsync(
          `DELETE FROM sync_queue
           WHERE family_id = ?
             AND baby_id = ?
             AND record_type = ?
             AND record_id = ?
             AND operation = 'update'`,
          input.familyId,
          input.babyId,
          input.recordType,
          input.recordId,
        );
      }

      const existingOperation = await txn.getFirstAsync<{
        id: number;
      }>(
        `SELECT id
         FROM sync_queue
         WHERE family_id = ?
           AND baby_id = ?
           AND record_type = ?
           AND record_id = ?
           AND operation = ?
         LIMIT 1`,
        input.familyId,
        input.babyId,
        input.recordType,
        input.recordId,
        input.operation,
      );

      if (existingOperation) {
        await txn.runAsync(
          `UPDATE sync_queue SET payload = ? WHERE id = ?`,
          JSON.stringify(input.payload),
          existingOperation.id,
        );

        return;
      }

      await txn.runAsync(
        `INSERT INTO sync_queue
          (family_id, baby_id, record_type, operation,
           record_id, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        input.familyId,
        input.babyId,
        input.recordType,
        input.operation,
        input.recordId,
        JSON.stringify(input.payload),
        now,
      );
    });
  });
}

export async function getPendingSyncItems(
  familyId: string,
): Promise<SyncQueueItem[]> {
  if (!familyId) {
    throw new Error('Family ID is required for sync queue access.');
  }

  return serialize(async () => {
    const db = await getDatabase();

    const rows = await db.getAllAsync<{
      id: number;
      family_id: string;
      baby_id: string;
      record_type: OfflineRecordType;
      operation: SyncOperation;
      record_id: string;
      payload: string;
      created_at: string;
    }>(
      `SELECT *
       FROM sync_queue
       WHERE family_id = ?
       ORDER BY id ASC`,
      familyId,
    );

    return rows.map((row) => ({
      ...row,
      familyId: row.family_id,
      babyId: row.baby_id,
      recordType: row.record_type,
      recordId: row.record_id,
      createdAt: row.created_at,
    }));
  });
}

export async function removeSyncItem(id: number): Promise<void> {
  await serialize(async () => {
    const db = await getDatabase();

    await db.runAsync(
      `DELETE FROM sync_queue WHERE id = ?`,
      id,
    );
  });
}

export async function getPendingSyncCount(
  familyId: string,
): Promise<number> {
  if (!familyId) {
    throw new Error('Family ID is required.');
  }

  return serialize(async () => {
    const db = await getDatabase();

    const result = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count
       FROM sync_queue
       WHERE family_id = ?`,
      familyId,
    );

    return result?.count ?? 0;
  });
}
