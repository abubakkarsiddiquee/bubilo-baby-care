
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { useAuth } from '@/providers/auth-provider';
import {
  archiveBaby,
  getBabyById,
  updateBaby,
  type UpdateBabyInput,
} from '@/features/babies/baby-service';
import type { BabyProfile, BabyGender } from '@/features/babies/baby-types';

import { getTokens } from '@/lib/storage/token-storage';

import { AppText, AppCard, AppButton } from '@/components/ui';
import { colors, spacing, radius, typography } from '@/theme';

type GenderOption = 'male' | 'female';

function formatDate(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return 'Not available';

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getAge(dateString: string): string {
  const birthDate = new Date(dateString);

  if (Number.isNaN(birthDate.getTime())) return 'Age unavailable';

  const today = new Date();

  if (birthDate > today) return 'Age unavailable';

  let years = today.getFullYear() - birthDate.getFullYear();
  let months = today.getMonth() - birthDate.getMonth();
  let days = today.getDate() - birthDate.getDate();

  if (days < 0) {
    months -= 1;
    const previousMonth = new Date(
      today.getFullYear(),
      today.getMonth(),
      0,
    );
    days += previousMonth.getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years > 0) {
    return `${years} year${years > 1 ? 's' : ''}, ${months} month${months !== 1 ? 's' : ''}`;
  }

  if (months > 0) {
    return `${months} month${months > 1 ? 's' : ''}, ${days} day${days !== 1 ? 's' : ''}`;
  }

  return `${days} day${days !== 1 ? 's' : ''}`;
}

function toDateInput(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return '';

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="body" color="text">
        {value}
      </AppText>
    </View>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
}) {
  return (
    <View style={styles.fieldContainer}>
      <AppText variant="label" color="text">
        {label}
      </AppText>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        keyboardType={keyboardType ?? 'default'}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && styles.multilineInput,
        ]}
      />
    </View>
  );
}

export default function BabyDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ babyId: string }>();
  const babyId = Array.isArray(params.babyId)
    ? params.babyId[0]
    : params.babyId;

  const { user, isLoading: authLoading } = useAuth();

  const [baby, setBaby] = useState<BabyProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<GenderOption>('male');
  const [birthWeight, setBirthWeight] = useState('');
  const [currentWeight, setCurrentWeight] = useState('');
  const [notes, setNotes] = useState('');

  const populateForm = useCallback((profile: BabyProfile) => {
    setName(profile.name);
    setDateOfBirth(toDateInput(profile.dateOfBirth));
    setGender(
      profile.gender === 'female' ? 'female' : 'male',
    );
    setBirthWeight(String(profile.birthWeight));
    setCurrentWeight(
      profile.currentWeight != null
        ? String(profile.currentWeight)
        : '',
    );
    setNotes(profile.notes ?? '');
  }, []);

  const loadBaby = useCallback(async () => {
    if (!babyId) {
      setError('Invalid baby profile.');
      setIsLoading(false);
      return;
    }

    try {
      setError('');

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const profile = await getBabyById(
        babyId,
        tokens.accessToken,
      );

      setBaby(profile);
      populateForm(profile);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load baby profile.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [babyId, populateForm]);

  useEffect(() => {
    if (!authLoading && user) {
      void loadBaby();
    }
  }, [authLoading, user, loadBaby]);

  const handleSave = async () => {
    if (!baby) return;

    const trimmedName = name.trim();

    if (!trimmedName) {
      Alert.alert('Validation', 'Please enter your baby’s name.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      Alert.alert(
        'Invalid date',
        'Please enter the date in YYYY-MM-DD format.',
      );
      return;
    }

    const parsedDate = new Date(`${dateOfBirth}T00:00:00.000Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      toDateInput(parsedDate.toISOString()) !== dateOfBirth
    ) {
      Alert.alert('Invalid date', 'Please enter a valid date.');
      return;
    }

    if (parsedDate.getTime() > Date.now()) {
      Alert.alert('Invalid date', 'Date of birth cannot be in the future.');
      return;
    }

    const parsedBirthWeight = Number(birthWeight);
    const parsedCurrentWeight =
      currentWeight.trim() === '' ? undefined : Number(currentWeight);

    if (
      !Number.isFinite(parsedBirthWeight) ||
      parsedBirthWeight <= 0 ||
      parsedBirthWeight > 20
    ) {
      Alert.alert(
        'Invalid weight',
        'Birth weight must be greater than 0 and no more than 20 kg.',
      );
      return;
    }

    if (
      parsedCurrentWeight !== undefined &&
      (!Number.isFinite(parsedCurrentWeight) ||
        parsedCurrentWeight <= 0 ||
        parsedCurrentWeight > 100)
    ) {
      Alert.alert(
        'Invalid weight',
        'Current weight must be greater than 0 and no more than 100 kg.',
      );
      return;
    }

    const input: UpdateBabyInput = {
      name: trimmedName,
      dateOfBirth: parsedDate.toISOString(),
      gender: gender as BabyGender,
      birthWeight: parsedBirthWeight,
      currentWeight: parsedCurrentWeight,
      notes: notes.trim(),
    };

    try {
      setIsSaving(true);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const updatedProfile = await updateBaby(
        baby.id,
        input,
        tokens.accessToken,
      );

      setBaby(updatedProfile);
      populateForm(updatedProfile);
      setIsEditing(false);

      Alert.alert('Success', 'Baby profile updated successfully.');
    } catch (err) {
      Alert.alert(
        'Update failed',
        err instanceof Error
          ? err.message
          : 'Unable to update baby profile.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleArchive = () => {
    if (!baby) return;

    Alert.alert(
      'Archive baby profile',
      `Are you sure you want to archive ${baby.name}'s profile? The profile will no longer appear in your active baby list.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: () => {
            void confirmArchive();
          },
        },
      ],
    );
  };

  const confirmArchive = async () => {
    if (!baby) return;

    try {
      setIsArchiving(true);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      await archiveBaby(baby.id, tokens.accessToken);

      Alert.alert(
        'Profile archived',
        `${baby.name}'s profile has been archived.`,
        [
          {
            text: 'OK',
            onPress: () => router.replace('/(tabs)'),
          },
        ],
      );
    } catch (err) {
      Alert.alert(
        'Archive failed',
        err instanceof Error
          ? err.message
          : 'Unable to archive baby profile.',
      );
    } finally {
      setIsArchiving(false);
    }
  };

  if (authLoading || isLoading) {
    return (
      <View style={styles.centerContainer}>
        <Stack.Screen options={{ title: 'Baby Profile' }} />
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText variant="body" color="textSecondary">
          Loading baby profile...
        </AppText>
      </View>
    );
  }

  if (!user) {
    return null;
  }

  if (!baby) {
    return (
      <View style={styles.centerContainer}>
        <Stack.Screen options={{ title: 'Baby Profile' }} />
        <AppText variant="title" color="text">
          Profile unavailable
        </AppText>
        <AppText variant="body" color="textSecondary">
          {error || 'Unable to find this baby profile.'}
        </AppText>
        <AppButton
          title="Go back"
          variant="outline"
          onPress={() => router.back()}
        />
        <AppButton
          title="Try again"
          onPress={() => {
            setIsLoading(true);
            void loadBaby();
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Baby Profile',
          headerBackTitle: 'Back',
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.avatar}>
            <AppText variant="heading" color="primary">
              {baby.name.charAt(0).toUpperCase()}
            </AppText>
          </View>

          <AppText variant="heading" color="text">
            {baby.name}
          </AppText>

          <AppText variant="body" color="textSecondary">
            {getAge(baby.dateOfBirth)}
          </AppText>
        </View>

        {!isEditing ? (
          <>
            <AppCard style={styles.card}>
              <AppText variant="title" color="text">
                Personal Information
              </AppText>

              <DetailRow
                label="Date of Birth"
                value={formatDate(baby.dateOfBirth)}
              />

              <DetailRow
                label="Gender"
                value={
                  baby.gender.charAt(0).toUpperCase() +
                  baby.gender.slice(1)
                }
              />

              <DetailRow
                label="Birth Weight"
                value={`${baby.birthWeight} kg`}
              />

              <DetailRow
                label="Current Weight"
                value={
                  baby.currentWeight != null
                    ? `${baby.currentWeight} kg`
                    : 'Not added'
                }
              />
            </AppCard>

            <AppCard style={styles.card}>
              <AppText variant="title" color="text">
                Notes
              </AppText>

              <AppText variant="body" color="textSecondary">
                {baby.notes?.trim() || 'No notes added yet.'}
              </AppText>
            </AppCard>

            <AppCard style={styles.card}>
              <AppText variant="title" color="text">
                Profile Information
              </AppText>

              <DetailRow
                label="Profile Created"
                value={formatDate(baby.createdAt)}
              />

              <DetailRow
                label="Last Updated"
                value={formatDate(baby.updatedAt)}
              />
            </AppCard>

            <AppButton
              title="Edit Profile"
              onPress={() => setIsEditing(true)}
            />

            <View style={styles.archiveContainer}>
              <AppButton
                title={isArchiving ? 'Archiving...' : 'Archive Profile'}
                variant="outline"
                loading={isArchiving}
                disabled={isArchiving}
                onPress={handleArchive}
                style={styles.archiveButton}
              />

              <AppText
                variant="caption"
                color="textSecondary"
                style={styles.archiveHint}
              >
                Archived profiles are removed from your active baby list.
              </AppText>
            </View>
          </>
        ) : (
          <>
            <AppCard style={styles.card}>
              <AppText variant="title" color="text">
                Edit Baby Information
              </AppText>

              <FormField
                label="Baby Name"
                value={name}
                onChangeText={setName}
                placeholder="Enter baby name"
              />

              <FormField
                label="Date of Birth"
                value={dateOfBirth}
                onChangeText={setDateOfBirth}
                placeholder="YYYY-MM-DD"
              />

              <View style={styles.fieldContainer}>
                <AppText variant="label" color="text">
                  Gender
                </AppText>

                <View style={styles.genderContainer}>
                  {(['male', 'female'] as const).map((option) => (
                    <AppButton
                      key={option}
                      title={
                        option.charAt(0).toUpperCase() +
                        option.slice(1)
                      }
                      variant={
                        gender === option ? 'primary' : 'outline'
                      }
                      onPress={() => setGender(option)}
                      style={styles.genderButton}
                    />
                  ))}
                </View>
              </View>

              <FormField
                label="Birth Weight (kg)"
                value={birthWeight}
                onChangeText={setBirthWeight}
                placeholder="e.g. 3.2"
                keyboardType="decimal-pad"
              />

              <FormField
                label="Current Weight (kg)"
                value={currentWeight}
                onChangeText={setCurrentWeight}
                placeholder="e.g. 5.5"
                keyboardType="decimal-pad"
              />

              <FormField
                label="Notes"
                value={notes}
                onChangeText={setNotes}
                placeholder="Additional information"
                multiline
              />
            </AppCard>

            <AppButton
              title="Save Changes"
              loading={isSaving}
              disabled={isSaving}
              onPress={handleSave}
            />

            <AppButton
              title="Cancel"
              variant="outline"
              disabled={isSaving}
              onPress={() => {
                populateForm(baby);
                setIsEditing(false);
              }}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing['4xl'],
    gap: spacing.lg,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing['2xl'],
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  header: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    backgroundColor: colors.accentSurface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  card: {
    gap: spacing.lg,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  fieldContainer: {
    gap: spacing.sm,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: typography.sizes.md,
  },
  multilineInput: {
    minHeight: 100,
    paddingTop: spacing.md,
  },
  genderContainer: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  genderButton: {
    flex: 1,
  },
  archiveContainer: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  archiveButton: {
    borderColor: colors.danger,
  },
  archiveHint: {
    textAlign: 'center',
  },
});
