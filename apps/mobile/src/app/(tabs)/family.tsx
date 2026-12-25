import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';

import { AppButton, AppCard, AppText } from '@/components/ui';
import {
  acceptFamilyInvitationById,
  getFamilySharing,
  getIncomingFamilyInvitations,
  rejectFamilyInvitationById,
  removeFamilyMember,
  revokeFamilyInvitation,
  sendFamilyInvitation,
  type FamilyMember,
  type FamilyInvitation,
  type IncomingFamilyInvitation,
} from '@/features/family/family-service';
import { getTokens } from '@/lib/storage/token-storage';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, spacing } from '@/theme';

function memberUser(member: FamilyMember) {
  return typeof member.userId === 'string'
    ? { id: member.userId, name: 'Family member', email: '' }
    : {
        id: member.userId._id,
        name: member.userId.name || 'Family member',
        email: member.userId.email || '',
      };
}

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? 'Unknown'
    : date.toLocaleDateString();
}

export default function FamilyScreen() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [invitations, setInvitations] = useState<FamilyInvitation[]>([]);
  const [incomingInvitations, setIncomingInvitations] = useState<
    IncomingFamilyInvitation[]
  >([]);

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = members.some(
    (member) =>
      member.role === 'owner' &&
      memberUser(member).email.toLowerCase() ===
        (user?.email ?? '').toLowerCase(),
  );

  const loadFamily = useCallback(async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else setLoading(true);

      setError(null);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Please sign in again.');
      }

      // Incoming invitations do not require an existing family membership.
      const incomingResponse = await getIncomingFamilyInvitations(
        tokens.accessToken,
      );

      setIncomingInvitations(
        incomingResponse.data.invitations ?? [],
      );

      // This endpoint requires active family membership.
      // An invited user may not have one yet, so handle it separately.
      try {
        const familyResponse = await getFamilySharing(
          tokens.accessToken,
        );

        setMembers(familyResponse.data.members ?? []);
        setInvitations(familyResponse.data.invitations ?? []);
      } catch {
        setMembers([]);
        setInvitations([]);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to load family information.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        void loadFamily();
      }
    }, [user, loadFamily]),
  );

  const runOwnerAction = async (
    action: (token: string) => Promise<unknown>,
  ) => {
    try {
      setWorking(true);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Please sign in again.');
      }

      await action(tokens.accessToken);
      await loadFamily(true);
    } catch (cause) {
      Alert.alert(
        'Family sharing',
        cause instanceof Error ? cause.message : 'Action failed.',
      );
    } finally {
      setWorking(false);
    }
  };

  const runIncomingAction = async (
    invitation: IncomingFamilyInvitation,
    action: (
      invitationId: string,
      token: string,
    ) => Promise<unknown>,
    successMessage: string,
  ) => {
    try {
      setWorking(true);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Please sign in again.');
      }

      await action(invitation.id, tokens.accessToken);
      await loadFamily(true);

      Alert.alert('Family sharing', successMessage);
    } catch (cause) {
      Alert.alert(
        'Family invitation',
        cause instanceof Error
          ? cause.message
          : 'Unable to process this invitation.',
      );
    } finally {
      setWorking(false);
    }
  };

  const confirmAccept = (invitation: IncomingFamilyInvitation) => {
    Alert.alert(
      'Accept family invitation?',
      `${invitation.inviter.name} invited you to join their Bubilo family. Your existing baby data will not be moved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept',
          onPress: () =>
            void runIncomingAction(
              invitation,
              acceptFamilyInvitationById,
              'You have joined the family successfully.',
            ),
        },
      ],
    );
  };

  const confirmDecline = (invitation: IncomingFamilyInvitation) => {
    Alert.alert(
      'Decline invitation?',
      `Decline the family invitation from ${invitation.inviter.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Decline',
          style: 'destructive',
          onPress: () =>
            void runIncomingAction(
              invitation,
              rejectFamilyInvitationById,
              'The invitation was declined.',
            ),
        },
      ],
    );
  };

  const onInvite = async () => {
    const normalized = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      Alert.alert('Invalid email', 'Enter a valid email address.');
      return;
    }

    await runOwnerAction(async (token) => {
      await sendFamilyInvitation(normalized, token);
      setEmail('');

      Alert.alert(
        'Invitation sent',
        `An invitation email was sent to ${normalized}.`,
      );
    });
  };

  const confirmRemove = (member: FamilyMember) => {
    const target = memberUser(member);

    Alert.alert(
      'Remove family member?',
      `Remove ${target.name} (${target.email}) from this family? Their account will not be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            void runOwnerAction((token) =>
              removeFamilyMember(target.id, token),
            ),
        },
      ],
    );
  };

  const confirmRevoke = (invitation: FamilyInvitation) => {
    Alert.alert(
      'Revoke invitation?',
      `Cancel the invitation sent to ${invitation.email}?`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: () =>
            void runOwnerAction((token) =>
              revokeFamilyInvitation(invitation._id, token),
            ),
        },
      ],
    );
  };

  if (authLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.center}>
        <AppText>Please sign in to view family sharing.</AppText>
        <AppButton
          title="Sign in"
          onPress={() => router.replace('/login')}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadFamily(true)}
        />
      }
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <AppText variant="heading" color="primary">
          Family Sharing
        </AppText>
        <AppText color="textSecondary">
          Share baby care records with trusted family members.
        </AppText>
      </View>

      {error ? (
        <AppCard style={styles.card}>
          <AppText color="danger">{error}</AppText>
          <AppButton
            title="Try again"
            variant="outline"
            onPress={() => void loadFamily()}
          />
        </AppCard>
      ) : null}

      {/* Incoming invitations */}
      <View style={styles.sectionHeading}>
        <AppText variant="title">Family invitations</AppText>
        <AppText color="textSecondary" variant="caption">
          {incomingInvitations.length} received
        </AppText>
      </View>

      {incomingInvitations.length === 0 ? (
        <AppCard style={styles.card}>
          <AppText color="textSecondary">
            You have no pending family invitations.
          </AppText>
        </AppCard>
      ) : (
        incomingInvitations.map((invitation) => (
          <AppCard
            key={invitation.id}
            style={styles.incomingCard}
          >
            <AppText variant="subtitle">
              {invitation.inviter.name}
            </AppText>

            <AppText color="textSecondary" variant="caption">
              {invitation.inviter.email}
            </AppText>

            <AppText>
              Invited you to join their family on Bubilo.
            </AppText>

            <AppText color="textSecondary" variant="caption">
              Expires {formatDate(invitation.expiresAt)}
            </AppText>

            <View style={styles.invitationActions}>
              <View style={styles.invitationButton}>
                <AppButton
                  title="Accept"
                  onPress={() => confirmAccept(invitation)}
                  disabled={working}
                />
              </View>

              <View style={styles.invitationButton}>
                <AppButton
                  title="Decline"
                  variant="outline"
                  onPress={() => confirmDecline(invitation)}
                  disabled={working}
                />
              </View>
            </View>
          </AppCard>
        ))
      )}

      {isOwner ? (
        <AppCard style={styles.card}>
          <AppText variant="subtitle">
            Invite a family member
          </AppText>

          <AppText color="textSecondary" variant="caption">
            They must sign in or create a Bubilo account using this email address.
          </AppText>

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            style={styles.input}
            editable={!working}
          />

          <AppButton
            title={working ? 'Please wait...' : 'Send invitation'}
            onPress={() => void onInvite()}
            disabled={working}
          />
        </AppCard>
      ) : null}

      {members.length > 0 ? (
        <>
          <View style={styles.sectionHeading}>
            <AppText variant="title">Family members</AppText>
            <AppText color="textSecondary" variant="caption">
              {members.length} active
            </AppText>
          </View>

          {members.map((member) => {
            const target = memberUser(member);
            const isSelf =
              target.email.toLowerCase() ===
              (user.email ?? '').toLowerCase();

            return (
              <AppCard
                key={member._id}
                style={styles.memberCard}
              >
                <View style={styles.memberAvatar}>
                  <AppText variant="subtitle" color="primary">
                    {target.name.charAt(0).toUpperCase()}
                  </AppText>
                </View>

                <View style={styles.memberInfo}>
                  <AppText variant="subtitle">
                    {target.name}{isSelf ? ' (You)' : ''}
                  </AppText>

                  <AppText color="textSecondary" variant="caption">
                    {target.email || 'Email unavailable'}
                  </AppText>

                  <AppText color="textSecondary" variant="caption">
                    {member.role === 'owner'
                      ? 'Family owner'
                      : 'Member'}
                  </AppText>
                </View>

                {isOwner && member.role !== 'owner' ? (
                  <Pressable
                    disabled={working}
                    onPress={() => confirmRemove(member)}
                    style={styles.action}
                  >
                    <AppText color="danger" variant="label">
                      Remove
                    </AppText>
                  </Pressable>
                ) : null}
              </AppCard>
            );
          })}
        </>
      ) : (
        <AppCard style={styles.card}>
          <AppText variant="subtitle">
            No active family membership
          </AppText>
          <AppText color="textSecondary">
            When you accept a family invitation, your shared family information will appear here.
          </AppText>
        </AppCard>
      )}

      {isOwner ? (
        <>
          <View style={styles.sectionHeading}>
            <AppText variant="title">Pending invitations</AppText>
            <AppText color="textSecondary" variant="caption">
              {invitations.length} pending
            </AppText>
          </View>

          {invitations.length === 0 ? (
            <AppCard style={styles.card}>
              <AppText color="textSecondary">
                No pending invitations.
              </AppText>
            </AppCard>
          ) : (
            invitations.map((invitation) => (
              <AppCard
                key={invitation._id}
                style={styles.invitationCard}
              >
                <View style={styles.memberInfo}>
                  <AppText variant="subtitle">
                    {invitation.email}
                  </AppText>

                  <AppText color="textSecondary" variant="caption">
                    Expires {formatDate(invitation.expiresAt)}
                  </AppText>
                </View>

                <Pressable
                  disabled={working}
                  onPress={() => confirmRevoke(invitation)}
                  style={styles.action}
                >
                  <AppText color="danger" variant="label">
                    Revoke
                  </AppText>
                </Pressable>
              </AppCard>
            ))
          )}
        </>
      ) : null}
    </ScrollView>
  </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  card: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  memberCard: {
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  invitationCard: {
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  incomingCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  invitationActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  invitationButton: {
    flex: 1,
  },
  memberAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberInfo: {
    flex: 1,
    gap: 3,
  },
  action: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
});
