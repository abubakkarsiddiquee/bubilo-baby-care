
import type { RequestHandler } from 'express';

import {
  createBabySchema,
  idSchema,
  updateBabySchema,
} from '@bubilo/shared';

import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';

import {
  archiveBaby,
  createBaby,
  getBabiesByFamily,
  getBabyById,
  updateBaby,
} from '../services/baby.service.js';

function serializeBaby(baby: any) {
  const data = baby.toObject();

  return {
    id: data._id.toString(),
    familyId: data.familyId.toString(),
    name: data.name,
    dateOfBirth: data.dateOfBirth.toISOString(),
    gender: data.gender,
    birthWeight: data.birthWeight,
    currentWeight: data.currentWeight,
    photoUrl: data.photoUrl,
    notes: data.notes,
    createdAt: data.createdAt.toISOString(),
    updatedAt: data.updatedAt.toISOString(),
    ...(data.archivedAt
      ? { archivedAt: data.archivedAt.toISOString() }
      : {}),
  };
}

function getFamilyId(req: Parameters<RequestHandler>[0]): string | null {
  const familyId = (req as AuthenticatedRequest).familyId;
  return familyId ?? null;
}

function sendFamilyError(res: Parameters<RequestHandler>[1]) {
  return res.status(403).json({
    success: false,
    error: {
      code: 'FAMILY_MEMBERSHIP_REQUIRED',
      message: 'An active family membership is required.',
    },
  });
}

// Create a baby profile.
export const createBabyController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);

  if (!familyId) {
    sendFamilyError(res);
    return;
  }

  const result = createBabySchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby profile.',
        details: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  try {
    const baby = await createBaby(familyId, result.data);

    res.status(201).json({
      success: true,
      message: 'Baby profile created successfully.',
      data: {
        id: baby._id.toString(),
        familyId: baby.familyId.toString(),
        name: baby.name,
        dateOfBirth: baby.dateOfBirth.toISOString(),
        gender: baby.gender,
        birthWeight: baby.birthWeight,
        currentWeight: baby.currentWeight,
        photoUrl: baby.photoUrl,
        notes: baby.notes,
        createdAt: baby.createdAt.toISOString(),
        updatedAt: baby.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get all babies belonging to the authenticated user's family.
export const getBabiesController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);

  if (!familyId) {
    sendFamilyError(res);
    return;
  }

  try {
    const babies = await getBabiesByFamily(familyId);

    res.status(200).json({
      success: true,
      count: babies.length,
      data: babies.map(serializeBaby),
    });
  } catch (error) {
    next(error);
  }
};

// Get a single baby profile.
export const getBabyByIdController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);

  if (!familyId) {
    sendFamilyError(res);
    return;
  }

  const babyIdResult = idSchema.safeParse(req.params.babyId);

  if (!babyIdResult.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID.',
      },
    });
    return;
  }

  try {
    const baby = await getBabyById(
      familyId,
      babyIdResult.data,
    );

    if (!baby) {
      res.status(404).json({
        success: false,
        error: {
          code: 'BABY_NOT_FOUND',
          message: 'Baby profile not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: serializeBaby(baby),
    });
  } catch (error) {
    next(error);
  }
};

// Update a baby profile.
export const updateBabyController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);

  if (!familyId) {
    sendFamilyError(res);
    return;
  }

  const babyIdResult = idSchema.safeParse(req.params.babyId);
  const result = updateBabySchema.safeParse(req.body);

  if (!babyIdResult.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID.',
      },
    });
    return;
  }

  if (!result.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby profile update.',
        details: result.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  try {
    const baby = await updateBaby(
      familyId,
      babyIdResult.data,
      result.data,
    );

    if (!baby) {
      res.status(404).json({
        success: false,
        error: {
          code: 'BABY_NOT_FOUND',
          message: 'Baby profile not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Baby profile updated successfully.',
      data: serializeBaby(baby),
    });
  } catch (error) {
    next(error);
  }
};

// Archive a baby profile.
export const archiveBabyController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const familyId = getFamilyId(req);

  if (!familyId) {
    sendFamilyError(res);
    return;
  }

  const babyIdResult = idSchema.safeParse(req.params.babyId);

  if (!babyIdResult.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid baby ID.',
      },
    });
    return;
  }

  try {
    const baby = await archiveBaby(
      familyId,
      babyIdResult.data,
    );

    if (!baby) {
      res.status(404).json({
        success: false,
        error: {
          code: 'BABY_NOT_FOUND',
          message: 'Baby profile not found.',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Baby profile archived successfully.',
      data: {
        id: baby.id,
        name: baby.name,
        archivedAt: baby.archivedAt?.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
};
