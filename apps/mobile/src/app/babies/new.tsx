import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
        <ActivityIndicator size="large" color="#16A34A" />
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

      router.replace('/');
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
            <Text style={styles.backText}>‹  Back</Text>
          </Pressable>

          <Text style={styles.brand}>Bubilo</Text>
          <Text style={styles.title}>Add Baby Profile</Text>
          <Text style={styles.subtitle}>
            Add your baby's information to get started.
          </Text>

          <View style={styles.form}>
            <Text style={styles.label}>Baby's name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter baby's name"
              placeholderTextColor="#94A3B8"
              value={name}
              onChangeText={setName}
              maxLength={100}
            />

            <Text style={styles.label}>Date of birth *</Text>
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
              value={dateOfBirth}
              onChangeText={setDateOfBirth}
              maxLength={10}
              keyboardType="numbers-and-punctuation"
            />

            <Text style={styles.label}>Gender *</Text>
            <View style={styles.genderContainer}>
              {([
                { value: 'male', label: 'Boy' },
                { value: 'female', label: 'Girl' },
                { value: 'other', label: 'Other' },
              ] as const).map((option) => (
                <Pressable
                  key={option.value}
                  style={[
                    styles.genderOption,
                    gender === option.value && styles.genderSelected,
                  ]}
                  onPress={() => setGender(option.value)}
                >
                  <Text
                    style={[
                      styles.genderText,
                      gender === option.value && styles.genderTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Birth weight (kg) *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 3.2"
              placeholderTextColor="#94A3B8"
              value={birthWeight}
              onChangeText={setBirthWeight}
              keyboardType="decimal-pad"
            />

            <Text style={styles.label}>Current weight (kg)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 4.5"
              placeholderTextColor="#94A3B8"
              value={currentWeight}
              onChangeText={setCurrentWeight}
              keyboardType="decimal-pad"
            />

            <Text style={styles.label}>Notes (optional)</Text>
            <TextInput
              style={[styles.input, styles.notesInput]}
              placeholder="Additional information"
              placeholderTextColor="#94A3B8"
              value={notes}
              onChangeText={setNotes}
              multiline
              textAlignVertical="top"
              maxLength={500}
            />

            {error && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Pressable
              style={[
                styles.submitButton,
                submitting && styles.submitDisabled,
              ]}
              onPress={() => void handleCreateBaby()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>
                  Create Baby Profile
                </Text>
              )}
            </Pressable>
          </View>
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
    backgroundColor: '#F8FAFC',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 22,
    paddingBottom: 40,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingRight: 15,
    marginBottom: 18,
  },
  backText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#16A34A',
  },
  brand: {
    fontSize: 27,
    fontWeight: '800',
    color: '#166534',
  },
  title: {
    fontSize: 23,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 23,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 7,
    lineHeight: 20,
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    marginTop: 25,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
    marginTop: 17,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 13,
    fontSize: 14,
    color: '#1E293B',
    backgroundColor: '#FFFFFF',
  },
  genderContainer: {
    flexDirection: 'row',
    gap: 9,
  },
  genderOption: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  genderSelected: {
    backgroundColor: '#DCFCE7',
    borderColor: '#16A34A',
  },
  genderText: {
    color: '#64748B',
    fontWeight: '600',
  },
  genderTextSelected: {
    color: '#15803D',
  },
  notesInput: {
    height: 90,
  },
  errorContainer: {
    backgroundColor: '#FEF2F2',
    borderRadius: 9,
    padding: 12,
    marginTop: 18,
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    lineHeight: 19,
  },
  submitButton: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 24,
  },
  submitDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});