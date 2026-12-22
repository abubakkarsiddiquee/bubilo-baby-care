import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireFamily } from '../middlewares/family.middleware.js';
import {
  acceptFamilyInvitationByIdController,
  acceptFamilyInvitationController,
  createFamilyInvitationController,
  getFamilySharingController,
  getMyFamilyInvitationsController,
  rejectFamilyInvitationByIdController,
  rejectFamilyInvitationController,
  removeFamilyMemberController,
  revokeFamilyInvitationController,
} from '../controllers/family-sharing.controller.js';

export const familySharingRouter = Router();

familySharingRouter.use(requireAuth);

// These routes must work without an existing family membership.
familySharingRouter.get(
  '/invitations/incoming',
  getMyFamilyInvitationsController,
);

familySharingRouter.post(
  '/invitations/accept-by-id',
  acceptFamilyInvitationByIdController,
);

familySharingRouter.post(
  '/invitations/reject-by-id',
  rejectFamilyInvitationByIdController,
);

// Existing deep-link token endpoints.
familySharingRouter.post(
  '/invitations/accept',
  acceptFamilyInvitationController,
);

familySharingRouter.post(
  '/invitations/reject',
  rejectFamilyInvitationController,
);

// All routes below require active family membership.
familySharingRouter.use(requireFamily);

familySharingRouter.get('/', getFamilySharingController);
familySharingRouter.post('/invitations', createFamilyInvitationController);
familySharingRouter.delete(
  '/invitations/:invitationId',
  revokeFamilyInvitationController,
);
familySharingRouter.delete(
  '/members/:userId',
  removeFamilyMemberController,
);
