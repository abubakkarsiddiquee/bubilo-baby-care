import type { RequestHandler } from 'express';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';

import { FamilyMemberModel } from '../models/family-member.model.js';
import { UserModel } from '../models/user.model.js';

import { sendFamilyInvitationEmail } from '../services/email.service.js';

import {
  acceptFamilyInvitation,
  acceptFamilyInvitationById,
  createFamilyInvitation,
  listFamilySharing,
  listPendingInvitationsForEmail,
  rejectFamilyInvitation,
  rejectFamilyInvitationById,
  removeFamilyMember,
  revokeFamilyInvitation,
} from '../services/family-sharing.service.js';

function auth(req: Parameters<RequestHandler>[0]) {
  return req as AuthenticatedRequest;
}

function errorResponse(
  res: Parameters<RequestHandler>[1],
  error: unknown,
) {
  const internalCode =
    error instanceof Error ? error.message : 'UNKNOWN_ERROR';

  const known: Record<string, [number, string]> = {
    CANNOT_INVITE_SELF: [
      400,
      'You cannot invite your own email address.',
    ],

    ALREADY_FAMILY_MEMBER: [
      409,
      'This user is already a family member.',
    ],

    INVITATION_ALREADY_PENDING: [
      409,
      'An active invitation already exists.',
    ],

    INVITATION_INVALID_OR_EXPIRED: [
      400,
      'Invitation is invalid, expired, or unavailable.',
    ],

    FAMILY_CONFLICT_HAS_BABY_DATA: [
      409,
      'This account already belongs to a family with baby data. Existing data was not moved.',
    ],

    MEMBERSHIP_CHANGED_RETRY: [
      409,
      'Membership changed. Please retry.',
    ],

    EMAIL_DELIVERY_FAILED: [
      502,
      'Invitation email could not be delivered.',
    ],

    INVITER_NOT_FOUND: [
      404,
      'Inviting account was not found.',
    ],
  };

  const knownError = known[internalCode];

  if (!knownError) {
    console.error(
      `[FAMILY API ERROR] ${
        error instanceof Error ? error.name : 'UnknownError'
      }`,
    );
  }

  const [status, message] = knownError ?? [
    500,
    'Unable to complete the family operation.',
  ];

  res.status(status).json({
    success: false,
    error: {
      code: knownError ? internalCode : 'INTERNAL_SERVER_ERROR',
      message,
    },
  });
}

async function requireOwner(
  req: Parameters<RequestHandler>[0],
  res: Parameters<RequestHandler>[1],
) {
  const request = auth(req);

  if (!request.user?.userId || !request.familyId) {
    res.status(403).json({
      success: false,
      error: {
        code: 'FAMILY_MEMBERSHIP_REQUIRED',
        message: 'Active family membership is required.',
      },
    });

    return false;
  }

  const membership = await FamilyMemberModel.findOne({
    familyId: request.familyId,
    userId: request.user.userId,
    status: 'active',
    role: 'owner',
  })
    .lean()
    .exec();

  if (!membership) {
    res.status(403).json({
      success: false,
      error: {
        code: 'FAMILY_OWNER_REQUIRED',
        message: 'Only the family owner can perform this action.',
      },
    });

    return false;
  }

  return true;
}

// Get current family members and outgoing invitations.
export const getFamilySharingController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const request = auth(req);

    if (!request.familyId) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FAMILY_MEMBERSHIP_REQUIRED',
          message: 'Active family membership is required.',
        },
      });

      return;
    }

    const data = await listFamilySharing(request.familyId);

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

// Get invitations sent to the currently authenticated user's email.
export const getMyFamilyInvitationsController: RequestHandler = async (
  req,
  res,
) => {
  try {
    const request = auth(req);

    if (!request.user?.email) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.',
        },
      });

      return;
    }

    const invitations = await listPendingInvitationsForEmail(
      request.user.email,
    );

    res.json({
      success: true,
      data: {
        invitations,
      },
    });
  } catch (error) {
    errorResponse(res, error);
  }
};

// Create and email a family invitation.
export const createFamilyInvitationController: RequestHandler = async (
  req,
  res,
) => {
  try {
    if (!(await requireOwner(req, res))) {
      return;
    }

    const request = auth(req);

    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 320
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'A valid email address is required.',
        },
      });

      return;
    }

    const result = await createFamilyInvitation(
      request.familyId!,
      request.user!.userId,
      email,
    );

    const inviter = await UserModel.findById(request.user!.userId)
      .select('name')
      .lean()
      .exec();

    try {
      await sendFamilyInvitationEmail(
        email,
        inviter?.name ?? result.inviterName,
        result.token,
      );
    } catch (error) {
      await result.invitation.deleteOne();
      throw error;
    }

    res.status(201).json({
      success: true,
      message: 'Invitation sent.',
      data: {
        id: result.invitation._id.toString(),
        email,
        expiresAt: result.invitation.expiresAt.toISOString(),
      },
    });
  } catch (error) {
    errorResponse(res, error);
  }
};

// Accept invitation using the existing deep-link token.
export const acceptFamilyInvitationController: RequestHandler = async (
  req,
  res,
) => {
  try {
    const request = auth(req);

    const token =
      typeof req.body?.token === 'string'
        ? req.body.token.trim()
        : '';

    if (
      !request.user ||
      token.length < 32 ||
      token.length > 256
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'A valid invitation token is required.',
        },
      });

      return;
    }

    const data = await acceptFamilyInvitation(
      request.user.userId,
      request.user.email,
      token,
    );

    res.json({
      success: true,
      message: 'Family invitation accepted.',
      data,
    });
  } catch (error) {
    errorResponse(res, error);
  }
};

// Accept invitation from the Family tab using invitation ID.
export const acceptFamilyInvitationByIdController: RequestHandler = async (
  req,
  res,
) => {
  try {
    const request = auth(req);

    const invitationId =
      typeof req.body?.invitationId === 'string'
        ? req.body.invitationId.trim()
        : '';

    if (
      !request.user?.userId ||
      !/^[a-f\d]{24}$/i.test(invitationId)
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'A valid invitation ID is required.',
        },
      });

      return;
    }

    const data = await acceptFamilyInvitationById(
      request.user.userId,
      request.user.email,
      invitationId,
    );

    res.json({
      success: true,
      message: 'Family invitation accepted.',
      data,
    });
  } catch (error) {
    errorResponse(res, error);
  }
};

// Reject invitation using the existing deep-link token.
export const rejectFamilyInvitationController: RequestHandler = async (
  req,
  res,
) => {
  try {
    const request = auth(req);

    const token =
      typeof req.body?.token === 'string'
        ? req.body.token.trim()
        : '';

    if (
      !request.user ||
      token.length < 32 ||
      token.length > 256
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'A valid invitation token is required.',
        },
      });

      return;
    }

    const rejected = await rejectFamilyInvitation(
      request.user.email,
      token,
    );

    if (!rejected) {
      res.status(404).json({
        success: false,
        error: {
          code: 'INVITATION_NOT_FOUND',
          message: 'Invitation was not found or is no longer active.',
        },
      });

      return;
    }

    res.json({
      success: true,
      message: 'Invitation rejected.',
    });
  } catch (error) {
    errorResponse(res, error);
  }
};

// Reject invitation from the Family tab using invitation ID.
export const rejectFamilyInvitationByIdController: RequestHandler = async (
  req,
  res,
) => {
  try {
    const request = auth(req);

    const invitationId =
      typeof req.body?.invitationId === 'string'
        ? req.body.invitationId.trim()
        : '';

    if (
      !request.user?.email ||
      !/^[a-f\d]{24}$/i.test(invitationId)
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'A valid invitation ID is required.',
        },
      });

      return;
    }

    const rejected = await rejectFamilyInvitationById(
      request.user.email,
      invitationId,
    );

    if (!rejected) {
      res.status(404).json({
        success: false,
        error: {
          code: 'INVITATION_NOT_FOUND',
          message: 'Invitation was not found or is no longer active.',
        },
      });

      return;
    }

    res.json({
      success: true,
      message: 'Family invitation declined.',
    });
  } catch (error) {
    errorResponse(res, error);
  }
};

// Revoke an outgoing invitation.
export const revokeFamilyInvitationController: RequestHandler = async (
  req,
  res,
) => {
  try {
    if (!(await requireOwner(req, res))) {
      return;
    }

    const request = auth(req);

    const revoked = await revokeFamilyInvitation(
      request.familyId!,
      String(req.params.invitationId),
    );

    if (!revoked) {
      res.status(404).json({
        success: false,
        error: {
          code: 'INVITATION_NOT_FOUND',
          message: 'Active invitation was not found.',
        },
      });

      return;
    }

    res.json({
      success: true,
      message: 'Invitation revoked.',
    });
  } catch (error) {
    errorResponse(res, error);
  }
};

// Remove a family member.
export const removeFamilyMemberController: RequestHandler = async (
  req,
  res,
) => {
  try {
    if (!(await requireOwner(req, res))) {
      return;
    }

    const request = auth(req);

    const result = await removeFamilyMember(
      request.familyId!,
      String(req.params.userId),
      request.user!.userId,
    );

    if (result === 'OWNER_PROTECTED') {
      res.status(403).json({
        success: false,
        error: {
          code: 'OWNER_PROTECTED',
          message: 'The family owner cannot be removed.',
        },
      });

      return;
    }

    if (result === 'NOT_FOUND') {
      res.status(404).json({
        success: false,
        error: {
          code: 'MEMBER_NOT_FOUND',
          message: 'Active family member was not found.',
        },
      });

      return;
    }

    res.json({
      success: true,
      message: 'Family member removed.',
    });
  } catch (error) {
    errorResponse(res, error);
  }
};