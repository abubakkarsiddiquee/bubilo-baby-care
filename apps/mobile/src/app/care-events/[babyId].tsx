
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
import { CARE_EVENT_TYPES } from '@bubilo/shared';

import { AppText } from '@/components/ui';
import { getBabies } from '@/features/babies/baby-service';
import type { BabyProfile } from '@/features/babies/baby-types';
import {
  createCareEvent,
  deleteCareEvent,
  getCareEvents,
  updateCareEvent,
} from '@/features/care-events/care-event-service';
import { calculateCareEventSummary } from '@/features/care-events/care-event-summary';
import type {
  CareEventRecord,
  CareEventType,
} from '@/features/care-events/care-event-types';
import { getTokens } from '@/lib/storage/token-storage';
import { colors, radius, spacing, typography } from '@/theme';

const EVENT_LABELS: Record<CareEventType, string> = {
  vomiting: 'Vomiting',
  urination: 'Urination',
  bowel_movement: 'Bowel Movement',
  diaper_change: 'Diaper Change',
};

const EVENT_DESCRIPTIONS: Record<CareEventType, string> = {
  vomiting: 'Record when your baby vomits.',
  urination: 'Record a urination event.',
  bowel_movement: 'Record a bowel movement.',
  diaper_change: 'Record a diaper change and its contents.',
};

function getLocalDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const values: Record<string, string> = {};

  for (const part of parts) {
    values[part.type] = part.value;
  }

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

export default function CareEventsScreen() {
  const router = useRouter();
  const { babyId: routeBabyId } = useLocalSearchParams<{
    babyId: string | string[];
  }>();

  const babyId = Array.isArray(routeBabyId)
    ? routeBabyId[0]
    : routeBabyId;

  const [baby, setBaby] = useState<BabyProfile | null>(null);
  const [events, setEvents] = useState<CareEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formVisible, setFormVisible] = useState(false);
  const [editingEvent, setEditingEvent] =
    useState<CareEventRecord | null>(null);

  const [eventType, setEventType] =
    useState<CareEventType>('vomiting');
  const [notes, setNotes] = useState('');
  const [hasUrine, setHasUrine] = useState(false);
  const [hasStool, setHasStool] = useState(false);

  const today = getLocalDate();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const loadData = useCallback(async () => {
    if (!babyId) {
      setError('Baby profile could not be identified.');
      setLoading(false);
      return;
    }

    try {
      setError(null);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        router.replace('/login');
        return;
      }

      const babies = await getBabies(tokens.accessToken);
      const selectedBaby = babies.find(
        (item) => item.id === babyId,
      );

      if (!selectedBaby) {
        setBaby(null);
        setError('Baby profile not found.');
        return;
      }

      setBaby(selectedBaby);

      const records = await getCareEvents(
        babyId,
        today,
        timeZone,
        tokens.accessToken,
      );

      setEvents(
        [...records].sort(
          (a, b) =>
            new Date(b.occurredAt).getTime() -
            new Date(a.occurredAt).getTime(),
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load care events.',
      );
    } finally {
      setLoading(false);
    }
  }, [babyId, router, today, timeZone]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadData();
    }, [loadData]),
  );

  const summary = calculateCareEventSummary(events);

  function resetForm() {
    setEditingEvent(null);
    setEventType('vomiting');
    setNotes('');
    setHasUrine(false);
    setHasStool(false);
    setFormVisible(false);
  }

  function openCreateForm() {
    setEditingEvent(null);
    setEventType('vomiting');
    setNotes('');
    setHasUrine(false);
    setHasStool(false);
    setFormVisible(true);
  }

  function openEditForm(event: CareEventRecord) {
    setEditingEvent(event);
    setEventType(event.eventType);
    setNotes(event.notes ?? '');
    setHasUrine(event.hasUrine ?? false);
    setHasStool(event.hasStool ?? false);
    setFormVisible(true);
  }

  async function handleSave() {
    if (!babyId) return;

    if (
      eventType === 'diaper_change' &&
      !hasUrine &&
      !hasStool
    ) {
      Alert.alert(
        'Select diaper contents',
        'Select urine, stool, or both before saving.',
      );
      return;
    }

    try {
      setSaving(true);

      const tokens = await getTokens();

      if (!tokens?.accessToken) {
        router.replace('/login');
        return;
      }

      const trimmedNotes = notes.trim();

      if (editingEvent) {
        await updateCareEvent(
          babyId,
          editingEvent.id,
          {
            eventType,
            notes: trimmedNotes,
            ...(eventType === 'diaper_change'
              ? { hasUrine, hasStool }
              : {}),
          },
          tokens.accessToken,
        );
      } else {
        await createCareEvent(
          {
            babyId,
            eventType,
            occurredAt: new Date().toISOString(),
            notes: trimmedNotes || undefined,
            ...(eventType === 'diaper_change'
              ? { hasUrine, hasStool }
              : {}),
          },
          tokens.accessToken,
        );
      }

      resetForm();
      await loadData();
    } catch (err) {
      Alert.alert(
        'Unable to save',
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(event: CareEventRecord) {
    Alert.alert(
      'Delete care event?',
      `Are you sure you want to delete this ${EVENT_LABELS[event.eventType].toLowerCase()} record?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const tokens = await getTokens();

              if (!tokens?.accessToken) {
                router.replace('/login');
                return;
              }

              await deleteCareEvent(
                babyId,
                event.id,
                tokens.accessToken,
              );

              await loadData();
            } catch (err) {
              Alert.alert(
                'Unable to delete',
                err instanceof Error
                  ? err.message
                  : 'Please try again.',
              );
            }
          },
        },
      ],
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText variant="body" color="textSecondary" style={styles.loadingText}>
          Loading care records...
        </AppText>
      </SafeAreaView>
    );
  }

  if (error && !baby) {
    return (
      <SafeAreaView style={styles.centered}>
        <AppText variant="title">Unable to open Care Tracking</AppText>
        <AppText
          variant="body"
          color="textSecondary"
          style={styles.centerText}
        >
          {error}
        </AppText>
        <Pressable style={styles.primaryButton} onPress={loadData}>
          <AppText variant="label" color="white">
            Try Again
          </AppText>
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <AppText variant="label" color="primary">
            Go Back
          </AppText>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              style={styles.backButton}
              accessibilityRole="button"
            >
              <AppText variant="label" color="primary">
                ‹ Back
              </AppText>
            </Pressable>

            <AppText variant="heading">Care Tracking</AppText>
            <AppText variant="body" color="textSecondary">
              {baby?.name ?? 'Baby'} · {formatDate(today + 'T00:00:00')}
            </AppText>
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <AppText variant="body" color="danger">
                {error}
              </AppText>
              <Pressable onPress={loadData}>
                <AppText variant="label" color="primary">
                  Retry
                </AppText>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.sectionHeader}>
            <AppText variant="title">Today's Summary</AppText>
            <AppText variant="caption" color="textSecondary">
              {summary.totalEvents} total records
            </AppText>
          </View>

          <View style={styles.summaryGrid}>
            <SummaryCard
              label="Vomiting"
              count={summary.vomitingCount}
              symbol="V"
            />
            <SummaryCard
              label="Urination"
              count={summary.urinationCount}
              symbol="U"
            />
            <SummaryCard
              label="Bowel Movement"
              count={summary.bowelMovementCount}
              symbol="B"
            />
            <SummaryCard
              label="Diaper Changes"
              count={summary.diaperChangeCount}
              symbol="D"
            />
          </View>

          <View style={styles.actionHeader}>
            <AppText variant="title">
              {formVisible
                ? editingEvent
                  ? 'Edit Care Event'
                  : 'Add Care Event'
                : 'Care Records'}
            </AppText>

            {!formVisible ? (
              <Pressable
                style={styles.smallPrimaryButton}
                onPress={openCreateForm}
              >
                <AppText variant="label" color="white">
                  + Add Event
                </AppText>
              </Pressable>
            ) : null}
          </View>

          {formVisible ? (
            <View style={styles.card}>
              <AppText variant="subtitle">
                {editingEvent ? 'Update event details' : 'Select event type'}
              </AppText>

              <View style={styles.typeList}>
                {CARE_EVENT_TYPES.map((type) => (
                  <Pressable
                    key={type}
                    onPress={() => setEventType(type)}
                    style={[
                      styles.typeOption,
                      eventType === type && styles.typeOptionSelected,
                    ]}
                  >
                    <View style={styles.typeOptionText}>
                      <AppText
                        variant="label"
                        color={eventType === type ? 'primary' : 'text'}
                      >
                        {EVENT_LABELS[type]}
                      </AppText>
                      <AppText
                        variant="caption"
                        color="textSecondary"
                      >
                        {EVENT_DESCRIPTIONS[type]}
                      </AppText>
                    </View>

                    <View
                      style={[
                        styles.radio,
                        eventType === type && styles.radioSelected,
                      ]}
                    >
                      {eventType === type ? (
                        <View style={styles.radioInner} />
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>

              {eventType === 'diaper_change' ? (
                <View style={styles.fieldGroup}>
                  <AppText variant="label">Diaper contents</AppText>
                  <View style={styles.checkboxRow}>
                    <Pressable
                      onPress={() => setHasUrine((value) => !value)}
                      style={[
                        styles.checkboxOption,
                        hasUrine && styles.checkboxSelected,
                      ]}
                    >
                      <AppText
                        variant="label"
                        color={hasUrine ? 'white' : 'text'}
                      >
                        {hasUrine ? '✓ ' : ''}Urine
                      </AppText>
                    </Pressable>

                    <Pressable
                      onPress={() => setHasStool((value) => !value)}
                      style={[
                        styles.checkboxOption,
                        hasStool && styles.checkboxSelected,
                      ]}
                    >
                      <AppText
                        variant="label"
                        color={hasStool ? 'white' : 'text'}
                      >
                        {hasStool ? '✓ ' : ''}Stool
                      </AppText>
                    </Pressable>
                  </View>
                  <AppText variant="caption" color="textSecondary">
                    Select at least one option.
                  </AppText>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <AppText variant="label">Notes (optional)</AppText>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Add any additional details..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  maxLength={500}
                  textAlignVertical="top"
                  style={styles.notesInput}
                />
                <AppText
                  variant="caption"
                  color="textSecondary"
                  style={styles.characterCount}
                >
                  {notes.length}/500
                </AppText>
              </View>

              <Pressable
                onPress={handleSave}
                disabled={saving}
                style={[
                  styles.primaryButton,
                  saving && styles.disabledButton,
                ]}
              >
                {saving ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <AppText variant="label" color="white">
                    {editingEvent ? 'Save Changes' : 'Save Event'}
                  </AppText>
                )}
              </Pressable>

              <Pressable
                onPress={resetForm}
                disabled={saving}
                style={styles.cancelButton}
              >
                <AppText variant="label" color="textSecondary">
                  Cancel
                </AppText>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.sectionHeader}>
            <AppText variant="title">Today's History</AppText>
            <AppText variant="caption" color="textSecondary">
              {events.length} records
            </AppText>
          </View>

          {events.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <AppText variant="title" color="primary">
                  +
                </AppText>
              </View>
              <AppText variant="subtitle">No care events yet</AppText>
              <AppText
                variant="body"
                color="textSecondary"
                style={styles.emptyDescription}
              >
                Start tracking your baby's care activities by adding the first event.
              </AppText>
              <Pressable
                style={styles.primaryButton}
                onPress={openCreateForm}
              >
                <AppText variant="label" color="white">
                  Add First Event
                </AppText>
              </Pressable>
            </View>
          ) : (
            <View style={styles.historyList}>
              {events.map((event) => (
                <View key={event.id} style={styles.eventCard}>
                  <View style={styles.eventTopRow}>
                    <View style={styles.eventTitleGroup}>
                      <View style={styles.eventDot} />
                      <View style={styles.flex}>
                        <AppText variant="subtitle">
                          {EVENT_LABELS[event.eventType]}
                        </AppText>
                        <AppText
                          variant="caption"
                          color="textSecondary"
                        >
                          {formatTime(event.occurredAt)}
                        </AppText>
                      </View>
                    </View>

                    <View style={styles.eventActions}>
                      <Pressable
                        onPress={() => openEditForm(event)}
                        hitSlop={8}
                      >
                        <AppText variant="label" color="primary">
                          Edit
                        </AppText>
                      </Pressable>
                      <Pressable
                        onPress={() => handleDelete(event)}
                        hitSlop={8}
                      >
                        <AppText variant="label" color="danger">
                          Delete
                        </AppText>
                      </Pressable>
                    </View>
                  </View>

                  {event.eventType === 'diaper_change' ? (
                    <View style={styles.eventTags}>
                      {event.hasUrine ? (
                        <View style={styles.eventTag}>
                          <AppText variant="caption" color="primary">
                            Urine
                          </AppText>
                        </View>
                      ) : null}
                      {event.hasStool ? (
                        <View style={styles.eventTag}>
                          <AppText variant="caption" color="primary">
                            Stool
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  {event.notes ? (
                    <AppText
                      variant="body"
                      color="textSecondary"
                      style={styles.eventNotes}
                    >
                      {event.notes}
                    </AppText>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SummaryCard({
  label,
  count,
  symbol,
}: {
  label: string;
  count: number;
  symbol: string;
}) {
  return (
    <View style={styles.summaryCard}>
      <View style={styles.summaryCardTop}>
        <View style={styles.summarySymbol}>
          <AppText variant="label" color="primary">
            {symbol}
          </AppText>
        </View>
        <AppText variant="heading" tabularNums>
          {count}
        </AppText>
      </View>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: spacing.md,
  },
  centerText: {
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  container: {
    padding: spacing.lg,
    paddingBottom: spacing['5xl'],
    gap: spacing.lg,
  },
  header: {
    gap: spacing.xs,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  summaryCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  summaryCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summarySymbol: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  smallPrimaryButton: {
    backgroundColor: colors.button,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  typeList: {
    gap: spacing.sm,
  },
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  typeOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceSecondary,
  },
  typeOptionText: {
    flex: 1,
    gap: spacing.xs,
    paddingRight: spacing.sm,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  fieldGroup: {
    gap: spacing.sm,
  },
  checkboxRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  checkboxOption: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  notesInput: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    color: colors.text,
    fontSize: typography.sizes.md,
    backgroundColor: colors.surface,
  },
  characterCount: {
    textAlign: 'right',
  },
  primaryButton: {
    backgroundColor: colors.button,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  disabledButton: {
    opacity: 0.6,
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyDescription: {
    textAlign: 'center',
  },
  historyList: {
    gap: spacing.md,
  },
  eventCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  eventTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  eventTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  eventDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
  },
  eventActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  eventTags: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  eventTag: {
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  eventNotes: {
    paddingTop: spacing.xs,
  },
  errorBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
});
