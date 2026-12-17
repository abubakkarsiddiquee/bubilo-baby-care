
import type { RequestHandler } from 'express';

import type { AuthenticatedRequest } from './auth.middleware.js';
import { getActiveFamilyMembership } from '../services/family.service.js';

export const requireFamily: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const authenticatedRequest = req as AuthenticatedRequest;
    const userId = authenticatedRequest.user?.userId;

    if (!userId) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.',
        },
      });
      return;
    }

    const membership = await getActiveFamilyMembership(userId);

    if (!membership) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FAMILY_MEMBERSHIP_REQUIRED',
          message: 'An active family membership is required.',
        },
      });
      return;
    }

    authenticatedRequest.familyId = membership.familyId.toString();

    next();
  } catch (error) {
    next(error);
  }
};
