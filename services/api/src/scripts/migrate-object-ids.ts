
import mongoose, { Types } from 'mongoose';
import { isDeepStrictEqual } from 'node:util';

import { env } from '../config/env.js';
import { FamilyModel } from '../models/family.model.js';
import { FamilyMemberModel } from '../models/family-member.model.js';
import { UserModel } from '../models/user.model.js';
import { BabyModel } from '../models/baby.model.js';
import { FeedingModel } from '../models/feeding.model.js';
import { CareEventModel } from '../models/care-event.model.js';

const MIGRATION_ID = 'objectid-standardization-v1';
const BACKUP_COLLECTION = 'bubilo_objectid_migration_backups';
const ORPHAN_COLLECTION = 'careevents_orphaned';

type Relation = {
  collectionName: string;
  field: string;
  referenceCollectionName: string;
};

type PlannedConversion = {
  collectionName: string;
  field: string;
  documentId: Types.ObjectId;
  oldValue: string;
};

type OrphanRecord = {
  collectionName: string;
  document: Record<string, any>;
};

type SourceDocument = {
  collectionName: string;
  document: Record<string, any>;
};

const relations: Relation[] = [
  {
    collectionName: FamilyModel.collection.collectionName,
    field: 'createdBy',
    referenceCollectionName: UserModel.collection.collectionName,
  },
  {
    collectionName: FamilyMemberModel.collection.collectionName,
    field: 'familyId',
    referenceCollectionName: FamilyModel.collection.collectionName,
  },
  {
    collectionName: FamilyMemberModel.collection.collectionName,
    field: 'userId',
    referenceCollectionName: UserModel.collection.collectionName,
  },
  {
    collectionName: BabyModel.collection.collectionName,
    field: 'familyId',
    referenceCollectionName: FamilyModel.collection.collectionName,
  },
  {
    collectionName: FeedingModel.collection.collectionName,
    field: 'babyId',
    referenceCollectionName: BabyModel.collection.collectionName,
  },
  {
    collectionName: CareEventModel.collection.collectionName,
    field: 'babyId',
    referenceCollectionName: BabyModel.collection.collectionName,
  },
];

function isObjectIdString(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-fA-F]{24}$/.test(value)
  );
}

function isLegacyUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function getDocumentKey(item: SourceDocument): string {
  return `${item.collectionName}/${String(item.document._id)}`;
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');

  console.log('\n====================================');
  console.log('BUBILO OBJECT ID MIGRATION');
  console.log('====================================');
  console.log(`Mode: ${apply ? 'APPLY' : 'DRY RUN'}`);
  console.log(`Migration: ${MIGRATION_ID}`);

  await mongoose.connect(env.MONGODB_URI);

  const db = mongoose.connection.db;

  if (!db) {
    throw new Error('MongoDB database connection unavailable.');
  }

  const conversions: PlannedConversion[] = [];
  const orphans: OrphanRecord[] = [];
  const allDocuments: SourceDocument[] = [];
  const errors: string[] = [];

  let totalDocuments = 0;

  const sourceCollectionNames = [
    ...new Set(relations.map((item) => item.collectionName)),
  ];

  // Read all source documents.
  for (const collectionName of sourceCollectionNames) {
    const documents = await db
      .collection(collectionName)
      .find({})
      .toArray();

    console.log(`\nCollection: ${collectionName}`);
    console.log(`Documents: ${documents.length}`);

    totalDocuments += documents.length;

    for (const document of documents) {
      if (!(document._id instanceof Types.ObjectId)) {
        errors.push(
          `Invalid document _id: ${collectionName}/${String(document._id)}`,
        );
        continue;
      }

      allDocuments.push({
        collectionName,
        document: document as Record<string, any>,
      });
    }
  }

  // Validate relationships.
  for (const relation of relations) {
    const collection = db.collection(relation.collectionName);
    const referenceCollection = db.collection(
      relation.referenceCollectionName,
    );

    const documents = await collection.find({}).toArray();
    const referenceIds = new Map<string, Types.ObjectId>();

    for (const document of documents) {
      const value = document[relation.field];

      // Only recognized legacy UUIDs in care events may be archived.
      if (
        relation.collectionName ===
          CareEventModel.collection.collectionName &&
        relation.field === 'babyId' &&
        isLegacyUuid(value)
      ) {
        orphans.push({
          collectionName: relation.collectionName,
          document: document as Record<string, any>,
        });

        continue;
      }

      if (value instanceof Types.ObjectId) {
        referenceIds.set(value.toString(), value);
        continue;
      }

      if (!isObjectIdString(value)) {
        errors.push(
          `Invalid ID: ${relation.collectionName}.${relation.field}, document ${String(document._id)}`,
        );
        continue;
      }

      if (!(document._id instanceof Types.ObjectId)) {
        errors.push(
          `Invalid source _id: ${relation.collectionName}/${String(document._id)}`,
        );
        continue;
      }

      const objectId = new Types.ObjectId(value);

      referenceIds.set(objectId.toString(), objectId);

      conversions.push({
        collectionName: relation.collectionName,
        field: relation.field,
        documentId: document._id,
        oldValue: value,
      });
    }

    const ids = [...referenceIds.values()];

    if (ids.length === 0) {
      continue;
    }

    const existingReferences = await referenceCollection
      .find(
        { _id: { $in: ids } },
        { projection: { _id: 1 } },
      )
      .toArray();

    const existingIds = new Set(
      existingReferences.map((item) => item._id.toString()),
    );

    for (const id of ids) {
      if (!existingIds.has(id.toString())) {
        errors.push(
          `Missing reference: ${relation.referenceCollectionName} ${id.toString()} referenced by ${relation.collectionName}.${relation.field}`,
        );
      }
    }
  }

  // Detect duplicate conversion plans.
  const conversionKeys = new Set<string>();

  for (const conversion of conversions) {
    const key = `${conversion.collectionName}/${conversion.documentId}/${conversion.field}`;

    if (conversionKeys.has(key)) {
      errors.push(`Duplicate conversion plan: ${key}`);
    }

    conversionKeys.add(key);
  }

  // Check existing orphan archives.
  const orphanCollection = db.collection(ORPHAN_COLLECTION);

  for (const orphan of orphans) {
    const existing = await orphanCollection.findOne({
      _id: orphan.document._id,
    });

    if (existing) {
      console.log(
        `Existing orphan archive found: ${String(orphan.document._id)}`,
      );
    }
  }

  console.log('\n====================================');
  console.log('VALIDATION REPORT');
  console.log('====================================');
  console.log(`Documents inspected: ${totalDocuments}`);
  console.log(`Valid source documents: ${allDocuments.length}`);
  console.log(`String IDs to convert: ${conversions.length}`);
  console.log(`Unresolved care events: ${orphans.length}`);
  console.log(`Validation errors: ${errors.length}`);

  for (const orphan of orphans) {
    console.log(
      `ORPHAN: ${String(orphan.document._id)} | ${String(orphan.document.eventType)} | ${String(orphan.document.babyId)}`,
    );
  }

  for (const error of errors) {
    console.error(`ERROR: ${error}`);
  }

  if (errors.length > 0) {
    throw new Error(
      'Migration blocked. Fix all validation errors before applying.',
    );
  }

  if (!apply) {
    console.log('\nDRY RUN PASSED.');
    console.log('No database changes were made.');
    console.log('Review the report before applying.');
    return;
  }

  console.log('\nStarting database transaction...');

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const backupCollection = db.collection(BACKUP_COLLECTION);
      const orphanArchive = db.collection(ORPHAN_COLLECTION);

      // Revalidate every source document inside the transaction.
      // Stop the API before running this migration.
      for (const item of allDocuments) {
        const current = await db
          .collection(item.collectionName)
          .findOne(
            { _id: item.document._id },
            { session },
          );

        if (!current || !isDeepStrictEqual(current, item.document)) {
          throw new Error(
            `Source document changed since validation: ${getDocumentKey(item)}`,
          );
        }
      }

      // Back up every source document.
      for (const item of allDocuments) {
        await backupCollection.updateOne(
          {
            migrationId: MIGRATION_ID,
            sourceCollection: item.collectionName,
            sourceId: item.document._id,
          },
          {
            $setOnInsert: {
              migrationId: MIGRATION_ID,
              sourceCollection: item.collectionName,
              sourceId: item.document._id,
              originalDocument: item.document,
              backedUpAt: new Date(),
            },
          },
          { upsert: true, session },
        );
      }

      // Verify every backup before modifying source documents.
      for (const item of allDocuments) {
        const backup = await backupCollection.findOne(
          {
            migrationId: MIGRATION_ID,
            sourceCollection: item.collectionName,
            sourceId: item.document._id,
          },
          { session },
        );

        if (
          !backup ||
          !isDeepStrictEqual(backup.originalDocument, item.document)
        ) {
          throw new Error(
            `Backup verification failed: ${getDocumentKey(item)}`,
          );
        }
      }

      // Archive unresolved care events.
      for (const orphan of orphans) {
        await orphanArchive.updateOne(
          { _id: orphan.document._id },
          {
            $setOnInsert: {
              ...orphan.document,
              migrationId: MIGRATION_ID,
              archivedAt: new Date(),
              archiveReason: 'Unresolved legacy babyId UUID',
            },
          },
          { upsert: true, session },
        );

        const archived = await orphanArchive.findOne(
          { _id: orphan.document._id },
          { session },
        );

        if (!archived) {
          throw new Error(
            `Orphan archive verification failed: ${String(orphan.document._id)}`,
          );
        }

        for (const [key, value] of Object.entries(orphan.document)) {
          if (!isDeepStrictEqual(archived[key], value)) {
            throw new Error(
              `Orphan archive data mismatch: ${String(orphan.document._id)}, field: ${key}`,
            );
          }
        }

        if (
          archived.migrationId !== MIGRATION_ID ||
          archived.archiveReason !== 'Unresolved legacy babyId UUID'
        ) {
          throw new Error(
            `Orphan archive metadata verification failed: ${String(orphan.document._id)}`,
          );
        }
      }

      // Convert valid string references to BSON ObjectId.
      for (const conversion of conversions) {
        const result = await db
          .collection(conversion.collectionName)
          .updateOne(
            {
              _id: conversion.documentId,
              [conversion.field]: conversion.oldValue,
            },
            {
              $set: {
                [conversion.field]: new Types.ObjectId(
                  conversion.oldValue,
                ),
              },
            },
            { session },
          );

        if (result.matchedCount !== 1 || result.modifiedCount !== 1) {
          throw new Error(
            `ObjectId conversion failed: ${conversion.collectionName}/${conversion.documentId}/${conversion.field}`,
          );
        }
      }

      // Remove orphan source records only after archive verification.
      for (const orphan of orphans) {
        const result = await db
          .collection(orphan.collectionName)
          .deleteOne(
            {
              _id: orphan.document._id,
              babyId: orphan.document.babyId,
            },
            { session },
          );

        if (result.deletedCount !== 1) {
          throw new Error(
            `Orphan source deletion failed: ${String(orphan.document._id)}`,
          );
        }
      }

      console.log('Transaction operations and verification completed.');
    });

    console.log('\n====================================');
    console.log('MIGRATION COMPLETED');
    console.log('====================================');
    console.log(`Converted relationships: ${conversions.length}`);
    console.log(`Archived orphan records: ${orphans.length}`);
    console.log(`Backup collection: ${BACKUP_COLLECTION}`);
    console.log(`Orphan collection: ${ORPHAN_COLLECTION}`);
  } finally {
    await session.endSession();
  }
}

main()
  .catch((error) => {
    console.error('\nMigration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
