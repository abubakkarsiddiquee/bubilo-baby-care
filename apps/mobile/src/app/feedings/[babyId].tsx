
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { getTokens } from '@/lib/storage/token-storage';
import { getBabies } from '@/features/babies/baby-service';
import type { BabyProfile } from '@/features/babies/baby-types';

import {
  createFeeding,
  deleteFeeding,
  getFeedings,
  updateFeeding,
} from '@/features/feedings/feeding-service';

import {
  FEEDING_TYPES,
  type FeedingRecord,
  type FeedingType,
} from '@/features/feedings/feeding-types';

const COLORS = {
  primary: '#A9C9E2',
  primaryDark: '#648EAF',
  lavender: '#DCD4F0',
  background: '#F3F0FA',
  white: '#FFFFFF',
  text: '#45415F',
  muted: '#858198',
  border: '#E8E3F1',
  danger: '#D66B78',
  paleBlue: '#EAF3FA',
  paleLavender: '#F0ECF8',
};

const TYPE_LABELS: Record<FeedingType, string> = {
  formula: 'Formula',
  breast_milk: 'Breast Milk',
  solid_food: 'Solid Food',
  other: 'Other',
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

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function FeedingTrackerScreen() {
  const router = useRouter();
  const { babyId } = useLocalSearchParams<{ babyId: string }>();

  const [baby, setBaby] = useState<BabyProfile | null>(null);
  const [records, setRecords] = useState<FeedingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [formVisible, setFormVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedingType, setFeedingType] = useState<FeedingType>('formula');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');

  const today = getDhakaDate();

  const loadData = useCallback(async () => {
    if (!babyId) return;

    setLoading(true);
    setError('');

    try {
      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        router.replace('/login');
        return;
      }

      const [babies, feedings] = await Promise.all([
        getBabies(tokens.accessToken),
        getFeedings(babyId, today, tokens.accessToken),
      ]);

      const selectedBaby = babies.find((item) => item.id === babyId);

      if (!selectedBaby) {
        setBaby(null);
        setError('Baby profile not found.');
        return;
      }

      setBaby(selectedBaby);
      setRecords(feedings);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load feeding records.',
      );
    } finally {
      setLoading(false);
    }
  }, [babyId, router, today]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const totalAmount = records.reduce(
    (total, record) => total + (record.amountMl ?? 0),
    0,
  );

  function resetForm() {
    setFormVisible(false);
    setEditingId(null);
    setFeedingType('formula');
    setAmount('');
    setNotes('');
  }

  function openNewForm() {
    setEditingId(null);
    setFeedingType('formula');
    setAmount('');
    setNotes('');
    setFormVisible(true);
  }

  function openEditForm(record: FeedingRecord) {
    setEditingId(record.id);
    setFeedingType(record.feedingType);
    setAmount(
      record.amountMl !== undefined ? String(record.amountMl) : '',
    );
    setNotes(record.notes ?? '');
    setFormVisible(true);
  }

  async function handleSave() {
    if (!babyId) return;

    const parsedAmount = amount.trim() ? Number(amount) : undefined;

    if (
      amount.trim() &&
      (!Number.isFinite(parsedAmount) ||
        parsedAmount === undefined ||
        parsedAmount <= 0 ||
        parsedAmount > 2000)
    ) {
      Alert.alert('Invalid amount', 'Enter an amount between 0 and 2000 ml.');
      return;
    }

    setSaving(true);

    try {
      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        router.replace('/login');
        return;
      }

      if (editingId) {
        await updateFeeding(
          babyId,
          editingId,
          {
            feedingType,
            amountMl: parsedAmount,
            notes: notes.trim() || undefined,
          },
          tokens.accessToken,
        );
      } else {
        await createFeeding(
          {
            babyId,
            feedingType,
            fedAt: new Date().toISOString(),
            amountMl: parsedAmount,
            notes: notes.trim() || undefined,
          },
          tokens.accessToken,
        );
      }

      resetForm();
      await loadData();
    } catch (err) {
      Alert.alert(
        'Unable to save',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(record: FeedingRecord) {
    Alert.alert(
      'Delete feeding record?',
      'This record will be permanently deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void handleDelete(record.id);
          },
        },
      ],
    );
  }

  async function handleDelete(feedingId: string) {
    if (!babyId) return;

    try {
      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        router.replace('/login');
        return;
      }

      await deleteFeeding(babyId, feedingId, tokens.accessToken);
      await loadData();
    } catch (err) {
      Alert.alert(
        'Unable to delete',
        err instanceof Error ? err.message : 'Please try again.',
      );
    }
  }

  if (loading && !baby) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primaryDark} />
        <Text style={styles.loadingText}>Loading feeding tracker...</Text>
      </SafeAreaView>
    );
  }

  if (error && !baby) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.primaryButton} onPress={() => void loadData()}>
          <Text style={styles.primaryButtonText}>Try again</Text>
        </Pressable>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>Go back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <Text style={styles.backButtonText}>‹</Text>
            </Pressable>

            <View style={styles.headerText}>
              <Text style={styles.eyebrow}>BUBILO CARE</Text>
              <Text style={styles.title}>Feeding Tracker</Text>
              <Text style={styles.subtitle}>
                {baby?.name ?? 'Baby'} · Daily feeding activity
              </Text>
            </View>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryEyebrow}>TODAY'S SUMMARY</Text>

            <View style={styles.summaryRow}>
              <View style={styles.summaryMetric}>
                <Text style={styles.summaryNumber}>{records.length}</Text>
                <Text style={styles.summaryLabel}>Feedings</Text>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryMetric}>
                <Text style={styles.summaryNumber}>{totalAmount}</Text>
                <Text style={styles.summaryLabel}>Total ml</Text>
              </View>
            </View>

            <Text style={styles.summaryDate}>{today}</Text>
          </View>

          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Feeding history</Text>
              <Text style={styles.sectionSubtitle}>
                Records for today
              </Text>
            </View>

            <Pressable style={styles.addButton} onPress={openNewForm}>
              <Text style={styles.addButtonText}>+ Add feeding</Text>
            </Pressable>
          </View>

          {formVisible && (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>
                {editingId ? 'Edit feeding' : 'New feeding'}
              </Text>

              <Text style={styles.fieldLabel}>Feeding type</Text>

              <View style={styles.typeGrid}>
                {FEEDING_TYPES.map((type) => {
                  const selected = feedingType === type;

                  return (
                    <Pressable
                      key={type}
                      onPress={() => setFeedingType(type)}
                      style={[
                        styles.typeOption,
                        selected && styles.typeOptionSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.typeOptionText,
                          selected && styles.typeOptionTextSelected,
                        ]}
                      >
                        {TYPE_LABELS[type]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Amount (ml)</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="Enter amount"
                placeholderTextColor={COLORS.muted}
                keyboardType="decimal-pad"
              />

              <Text style={styles.fieldLabel}>Notes (optional)</Text>
              <TextInput
                style={[styles.input, styles.notesInput]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Add a note..."
                placeholderTextColor={COLORS.muted}
                multiline
                maxLength={500}
                textAlignVertical="top"
              />

              <View style={styles.formActions}>
                <Pressable style={styles.cancelButton} onPress={resetForm}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.primaryButton,
                    saving && styles.disabledButton,
                  ]}
                  onPress={() => void handleSave()}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <Text style={styles.primaryButtonText}>
                      {editingId ? 'Save changes' : 'Save feeding'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}

          {error ? <Text style={styles.inlineError}>{error}</Text> : null}

          {loading ? (
            <ActivityIndicator
              style={styles.listLoader}
              color={COLORS.primaryDark}
            />
          ) : records.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Text style={styles.emptyIconText}>+</Text>
              </View>
              <Text style={styles.emptyTitle}>No feedings recorded yet</Text>
              <Text style={styles.emptyDescription}>
                Add your first feeding record to start tracking today's activity.
              </Text>
              <Pressable
                style={styles.primaryButton}
                onPress={openNewForm}
              >
                <Text style={styles.primaryButtonText}>Add first feeding</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.historyList}>
              {records.map((record) => (
                <View key={record.id} style={styles.recordCard}>
                  <View style={styles.recordTop}>
                    <View style={styles.recordTypeContainer}>
                      <View style={styles.recordDot} />
                      <Text style={styles.recordType}>
                        {TYPE_LABELS[record.feedingType]}
                      </Text>
                    </View>

                    <Text style={styles.recordTime}>
                      {formatTime(record.fedAt)}
                    </Text>
                  </View>

                  <View style={styles.recordBottom}>
                    <View>
                      <Text style={styles.recordAmount}>
                        {record.amountMl !== undefined
                          ? `${record.amountMl} ml`
                          : 'Amount not recorded'}
                      </Text>

                      {record.notes ? (
                        <Text style={styles.recordNotes}>{record.notes}</Text>
                      ) : null}
                    </View>

                    <View style={styles.recordActions}>
                      <Pressable
                        onPress={() => openEditForm(record)}
                        style={styles.actionButton}
                      >
                        <Text style={styles.editText}>Edit</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => confirmDelete(record)}
                        style={styles.actionButton}
                      >
                        <Text style={styles.deleteText}>Delete</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.footer}>
            Every little moment matters.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.muted,
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backButtonText: {
    fontSize: 32,
    lineHeight: 36,
    color: COLORS.text,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: COLORS.primaryDark,
    marginBottom: 4,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 3,
  },
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 28,
  },
  summaryEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.muted,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
  },
  summaryMetric: {
    flex: 1,
  },
  summaryNumber: {
    fontSize: 34,
    fontWeight: '800',
    color: COLORS.text,
  },
  summaryLabel: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 4,
  },
  summaryDivider: {
    width: 1,
    height: 48,
    backgroundColor: COLORS.border,
    marginHorizontal: 18,
  },
  summaryDate: {
    marginTop: 18,
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },
  addButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 13,
  },
  addButtonText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: COLORS.white,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
  },
  formTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 18,
  },
  fieldLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 9,
    marginTop: 12,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.paleLavender,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  typeOptionSelected: {
    backgroundColor: COLORS.paleBlue,
    borderColor: COLORS.primaryDark,
  },
  typeOptionText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  typeOptionTextSelected: {
    color: COLORS.text,
    fontWeight: '800',
  },
  input: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
    fontSize: 14,
  },
  notesInput: {
    minHeight: 80,
    paddingTop: 12,
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  cancelButtonText: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
  inlineError: {
    color: COLORS.danger,
    fontSize: 13,
    marginBottom: 12,
  },
  listLoader: {
    marginVertical: 30,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: COLORS.paleBlue,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyIconText: {
    color: COLORS.primaryDark,
    fontSize: 30,
    fontWeight: '400',
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 18,
  },
  historyList: {
    gap: 12,
  },
  recordCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  recordTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recordTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.primaryDark,
  },
  recordType: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  recordTime: {
    color: COLORS.muted,
    fontSize: 12,
  },
  recordBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 14,
  },
  recordAmount: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
  },
  recordNotes: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 5,
    maxWidth: 180,
  },
  recordActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    paddingVertical: 5,
  },
  editText: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: '700',
  },
  deleteText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '700',
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 14,
    marginBottom: 18,
    textAlign: 'center',
  },
  backText: {
    color: COLORS.primaryDark,
    marginTop: 18,
    fontWeight: '700',
  },
  footer: {
    color: COLORS.muted,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 30,
  },
});
