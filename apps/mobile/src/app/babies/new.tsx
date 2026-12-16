
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Redirect, Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/providers/auth-provider';
import { getTokens } from '@/lib/storage/token-storage';
import { createBaby } from '@/features/babies/baby-service';
import type { BabyGender } from '@/features/babies/baby-types';

import { AppButton, AppCard, AppText } from '@/components/ui';
import { colors, spacing, radius, typography } from '@/theme';

export default function NewBabyScreen() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [name, setName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<BabyGender>('male');
  const [birthWeight, setBirthWeight] = useState('');
  const [currentWeight, setCurrentWeight] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  function isValidDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value &&
      date.getTime() <= Date.now()
    );
  }

  async function handleCreateBaby() {
    setError(null);

    if (!name.trim()) {
      setError('Please enter your baby’s name.');
      return;
    }

    if (!isValidDate(dateOfBirth)) {
      setError('Enter a valid date of birth in YYYY-MM-DD format.');
      return;
    }

    const parsedBirthWeight = Number(birthWeight);
    const parsedCurrentWeight = currentWeight
      ? Number(currentWeight)
      : undefined;

    if (
      !Number.isFinite(parsedBirthWeight) ||
      parsedBirthWeight <= 0 ||
      parsedBirthWeight > 20
    ) {
      setError('Enter a valid birth weight in kilograms.');
      return;
    }

    if (
      parsedCurrentWeight !== undefined &&
      (!Number.isFinite(parsedCurrentWeight) ||
        parsedCurrentWeight <= 0 ||
        parsedCurrentWeight > 100)
    ) {
      setError('Enter a valid current weight in kilograms.');
      return;
    }

    try {
      setSubmitting(true);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      await createBaby(
        {
          name: name.trim(),
          dateOfBirth: new Date(
            `${dateOfBirth}T00:00:00.000Z`,
          ).toISOString(),
          gender,
          birthWeight: parsedBirthWeight,
          ...(parsedCurrentWeight !== undefined && {
            currentWeight: parsedCurrentWeight,
          }),
          ...(notes.trim() && { notes: notes.trim() }),
        },
        tokens.accessToken,
      );

      router.replace('/(tabs)');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create baby profile.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <AppText variant="label" color="primary">
              ‹  Back
            </AppText>
          </Pressable>

          <AppText variant="heading" color="primary">
            Bubilo
          </AppText>

          <AppText variant="title" style={styles.title}>
            Add Baby Profile
          </AppText>

          <AppText
            variant="body"
            color="textSecondary"
            style={styles.subtitle}
          >
            Add your baby's information to get started.
          </AppText>

          <AppCard style={styles.form}>
            <AppText variant="label" style={styles.firstLabel}>
              Baby's name *
            </AppText>

            <TextInput
              style={styles.input}
              placeholder="Enter baby's name"
              placeholderTextColor={colors.textSecondary}
              value={name}
              onChangeText={setName}
              maxLength={100}
            />

            <AppText variant="label" style={styles.label}>
              Date of birth *
            </AppText>

            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textSecondary}
              value={dateOfBirth}
              onChangeText={setDateOfBirth}
              maxLength={10}
              keyboardType="numbers-and-punctuation"
            />

            <AppText variant="label" style={styles.label}>
              Gender *
            </AppText>

            <View style={styles.genderContainer}>
              {([
                { value: 'male', label: 'Boy' },
                { value: 'female', label: 'Girl' },
                { value: 'other', label: 'Other' },
              ] as const).map((option) => {
                const selected = gender === option.value;

                return (
                  <Pressable
                    key={option.value}
                    style={[
                      styles.genderOption,
                      selected && styles.genderSelected,
                    ]}
                    onPress={() => setGender(option.value)}
                  >
                    <AppText
                      variant="label"
                      color={selected ? 'primary' : 'textSecondary'}
                    >
                      {option.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            <AppText variant="label" style={styles.label}>
              Birth weight (kg) *
            </AppText>

            <TextInput
              style={styles.input}
              placeholder="e.g. 3.2"
              placeholderTextColor={colors.textSecondary}
              value={birthWeight}
              onChangeText={setBirthWeight}
              keyboardType="decimal-pad"
            />

            <AppText variant="label" style={styles.label}>
              Current weight (kg)
            </AppText>

            <TextInput
              style={styles.input}
              placeholder="e.g. 4.5"
              placeholderTextColor={colors.textSecondary}
              value={currentWeight}
              onChangeText={setCurrentWeight}
              keyboardType="decimal-pad"
            />

            <AppText variant="label" style={styles.label}>
              Notes (optional)
            </AppText>

            <TextInput
              style={[styles.input, styles.notesInput]}
              placeholder="Additional information"
              placeholderTextColor={colors.textSecondary}
              value={notes}
              onChangeText={setNotes}
              multiline
              textAlignVertical="top"
              maxLength={500}
            />

            {error && (
              <View style={styles.errorContainer}>
                <AppText color="danger" variant="caption">
                  {error}
                </AppText>
              </View>
            )}

            <AppButton
              title="Create Baby Profile"
              onPress={() => void handleCreateBaby()}
              loading={submitting}
              style={styles.submitButton}
            />
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing['5xl'],
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.sm,
    paddingRight: spacing.md,
    marginBottom: spacing.lg,
  },
  title: {
    marginTop: spacing['2xl'],
  },
  subtitle: {
    marginTop: spacing.sm,
    lineHeight: 21,
  },
  form: {
    marginTop: spacing['2xl'],
  },
  firstLabel: {
    marginBottom: spacing.sm,
  },
  label: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: typography.sizes.md,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  genderContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  genderOption: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  genderSelected: {
    backgroundColor: colors.accentSurface,
    borderColor: colors.accent,
  },
  notesInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  errorContainer: {
    backgroundColor: '#FDEDEF',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  submitButton: {
    marginTop: spacing['2xl'],
  },
});
