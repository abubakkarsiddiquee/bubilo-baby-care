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

export default function HomeScreen() {
  const { user, isLoading, signOut } = useAuth();
  const router = useRouter();

  const [babies, setBabies] = useState<BabyProfile[]>([]);
  const [loadingBabies, setLoadingBabies] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load baby profiles.',
      );
    } finally {
      setLoadingBabies(false);
    }
  }, []);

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
        <ActivityIndicator size="large" color="#16A34A" />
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
            <ActivityIndicator size="large" color="#16A34A" />
            <Text style={styles.stateText}>
              Loading baby profiles...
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
            {babies.map((baby) => (
              <View key={baby.id} style={styles.babyCard}>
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
            ))}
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
    backgroundColor: '#F8FAFC',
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
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: {
    fontSize: 29,
    fontWeight: '800',
    color: '#166534',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  profileButton: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  profileButtonText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  welcome: {
    marginTop: 35,
    marginBottom: 30,
  },
  welcomeTitle: {
    fontSize: 23,
    fontWeight: '700',
    color: '#1E293B',
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: '#64748B',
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
    fontWeight: '700',
    color: '#1E293B',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
  },
  addButton: {
    backgroundColor: '#16A34A',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  stateContainer: {
    padding: 35,
    alignItems: 'center',
  },
  stateText: {
    marginTop: 12,
    color: '#64748B',
    fontSize: 13,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 25,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIcon: {
    fontSize: 42,
    color: '#16A34A',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 9,
  },
  primaryButton: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  retryButton: {
    marginTop: 18,
    padding: 12,
  },
  retryButtonText: {
    color: '#16A34A',
    fontWeight: '700',
  },
  babyList: {
    gap: 12,
  },
  babyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 17,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: '#15803D',
    fontSize: 22,
    fontWeight: '700',
  },
  babyInfo: {
    flex: 1,
  },
  babyName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  babyDetail: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 4,
  },
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 35,
    marginBottom: 15,
  },
});