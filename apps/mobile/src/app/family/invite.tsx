import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AppButton, AppCard, AppText } from '@/components/ui';
import { acceptFamilyInvitation, rejectFamilyInvitation } from '@/features/family/family-service';
import { getTokens } from '@/lib/storage/token-storage';
import { useAuth } from '@/providers/auth-provider';
import { colors, spacing } from '@/theme';

export default function FamilyInviteScreen() {
  const { token: rawToken } = useLocalSearchParams<{ token?: string }>();
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken;
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('Review your family invitation.');

  useEffect(() => {
    if (!authLoading && !user) {
      setMessage('Sign in with the email address that received this invitation, then open the invitation link again.');
    }
  }, [authLoading, user]);

  const respond = async (accept: boolean) => {
    if (!token) {
      Alert.alert('Invalid invitation', 'The invitation link does not contain a valid token.');
      return;
    }
    try {
      setWorking(true);
      const tokens = await getTokens();
      if (!tokens?.accessToken) throw new Error('Please sign in first.');
      if (accept) {
        await acceptFamilyInvitation(token, tokens.accessToken);
        Alert.alert('Invitation accepted', 'You have joined the family.', [
          { text: 'Continue', onPress: () => router.replace('/(tabs)') },
        ]);
      } else {
        await rejectFamilyInvitation(token, tokens.accessToken);
        setMessage('You declined this family invitation.');
      }
    } catch (cause) {
      Alert.alert('Family invitation', cause instanceof Error ? cause.message : 'Unable to process invitation.');
    } finally {
      setWorking(false);
    }
  };

  if (authLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  return (
    <View style={styles.center}>
      <AppCard style={styles.card}>
        <AppText variant="heading" color="primary">Bubilo Family Invitation</AppText>
        <AppText color="textSecondary">{message}</AppText>
        {user ? (
          <>
            <AppText variant="caption" color="textSecondary">Signed in as {user.email}</AppText>
            <AppButton title={working ? 'Please wait...' : 'Accept invitation'} onPress={() => void respond(true)} disabled={working || !token} />
            <AppButton title="Decline" variant="outline" onPress={() => void respond(false)} disabled={working || !token} />
          </>
        ) : (
          <AppButton title="Go to sign in" onPress={() => router.replace('/login')} />
        )}
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.background },
  card: { width: '100%', padding: spacing.lg, gap: spacing.md },
});
