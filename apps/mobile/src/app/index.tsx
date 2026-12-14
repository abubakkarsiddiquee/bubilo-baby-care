
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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

const COLORS = {
  primary: '#A9C9E2',
  primaryDark: '#648EAF',
  lavender: '#DCD4F0',
  background: '#F3F0FA',
  white: '#FFFFFF',
  text: '#45415F',
  muted: '#858198',
  border: '#E8E3F1',
  paleBlue: '#EAF3FA',
  paleLavender: '#F0ECF8',
  danger: '#D66B78',
};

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
        <ActivityIndicator size="large" color={COLORS.primaryDark} />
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
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>Bubilo</Text>
            <Text style={styles.subtitle}>
              Baby care, organized around your family.
            </Text>
          </View>

          <Pressable
            style={styles.profileButton}
            onPress={() => void signOut()}
          >
            <Text style={styles.profileButtonText}>Sign out</Text>
          </Pressable>
        </View>

        <View style={styles.welcome}>
          <Text style={styles.welcomeEyebrow}>YOUR FAMILY SPACE</Text>
          <Text style={styles.welcomeTitle}>
            Hello, {user.name}
          </Text>
          <Text style={styles.welcomeSubtitle}>
            Keep track of every little moment.
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Baby Profiles</Text>
            <Text style={styles.sectionSubtitle}>
              {babies.length} {babies.length === 1 ? 'baby' : 'babies'} in your family
            </Text>
          </View>

          <Pressable
            style={styles.addButton}
            onPress={() => router.push('/babies/new')}
          >
            <Text style={styles.addButtonText}>+ Add Baby</Text>
          </Pressable>
        </View>

        {loadingBabies ? (
          <View style={styles.stateContainer}>
            <ActivityIndicator size="large" color={COLORS.primaryDark} />
            <Text style={styles.stateText}>
              Loading your family's care records...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              Unable to load profiles
            </Text>
            <Text style={styles.emptyDescription}>{error}</Text>

            <Pressable
              style={styles.retryButton}
              onPress={() => void loadBabies()}
            >
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : babies.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>♡</Text>
            <Text style={styles.emptyTitle}>
              No baby profiles yet
            </Text>
            <Text style={styles.emptyDescription}>
              Add your baby's profile to start tracking feeding,
              diapers, and daily care.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={() => router.push('/babies/new')}
            >
              <Text style={styles.primaryButtonText}>
                Create Baby Profile
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.babyList}>
            {babies.map((baby) => {
              const summary = summaries[baby.id];

              return (
                <View key={baby.id} style={styles.babyCard}>
                  <View style={styles.babyHeader}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {baby.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.babyInfo}>
                      <Text style={styles.babyName}>{baby.name}</Text>
                      <Text style={styles.babyDetail}>
                        Born {new Date(baby.dateOfBirth).toLocaleDateString()}
                      </Text>
                      <Text style={styles.babyDetail}>
                        Birth weight: {baby.birthWeight} kg
                      </Text>
                    </View>
                  </View>

                  <View style={styles.feedingSummary}>
                    <View style={styles.summaryHeading}>
                      <Text style={styles.summaryTitle}>
                        Today's feeding
                      </Text>
                      <Text style={styles.summaryDate}>{today}</Text>
                    </View>

                    <View style={styles.summaryMetrics}>
                      <View style={styles.metric}>
                        <Text style={styles.metricNumber}>
                          {summary?.count ?? '—'}
                        </Text>
                        <Text style={styles.metricLabel}>Feedings</Text>
                      </View>

                      <View style={styles.metricDivider} />

                      <View style={styles.metric}>
                        <Text style={styles.metricNumber}>
                          {summary ? `${summary.totalMl}` : '—'}
                        </Text>
                        <Text style={styles.metricLabel}>Total ml</Text>
                      </View>
                    </View>
                  </View>

                  <Pressable
                    style={styles.feedingButton}
                    onPress={() =>
                      router.push({
                        pathname: '/feedings/[babyId]',
                        params: { babyId: baby.id },
                      })
                    }
                  >
                    <Text style={styles.feedingButtonText}>
                      Open Feeding Tracker
                    </Text>
                    <Text style={styles.feedingButtonArrow}>→</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        <Text style={styles.footer}>
          Every little moment matters.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 16,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: {
    fontSize: 29,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 4,
  },
  profileButton: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  profileButtonText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  welcome: {
    marginTop: 35,
    marginBottom: 30,
  },
  welcomeEyebrow: {
    color: COLORS.primaryDark,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  welcomeTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.text,
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: COLORS.muted,
    marginTop: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 17,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 4,
  },
  addButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  addButtonText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 13,
  },
  stateContainer: {
    padding: 35,
    alignItems: 'center',
  },
  stateText: {
    marginTop: 12,
    color: COLORS.muted,
    fontSize: 13,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 25,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: {
    fontSize: 42,
    color: COLORS.primaryDark,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 9,
  },
  primaryButton: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  retryButton: {
    marginTop: 18,
    padding: 12,
  },
  retryButtonText: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  babyList: {
    gap: 16,
  },
  babyCard: {
    backgroundColor: COLORS.white,
    padding: 17,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  babyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: COLORS.paleBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: COLORS.primaryDark,
    fontSize: 22,
    fontWeight: '800',
  },
  babyInfo: {
    flex: 1,
  },
  babyName: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  babyDetail: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },
  feedingSummary: {
    backgroundColor: COLORS.paleLavender,
    borderRadius: 15,
    padding: 15,
    marginTop: 18,
  },
  summaryHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTitle: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '800',
  },
  summaryDate: {
    fontSize: 10,
    color: COLORS.muted,
  },
  summaryMetrics: {
    flexDirection: 'row',
    marginTop: 14,
  },
  metric: {
    flex: 1,
  },
  metricNumber: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.text,
  },
  metricLabel: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 3,
  },
  metricDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 15,
  },
  feedingButton: {
    marginTop: 14,
    backgroundColor: COLORS.paleBlue,
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  feedingButtonText: {
    color: COLORS.primaryDark,
    fontSize: 13,
    fontWeight: '800',
  },
  feedingButtonArrow: {
    color: COLORS.primaryDark,
    fontSize: 19,
    fontWeight: '700',
  },
  footer: {
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 35,
    marginBottom: 15,
  },
});
