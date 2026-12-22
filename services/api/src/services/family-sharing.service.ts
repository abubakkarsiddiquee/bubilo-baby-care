import mongoose from 'mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { BabyModel } from '../models/baby.model.js';
import { FamilyInvitationModel } from '../models/family-invitation.model.js';
import { FamilyMemberModel } from '../models/family-member.model.js';
import { UserModel } from '../models/user.model.js';

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export async function createFamilyInvitation(
  familyId: string,
  invitedBy: string,
  email: string,
) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findById(invitedBy).select('email').lean().exec();

  if (!user) throw new Error('INVITER_NOT_FOUND');
  if (user.email.toLowerCase() === normalizedEmail) {
    throw new Error('CANNOT_INVITE_SELF');
  }

  const invitedUser = await UserModel.findOne({ email: normalizedEmail })
    .select('_id')
    .lean()
    .exec();

  if (invitedUser) {
    const membership = await FamilyMemberModel.findOne({
      userId: invitedUser._id,
      status: 'active',
    }).lean().exec();

    if (membership?.familyId.toString() === familyId) {
      throw new Error('ALREADY_FAMILY_MEMBER');
    }
  }

  const pending = await FamilyInvitationModel.findOne({
    familyId,
    email: normalizedEmail,
    acceptedAt: { $exists: false },
    rejectedAt: { $exists: false },
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).exec();

  if (pending) throw new Error('INVITATION_ALREADY_PENDING');

  const token = randomBytes(32).toString('hex');

  const invitation = await FamilyInvitationModel.create({
    familyId: new mongoose.Types.ObjectId(familyId),
    invitedBy: new mongoose.Types.ObjectId(invitedBy),
    email: normalizedEmail,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return { invitation, token, inviterName: user.email };
}

export async function listFamilySharing(familyId: string) {
  const [members, invitations] = await Promise.all([
    FamilyMemberModel.find({ familyId, status: 'active' })
      .populate('userId', 'name email picture')
      .sort({ joinedAt: 1 })
      .lean()
      .exec(),
    FamilyInvitationModel.find({
      familyId,
      acceptedAt: { $exists: false },
      rejectedAt: { $exists: false },
      revokedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    })
      .select('-tokenHash')
      .sort({ createdAt: -1 })
      .lean()
      .exec(),
  ]);

  return { members, invitations };
}

export async function listPendingInvitationsForEmail(email: string) {
  const invitations = await FamilyInvitationModel.find({
    email: email.trim().toLowerCase(),
    acceptedAt: { $exists: false },
    rejectedAt: { $exists: false },
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  })
    .populate('invitedBy', 'name email')
    .select('email invitedBy expiresAt createdAt')
    .sort({ createdAt: -1 })
    .lean()
    .exec();

  return invitations.map((invitation: any) => ({
    id: invitation._id.toString(),
    email: invitation.email,
    inviter: invitation.invitedBy
      ? {
          name: invitation.invitedBy.name ?? 'Bubilo family member',
          email: invitation.invitedBy.email ?? '',
        }
      : { name: 'Bubilo family member', email: '' },
    expiresAt: invitation.expiresAt,
    createdAt: invitation.createdAt,
  }));
}

async function acceptInvitationDocument(
  userId: string,
  invitation: Awaited<ReturnType<typeof FamilyInvitationModel.findOne>>,
) {
  if (!invitation) throw new Error('INVITATION_INVALID_OR_EXPIRED');

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const targetFamilyId = invitation.familyId;

  const existing = await FamilyMemberModel.findOne({
    userId: userObjectId,
  }).exec();

  if (existing?.status === 'active' && existing.familyId.equals(targetFamilyId)) {
    invitation.acceptedAt = new Date();
    await invitation.save();
    return { familyId: targetFamilyId.toString(), alreadyMember: true };
  }

  if (existing?.status === 'active') {
    const existingBaby = await BabyModel.exists({
      familyId: existing.familyId,
    }).exec();

    if (existingBaby) {
      throw new Error('FAMILY_CONFLICT_HAS_BABY_DATA');
    }

    const moved = await FamilyMemberModel.updateOne(
      {
        _id: existing._id,
        userId: userObjectId,
        familyId: existing.familyId,
        status: 'active',
      },
      {
        $set: {
          familyId: targetFamilyId,
          role: 'member',
          status: 'active',
          joinedAt: new Date(),
        },
      },
    ).exec();

    if (moved.modifiedCount !== 1) {
      throw new Error('MEMBERSHIP_CHANGED_RETRY');
    }
  } else if (existing) {
    existing.familyId = targetFamilyId;
    existing.role = 'member';
    existing.status = 'active';
    existing.joinedAt = new Date();
    await existing.save();
  } else {
    await FamilyMemberModel.create({
      familyId: targetFamilyId,
      userId: userObjectId,
      role: 'member',
      status: 'active',
      joinedAt: new Date(),
    });
  }

  invitation.acceptedAt = new Date();
  await invitation.save();

  return { familyId: targetFamilyId.toString(), alreadyMember: false };
}

export async function acceptFamilyInvitation(
  userId: string,
  email: string,
  token: string,
) {
  const invitation = await FamilyInvitationModel.findOne({
    tokenHash: hashToken(token),
    email: email.trim().toLowerCase(),
    acceptedAt: { $exists: false },
    rejectedAt: { $exists: false },
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).exec();

  return acceptInvitationDocument(userId, invitation);
}

export async function acceptFamilyInvitationById(
  userId: string,
  email: string,
  invitationId: string,
) {
  if (!mongoose.isValidObjectId(invitationId)) {
    throw new Error('INVITATION_INVALID_OR_EXPIRED');
  }

  const invitation = await FamilyInvitationModel.findOne({
    _id: invitationId,
    email: email.trim().toLowerCase(),
    acceptedAt: { $exists: false },
    rejectedAt: { $exists: false },
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).exec();

  return acceptInvitationDocument(userId, invitation);
}

export async function rejectFamilyInvitation(
  email: string,
  token: string,
) {
  const result = await FamilyInvitationModel.updateOne(
    {
      tokenHash: hashToken(token),
      email: email.trim().toLowerCase(),
      acceptedAt: { $exists: false },
      rejectedAt: { $exists: false },
      revokedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    },
    { $set: { rejectedAt: new Date() } },
  ).exec();

  return result.modifiedCount === 1;
}

export async function rejectFamilyInvitationById(
  email: string,
  invitationId: string,
) {
  if (!mongoose.isValidObjectId(invitationId)) return false;

  const result = await FamilyInvitationModel.updateOne(
    {
      _id: invitationId,
      email: email.trim().toLowerCase(),
      acceptedAt: { $exists: false },
      rejectedAt: { $exists: false },
      revokedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    },
    { $set: { rejectedAt: new Date() } },
  ).exec();

  return result.modifiedCount === 1;
}

export async function revokeFamilyInvitation(
  familyId: string,
  invitationId: string,
) {
  if (!mongoose.isValidObjectId(invitationId)) return false;

  const result = await FamilyInvitationModel.updateOne(
    {
      _id: invitationId,
      familyId,
      acceptedAt: { $exists: false },
      revokedAt: { $exists: false },
      rejectedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    },
    { $set: { revokedAt: new Date() } },
  ).exec();

  return result.modifiedCount === 1;
}

export async function removeFamilyMember(
  familyId: string,
  memberUserId: string,
  ownerUserId: string,
) {
  if (!mongoose.isValidObjectId(memberUserId)) return 'NOT_FOUND';

  const target = await FamilyMemberModel.findOne({
    familyId,
    userId: memberUserId,
    status: 'active',
  }).exec();

  if (!target) return 'NOT_FOUND';

  if (target.role === 'owner' || target.userId.toString() === ownerUserId) {
    return 'OWNER_PROTECTED';
  }

  target.status = 'removed';
  await target.save();

  return 'REMOVED';
}
