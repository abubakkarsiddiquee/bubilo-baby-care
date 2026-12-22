
import { apiRequest } from '@/lib/api/client';

import {
  cacheBabies,
} from '@/lib/offline/offline-database';

import type {
  BabyProfile,
  CreateBabyInput,
} from './baby-types';

type ApiResponse<T> = {
  success: boolean;
  data: T;
  count?: number;
};

type RawBaby = Record<string, unknown>;

export type UpdateBabyInput = Partial<CreateBabyInput>;

export type ArchiveBabyResult = {
  id: string;
  name: string;
  archivedAt?: string;
};

function getObjectId(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }

  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;

    if (typeof object.$oid === 'string') {
      return object.$oid;
    }

    if (
      typeof object.toString === 'function' &&
      object.toString !== Object.prototype.toString
    ) {
      return String(object.toString());
    }
  }

  return '';
}

function unwrapBaby(value: unknown): RawBaby {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid baby profile received from server.');
  }

  const object = value as RawBaby;

  if (object.baby && typeof object.baby === 'object') {
    return unwrapBaby(object.baby);
  }

  if (object.profile && typeof object.profile === 'object') {
    return unwrapBaby(object.profile);
  }

  return object;
}

function normalizeBaby(value: unknown): BabyProfile {
  const baby = unwrapBaby(value);
  const id = getObjectId(baby.id ?? baby._id);

  if (!id || id === '[object Object]') {
    console.error('Invalid baby profile response:', baby);
    throw new Error('Baby profile was received without a valid ID.');
  }

  return {
    ...baby,
    id,
  } as unknown as BabyProfile;
}

async function cacheBabyProfiles(
  babies: BabyProfile[],
): Promise<void> {
  const validBabies = babies.filter(
    (baby) =>
      typeof baby.id === 'string' &&
      typeof baby.familyId === 'string' &&
      baby.familyId.length > 0,
  );

  if (validBabies.length === 0) {
    return;
  }

  await cacheBabies(
    validBabies as Array<
      BabyProfile & {
        id: string;
        familyId: string;
        [key: string]: unknown;
      }
    >,
  );
}

export async function getBabies(
  accessToken: string,
): Promise<BabyProfile[]> {
  const response = await apiRequest<ApiResponse<unknown>>(
    '/babies',
    { method: 'GET' },
    accessToken,
  );

  if (!response.success || !Array.isArray(response.data)) {
    throw new Error('Unable to load baby profiles.');
  }

  const babies = response.data.map(normalizeBaby);

  await cacheBabyProfiles(babies);

  return babies;
}

export async function getBabyById(
  babyId: string,
  accessToken: string,
): Promise<BabyProfile> {
  const response = await apiRequest<ApiResponse<unknown>>(
    `/babies/${encodeURIComponent(babyId)}`,
    { method: 'GET' },
    accessToken,
  );

  if (!response.success || !response.data) {
    throw new Error('Unable to load baby profile.');
  }

  const baby = normalizeBaby(response.data);

  await cacheBabyProfiles([baby]);

  return baby;
}

export async function createBaby(
  input: CreateBabyInput,
  accessToken: string,
): Promise<BabyProfile> {
  const response = await apiRequest<ApiResponse<unknown>>(
    '/babies',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    accessToken,
  );

  if (!response.success || !response.data) {
    throw new Error('Unable to create baby profile.');
  }

  try {
    const baby = normalizeBaby(response.data);

    await cacheBabyProfiles([baby]);

    return baby;
  } catch {
    const babies = await getBabies(accessToken);

    const createdBaby = babies.find(
      (baby) =>
        baby.name.trim().toLowerCase() ===
          input.name.trim().toLowerCase() &&
        new Date(baby.dateOfBirth).getTime() ===
          new Date(input.dateOfBirth).getTime() &&
        baby.gender === input.gender &&
        Number(baby.birthWeight) === Number(input.birthWeight),
    );

    if (createdBaby) {
      return createdBaby;
    }

    throw new Error(
      'Baby profile could not be confirmed. Please refresh your baby list before trying again.',
    );
  }
}

export async function updateBaby(
  babyId: string,
  input: UpdateBabyInput,
  accessToken: string,
): Promise<BabyProfile> {
  const response = await apiRequest<ApiResponse<unknown>>(
    `/babies/${encodeURIComponent(babyId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
    accessToken,
  );

  if (!response.success || !response.data) {
    throw new Error('Unable to update baby profile.');
  }

  const baby = normalizeBaby(response.data);

  await cacheBabyProfiles([baby]);

  return baby;
}

export async function archiveBaby(
  babyId: string,
  accessToken: string,
): Promise<ArchiveBabyResult> {
  const response = await apiRequest<ApiResponse<ArchiveBabyResult>>(
    `/babies/${encodeURIComponent(babyId)}`,
    { method: 'DELETE' },
    accessToken,
  );

  if (!response.success || !response.data) {
    throw new Error('Unable to archive baby profile.');
  }

  return response.data;
}
