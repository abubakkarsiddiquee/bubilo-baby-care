
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { BabyModel } from '../models/baby.model.js';
import { CareEventModel } from '../models/care-event.model.js';

async function main() {
  await mongoose.connect(env.MONGODB_URI);

  const invalidBabyId =
    '550e8400-e29b-41d4-a716-446655440000';

  const events = await CareEventModel.find({
    babyId: invalidBabyId,
  }).lean();

  const babies = await BabyModel.find({})
    .select('_id name dateOfBirth familyId')
    .lean();

  const db = mongoose.connection.db;

  if (!db) {
    throw new Error('Database connection unavailable.');
  }

  const families = await db
    .collection('families')
    .find({})
    .toArray();

  console.log('\nINVALID CARE EVENTS:');
  console.dir(events, { depth: null });

  console.log('\nFAMILIES:');
  console.dir(
    families.map((family) => ({
      id: family._id.toString(),
      name: family.name,
      createdBy: family.createdBy,
    })),
    { depth: null },
  );

  console.log('\nBABIES:');
  console.dir(
    babies.map((baby) => ({
      id: baby._id.toString(),
      name: baby.name,
      familyId: baby.familyId,
    })),
    { depth: null },
  );

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
