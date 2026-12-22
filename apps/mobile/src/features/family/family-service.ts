import { apiRequest } from '@/lib/api/client';

export type FamilyMember = {
  _id: string;
  role: 'owner' | 'member';
  joinedAt?: string;
  userId: {
    _id: string;
    name?: string;
    email?: string;
    picture?: string;
  } | string;
};

export type FamilyInvitation = {
  _id: string;
  email: string;
  expiresAt: string;
  createdAt?: string;
};

export type IncomingFamilyInvitation = {
  id: string;
  email: string;
  inviter: {
    name: string;
    email: string;
  };
  expiresAt: string;
  createdAt?: string;
};

export type FamilySharingData = {
  members: FamilyMember[];
  invitations: FamilyInvitation[];
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

export function getFamilySharing(accessToken: string) {
  return apiRequest<ApiEnvelope<FamilySharingData>>(
    '/family',
    {},
    accessToken,
  );
}

export function getIncomingFamilyInvitations(accessToken: string) {
  return apiRequest<
    ApiEnvelope<{ invitations: IncomingFamilyInvitation[] }>
  >(
    '/family/invitations/incoming',
    {},
    accessToken,
  );
}

export function sendFamilyInvitation(
  email: string,
  accessToken: string,
) {
  return apiRequest<
    ApiEnvelope<{ id: string; email: string; expiresAt: string }>
  >(
    '/family/invitations',
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    },
    accessToken,
  );
}

export function revokeFamilyInvitation(
  invitationId: string,
  accessToken: string,
) {
  return apiRequest<ApiEnvelope<undefined>>(
    `/family/invitations/${encodeURIComponent(invitationId)}`,
    { method: 'DELETE' },
    accessToken,
  );
}

export function removeFamilyMember(
  userId: string,
  accessToken: string,
) {
  return apiRequest<ApiEnvelope<undefined>>(
    `/family/members/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
    accessToken,
  );
}

export function acceptFamilyInvitation(token: string, accessToken: string) {
  return apiRequest<
    ApiEnvelope<{ familyId: string; alreadyMember: boolean }>
  >(
    '/family/invitations/accept',
    {
      method: 'POST',
      body: JSON.stringify({ token }),
    },
    accessToken,
  );
}

export function rejectFamilyInvitation(token: string, accessToken: string) {
  return apiRequest<ApiEnvelope<undefined>>(
    '/family/invitations/reject',
    {
      method: 'POST',
      body: JSON.stringify({ token }),
    },
    accessToken,
  );
}

export function acceptFamilyInvitationById(
  invitationId: string,
  accessToken: string,
) {
  return apiRequest<
    ApiEnvelope<{ familyId: string; alreadyMember: boolean }>
  >(
    '/family/invitations/accept-by-id',
    {
      method: 'POST',
      body: JSON.stringify({ invitationId }),
    },
    accessToken,
  );
}

export function rejectFamilyInvitationById(
  invitationId: string,
  accessToken: string,
) {
  return apiRequest<ApiEnvelope<undefined>>(
    '/family/invitations/reject-by-id',
    {
      method: 'POST',
      body: JSON.stringify({ invitationId }),
    },
    accessToken,
  );
}
