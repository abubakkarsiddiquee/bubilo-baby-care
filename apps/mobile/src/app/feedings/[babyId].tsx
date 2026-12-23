
import { useCallback, useState } from 'react';

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';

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

import { FeedingReminderCard } from '@/features/feedings/feeding-reminder-card';

import {
  resetFeedingReminderAfterRecord,
} from '@/features/feedings/feeding-reminder-service';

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

const TYPE_LABELS: Record<FeedingType, string> = {
  formula: 'Formula',
  breast_milk: 'Breast Milk',
  solid_food: 'Solid Food',
  other: 'Other',
};

function getLocalDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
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

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = getLocalDate();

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
        getFeedings(babyId, today, timeZone, tokens.accessToken),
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
  }, [babyId, router, today, timeZone]);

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
      Alert.alert(
        'Invalid amount',
        'Enter an amount between 0 and 2000 ml.',
      );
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

        // Reset the local feeding reminder after a new record.
        try {
          await resetFeedingReminderAfterRecord(
            babyId,
            baby?.name ?? 'your baby',
          );
        } catch {
          Alert.alert(
            'Feeding saved',
            'Your feeding record was saved, but the reminder could not be rescheduled. Please check notification permissions.',
          );
        }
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
        <ActivityIndicator size="large" color={colors.primary} />

        <AppText
          color="textSecondary"
          style={styles.loadingText}
        >
          Loading feeding tracker...
        </AppText>
      </SafeAreaView>
    );
  }

  if (error && !baby) {
    return (
      <SafeAreaView style={styles.centered}>
        <AppText
          color="danger"
          style={styles.errorText}
        >
          {error}
        </AppText>

        <AppButton
          title="Try again"
          onPress={() => void loadData()}
        />

        <Pressable
          onPress={() => router.back()}
          style={styles.backLink}
        >
          <AppText color="primary" variant="label">
            Go back
          </AppText>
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
            <Pressable
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <AppText variant="heading" color="primary">
                ‹
              </AppText>
            </Pressable>

            <View style={styles.headerText}>
              <AppText variant="label" color="accentDark">
                BUBILO CARE
              </AppText>

              <AppText variant="heading">
                Feeding Tracker
              </AppText>

              <AppText variant="caption" color="textSecondary">
                {baby?.name ?? 'Baby'} · Daily feeding activity
              </AppText>
            </View>
          </View>

          <AppCard style={styles.summaryCard}>
            <AppText variant="label" color="textSecondary">
              TODAY'S SUMMARY
            </AppText>

            <View style={styles.summaryRow}>
              <View style={styles.summaryMetric}>
                <AppText
                  variant="heading"
                  color="primary"
                  style={styles.summaryNumber}
                  tabularNums
                >
                  {records.length}
                </AppText>

                <AppText variant="caption" color="textSecondary">
                  Feedings
                </AppText>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryMetric}>
                <AppText
                  variant="heading"
                  color="primary"
                  style={styles.summaryNumber}
                  tabularNums
                >
                  {totalAmount}
                </AppText>

                <AppText variant="caption" color="textSecondary">
                  Total ml
                </AppText>
              </View>
            </View>

            <AppText
              variant="caption"
              color="accentDark"
              style={styles.summaryDate}
            >
              {today}
            </AppText>
          </AppCard>

          {/* Feeding reminder settings */}
          {baby && babyId ? (
            <FeedingReminderCard
              babyId={babyId}
              babyName={baby.name}
            />
          ) : null}

          <View style={styles.sectionHeader}>
            <View style={styles.sectionInfo}>
              <AppText variant="title">
                Feeding history
              </AppText>

              <AppText variant="caption" color="textSecondary">
                Records for today
              </AppText>
            </View>

            <AppButton
              title="+ Add feeding"
              onPress={openNewForm}
            />
          </View>

          {formVisible && (
            <AppCard style={styles.formCard}>
              <AppText variant="subtitle" style={styles.formTitle}>
                {editingId ? 'Edit feeding' : 'New feeding'}
              </AppText>

              <AppText variant="label" style={styles.fieldLabel}>
                Feeding type
              </AppText>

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
                      <AppText
                        variant="label"
                        color={selected ? 'primary' : 'textSecondary'}
                      >
                        {TYPE_LABELS[type]}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <AppText variant="label" style={styles.fieldLabel}>
                Amount (ml)
              </AppText>

              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="Enter amount"
                placeholderTextColor={colors.textSecondary}
                keyboardType="decimal-pad"
                selectionColor={colors.primary}
              />

              <AppText variant="label" style={styles.fieldLabel}>
                Notes (optional)
              </AppText>

              <TextInput
                style={[styles.input, styles.notesInput]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Add a note..."
                placeholderTextColor={colors.textSecondary}
                multiline
                maxLength={500}
                textAlignVertical="top"
                selectionColor={colors.primary}
              />

              <View style={styles.formActions}>
                <AppButton
                  title="Cancel"
                  variant="ghost"
                  onPress={resetForm}
                  disabled={saving}
                />

                <AppButton
                  title={editingId ? 'Save changes' : 'Save feeding'}
                  onPress={() => void handleSave()}
                  loading={saving}
                  style={styles.saveButton}
                />
              </View>
            </AppCard>
          )}

          {error ? (
            <AppText
              color="danger"
              style={styles.inlineError}
            >
              {error}
            </AppText>
          ) : null}

          {loading ? (
            <ActivityIndicator
              style={styles.listLoader}
              color={colors.primary}
            />
          ) : records.length === 0 ? (
            <AppCard style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <AppText variant="heading" color="primary">
                  +
                </AppText>
              </View>

              <AppText variant="subtitle">
                No feedings recorded yet
              </AppText>

              <AppText
                color="textSecondary"
                style={styles.emptyDescription}
              >
                Add your first feeding record to start tracking today's activity.
              </AppText>

              <AppButton
                title="Add first feeding"
                onPress={openNewForm}
              />
            </AppCard>
          ) : (
            <View style={styles.historyList}>
              {records.map((record) => (
                <AppCard
                  key={record.id}
                  style={styles.recordCard}
                >
                  <View style={styles.recordTop}>
                    <View style={styles.recordTypeContainer}>
                      <View style={styles.recordDot} />

                      <AppText variant="label">
                        {TYPE_LABELS[record.feedingType]}
                      </AppText>
                    </View>

                    <AppText
                      variant="caption"
                      color="textSecondary"
                    >
                      {formatTime(record.fedAt)}
                    </AppText>
                  </View>

                  <View style={styles.recordBottom}>
                    <View style={styles.recordDetails}>
                      <AppText variant="subtitle">
                        {record.amountMl !== undefined
                          ? `${record.amountMl} ml`
                          : 'Amount not recorded'}
                      </AppText>

                      {record.notes ? (
                        <AppText
                          variant="caption"
                          color="textSecondary"
                          style={styles.recordNotes}
                        >
                          {record.notes}
                        </AppText>
                      ) : null}
                    </View>

                    <View style={styles.recordActions}>
                      <Pressable
                        onPress={() => openEditForm(record)}
                        style={styles.actionButton}
                      >
                        <AppText
                          variant="label"
                          color="primary"
                        >
                          Edit
                        </AppText>
                      </Pressable>

                      <Pressable
                        onPress={() => confirmDelete(record)}
                        style={styles.actionButton}
                      >
                        <AppText
                          variant="label"
                          color="danger"
                        >
                          Delete
                        </AppText>
                      </Pressable>
                    </View>
                  </View>
                </AppCard>
              ))}
            </View>
          )}

          <AppText
            variant="caption"
            color="textSecondary"
            style={styles.footer}
          >
            Every little moment matters.
          </AppText>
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
    backgroundColor: colors.background,
  },

  content: {
    padding: spacing.xl,
    paddingBottom: spacing['5xl'],
  },

  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing['2xl'],
  },

  loadingText: {
    marginTop: spacing.md,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing['2xl'],
  },

  backButton: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },

  headerText: {
    flex: 1,
    gap: spacing.xs,
  },

  summaryCard: {
    padding: spacing['2xl'],
    marginBottom: spacing['2xl'],
  },

  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xl,
  },

  summaryMetric: {
    flex: 1,
  },

  summaryNumber: {
    fontSize: typography.sizes['4xl'],
  },

  summaryDivider: {
    width: 1,
    height: 48,
    backgroundColor: colors.border,
    marginHorizontal: spacing.lg,
  },

  summaryDate: {
    marginTop: spacing.lg,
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

  formCard: {
    marginBottom: spacing.xl,
  },

  formTitle: {
    marginBottom: spacing.md,
  },

  fieldLabel: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },

  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },

  typeOption: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },

  typeOptionSelected: {
    backgroundColor: colors.accentSurface,
    borderColor: colors.accent,
  },

  input: {
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: typography.sizes.md,
  },

  notesInput: {
    minHeight: 80,
    paddingTop: spacing.md,
  },

  formActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },

  saveButton: {
    minWidth: 140,
  },

  inlineError: {
    marginBottom: spacing.md,
  },

  listLoader: {
    marginVertical: spacing['3xl'],
  },

  emptyCard: {
    alignItems: 'center',
    padding: spacing['2xl'],
  },

  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },

  emptyDescription: {
    textAlign: 'center',
    lineHeight: 20,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },

  historyList: {
    gap: spacing.md,
  },

  recordCard: {
    padding: spacing.lg,
  },

  recordTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  recordTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },

  recordDot: {
    width: 9,
    height: 9,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
  },

  recordBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: spacing.md,
    gap: spacing.sm,
  },

  recordDetails: {
    flex: 1,
  },

  recordNotes: {
    marginTop: spacing.xs,
  },

  recordActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },

  actionButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },

  errorText: {
    textAlign: 'center',
    marginBottom: spacing.lg,
  },

  backLink: {
    marginTop: spacing.lg,
    padding: spacing.sm,
  },

  footer: {
    textAlign: 'center',
    marginTop: spacing['3xl'],
  },
});
