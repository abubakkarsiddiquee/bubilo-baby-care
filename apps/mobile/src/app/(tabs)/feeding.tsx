
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppCard, AppText } from '@/components/ui';
import { getBabies } from '@/features/babies/baby-service';
import type { BabyProfile } from '@/features/babies/baby-types';
import { getTokens } from '@/lib/storage/token-storage';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, spacing } from '@/theme';

export default function FeedingTabScreen() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();

  const [babies, setBabies] = useState<BabyProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBabies = useCallback(async () => {
    try {
      setError(null);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const result = await getBabies(tokens.accessToken);
      setBabies(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load baby profiles.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        setLoading(true);
        void loadBabies();
      }

      return undefined;
    }, [user, loadBabies]),
  );

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

  const openFeedingTracker = (babyId: string) => {
    router.push({
      pathname: '/feedings/[babyId]',
      params: { babyId },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="heading">Feeding</AppText>

        <AppText variant="body" color="textSecondary">
          Select a baby to manage feeding records.
        </AppText>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.messageContainer}>
          <AppText variant="subtitle">Something went wrong</AppText>

          <AppText color="textSecondary">{error}</AppText>

          <Pressable
            style={styles.retryButton}
            onPress={() => {
              setLoading(true);
              void loadBabies();
            }}
          >
            <AppText variant="label" color="white">
              Try again
            </AppText>
          </Pressable>
        </View>
      ) : babies.length === 0 ? (
        <View style={styles.messageContainer}>
          <AppText variant="subtitle">No baby profiles yet</AppText>

          <AppText color="textSecondary">
            Add a baby profile before tracking feedings.
          </AppText>

          <Pressable
            style={styles.retryButton}
            onPress={() => router.push('/babies/new')}
          >
            <AppText variant="label" color="white">
              Add Baby
            </AppText>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadBabies();
              }}
            />
          }
        >
          {babies.map((baby) => (
            <Pressable
              key={baby.id}
              onPress={() => openFeedingTracker(baby.id)}
            >
              <AppCard>
                <View style={styles.babyCard}>
                  <View style={styles.avatar}>
                    <AppText variant="title" color="primary">
                      {baby.name.charAt(0).toUpperCase()}
                    </AppText>
                  </View>

                  <View style={styles.babyInfo}>
                    <AppText variant="subtitle">
                      {baby.name}
                    </AppText>

                    <AppText variant="caption" color="textSecondary">
                      Date of birth:{' '}
                      {new Date(baby.dateOfBirth).toLocaleDateString()}
                    </AppText>
                  </View>

                  <AppText variant="label" color="primary">
                    Open →
                  </AppText>
                </View>
              </AppCard>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
  },

  header: {
    gap: spacing.xs,
    marginBottom: spacing.xl,
  },

  list: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },

  babyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  babyInfo: {
    flex: 1,
    gap: spacing.xs,
  },

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  messageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },

  retryButton: {
    backgroundColor: colors.button,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
});
