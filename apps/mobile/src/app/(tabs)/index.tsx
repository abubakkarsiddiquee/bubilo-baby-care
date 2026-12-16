
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/providers/auth-provider';
import { getTokens } from '@/lib/storage/token-storage';
import { getBabies } from '@/features/babies/baby-service';
import type { BabyProfile } from '@/features/babies/baby-types';

import { getFeedings } from '@/features/feedings/feeding-service';
import type { FeedingRecord } from '@/features/feedings/feeding-types';

import {
  AppButton,
  AppCard,
  AppText,
} from '@/components/ui';

import {
  colors,
  spacing,
  radius,
  typography,
} from '@/theme';

type BabyFeedingSummary = {
  count: number;
  totalMl: number;
};

function getDhakaDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export default function HomeScreen() {
  const { user, isLoading, signOut } = useAuth();
  const router = useRouter();

  const [babies, setBabies] = useState<BabyProfile[]>([]);
  const [summaries, setSummaries] = useState<
    Record<string, BabyFeedingSummary>
  >({});
  const [loadingBabies, setLoadingBabies] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const today = getDhakaDate();

  const loadBabies = useCallback(async () => {
    try {
      setLoadingBabies(true);
      setError(null);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Access token not found. Please sign in again.');
      }

      const result = await getBabies(tokens.accessToken);
      setBabies(result);

      const summaryEntries = await Promise.all(
        result.map(async (baby) => {
          try {
            const feedings: FeedingRecord[] = await getFeedings(
              baby.id,
              today,
              tokens.accessToken,
            );

            return [
              baby.id,
              {
                count: feedings.length,
                totalMl: feedings.reduce(
                  (total, record) => total + (record.amountMl ?? 0),
                  0,
                ),
              },
            ] as const;
          } catch {
            return [
              baby.id,
              {
                count: 0,
                totalMl: 0,
              },
            ] as const;
          }
        }),
      );

      setSummaries(Object.fromEntries(summaryEntries));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load baby profiles.',
      );
    } finally {
      setLoadingBabies(false);
    }
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        void loadBabies();
      }
    }, [user, loadBabies]),
  );

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <AppText variant="heading" color="primary">
              Bubilo
            </AppText>

            {/* <AppText variant="caption" color="textSecondary">
              Baby care, organized around your family.
            </AppText> */}
          </View>

          <Pressable
            style={styles.signOutButton}
            onPress={() => void signOut()}
          >
            <AppText variant="label" color="textSecondary">
              Sign out
            </AppText>
          </Pressable>
        </View>

        {/* Welcome
        <View style={styles.welcome}>
          <AppText variant="label" color="accentDark">
            YOUR FAMILY SPACE
          </AppText>

          <AppText variant="heading" style={styles.welcomeTitle}>
            Hello, {user.name}
          </AppText>

          <AppText color="textSecondary">
            Keep track of every little moment.
          </AppText>
        </View> */}

        {/* Baby profiles heading */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionInfo}>
            <AppText variant="title">
              Baby Profiles
            </AppText>

            <AppText variant="caption" color="textSecondary">
              {babies.length} {babies.length === 1 ? 'baby' : 'babies'} in your family
            </AppText>
          </View>

          <AppButton
            title="+ Add Baby"
            variant="primary"
            onPress={() => router.push('/babies/new')}
          />
        </View>

        {/* Loading, Error and Empty states */}
        {loadingBabies ? (
          <View style={styles.stateContainer}>
            <ActivityIndicator size="large" color={colors.primary} />

            <AppText
              color="textSecondary"
              style={styles.stateText}
            >
              Loading your family's care records...
            </AppText>
          </View>
        ) : error ? (
          <AppCard style={styles.emptyCard}>
            <AppText variant="subtitle" style={styles.centerText}>
              Unable to load profiles
            </AppText>

            <AppText
              color="textSecondary"
              style={styles.emptyDescription}
            >
              {error}
            </AppText>

            <AppButton
              title="Try again"
              variant="outline"
              onPress={() => void loadBabies()}
            />
          </AppCard>
        ) : babies.length === 0 ? (
          <AppCard style={styles.emptyCard}>
            <AppText
              variant="heading"
              color="accentDark"
              style={styles.emptyIcon}
            >
              ♡
            </AppText>

            <AppText variant="subtitle">
              No baby profiles yet
            </AppText>

            <AppText
              color="textSecondary"
              style={styles.emptyDescription}
            >
              Add your baby's profile to start tracking feeding,
              diapers, and daily care.
            </AppText>

            <AppButton
              title="Create Baby Profile"
              onPress={() => router.push('/babies/new')}
              style={styles.emptyAction}
            />
          </AppCard>
        ) : (
          /* Baby profiles */
          <View style={styles.babyList}>
            {babies.map((baby) => {
              const summary = summaries[baby.id];

              return (
                <AppCard
                  key={baby.id}
                  style={styles.babyCard}
                >
                  {/* Baby information */}
                  <View style={styles.babyHeader}>
                    <View style={styles.avatar}>
                      <AppText
                        variant="title"
                        color="primary"
                      >
                        {baby.name.charAt(0).toUpperCase()}
                      </AppText>
                    </View>

                    <View style={styles.babyInfo}>
                      <AppText variant="subtitle">
                        {baby.name}
                      </AppText>

                      <AppText variant="caption" color="textSecondary">
                        Born {new Date(baby.dateOfBirth).toLocaleDateString()}
                      </AppText>

                      <AppText variant="caption" color="textSecondary">
                        Birth weight: {baby.birthWeight} kg
                      </AppText>
                    </View>
                  </View>

                  {/* Feeding summary */}
                  <View style={styles.feedingSummary}>
                    <View style={styles.summaryHeading}>
                      <AppText variant="label">
                        Today's feeding
                      </AppText>

                      <AppText variant="caption" color="textSecondary">
                        {today}
                      </AppText>
                    </View>

                    <View style={styles.summaryMetrics}>
                      <View style={styles.metric}>
                        <AppText
                          variant="heading"
                          color="primary"
                          tabularNums
                        >
                          {summary?.count ?? '—'}
                        </AppText>

                        <AppText variant="caption" color="textSecondary">
                          Feedings
                        </AppText>
                      </View>

                      <View style={styles.metricDivider} />

                      <View style={styles.metric}>
                        <AppText
                          variant="heading"
                          color="primary"
                          tabularNums
                        >
                          {summary ? `${summary.totalMl}` : '—'}
                        </AppText>

                        <AppText variant="caption" color="textSecondary">
                          Total ml
                        </AppText>
                      </View>
                    </View>
                  </View>

                  {/* Baby actions */}
                  <View style={styles.babyActions}>
                    <AppButton
                      title="View Baby Profile"
                      variant="outline"
                      onPress={() =>
                        router.push({
                          pathname: '/babies/[babyId]',
                          params: { babyId: baby.id },
                        })
                      }
                    />

                    <AppButton
                      title="Open Feeding Tracker  →"
                      variant="primary"
                      onPress={() =>
                        router.push({
                          pathname: '/feedings/[babyId]',
                          params: { babyId: baby.id },
                        })
                      }
                    />
                  </View>
                </AppCard>
              );
            })}
          </View>
        )}

        {/* Footer */}
        <AppText
          variant="caption"
          color="textSecondary"
          style={styles.footer}
        >
          Every little moment matters.
        </AppText>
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
    flexGrow: 1,
    padding: spacing.xl,
    paddingTop: spacing.lg,
  },

  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  signOutButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },

  welcome: {
    marginTop: spacing['4xl'],
    marginBottom: spacing['3xl'],
    gap: spacing.sm,
  },

  welcomeTitle: {
    marginTop: spacing.xs,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },

  sectionInfo: {
    flex: 1,
    gap: spacing.xs,
  },

  stateContainer: {
    padding: spacing['3xl'],
    alignItems: 'center',
  },

  stateText: {
    marginTop: spacing.md,
    textAlign: 'center',
  },

  emptyCard: {
    alignItems: 'center',
    padding: spacing['2xl'],
  },

  emptyIcon: {
    fontSize: typography.sizes['4xl'],
    marginBottom: spacing.md,
  },

  emptyDescription: {
    textAlign: 'center',
    lineHeight: 21,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },

  emptyAction: {
    alignSelf: 'stretch',
  },

  centerText: {
    textAlign: 'center',
  },

  babyList: {
    gap: spacing.lg,
  },

  babyCard: {
    padding: spacing.lg,
  },

  babyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  avatar: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },

  babyInfo: {
    flex: 1,
    gap: spacing.xs,
  },

  feedingSummary: {
    backgroundColor: colors.accentSurface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.lg,
  },

  summaryHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },

  summaryMetrics: {
    flexDirection: 'row',
    marginTop: spacing.lg,
  },

  metric: {
    flex: 1,
  },

  metricDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.lg,
  },

  babyActions: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },

  footer: {
    textAlign: 'center',
    marginTop: spacing['3xl'],
    marginBottom: spacing.lg,
  },
});
