
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Redirect, useFocusEffect } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

import { AppCard, AppText } from '@/components/ui';

import { getBabies } from '@/features/babies/baby-service';
import type { BabyProfile } from '@/features/babies/baby-types';

import { getFeedings } from '@/features/feedings/feeding-service';
import type { FeedingRecord } from '@/features/feedings/feeding-types';

import { getCareEvents } from '@/features/care-events/care-event-service';
import type { CareEventRecord } from '@/features/care-events/care-event-types';
import { calculateCareEventSummary } from '@/features/care-events/care-event-summary';

import { getTokens } from '@/lib/storage/token-storage';
import { useAuth } from '@/providers/auth-provider';

import { colors, radius, spacing } from '@/theme';

type TimelineItem =
  | {
      id: string;
      type: 'feeding';
      timestamp: string;
      record: FeedingRecord;
    }
  | {
      id: string;
      type: 'care';
      timestamp: string;
      record: CareEventRecord;
    };

function getLocalDate(timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function changeDate(date: string, amount: number): string {
  const [year, month, day] = date.split('-').map(Number);

  const nextDate = new Date(
    Date.UTC(year, month - 1, day + amount),
  );

  return nextDate.toISOString().slice(0, 10);
}

function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);

  return new Date(year, month - 1, day, 12).toLocaleDateString(
    undefined,
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    },
  );
}

function formatMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);

  return new Date(year, monthNumber - 1, 1).toLocaleDateString(
    undefined,
    {
      month: 'long',
      year: 'numeric',
    },
  );
}

function changeMonth(month: string, amount: number): string {
  const [year, monthNumber] = month.split('-').map(Number);

  const date = new Date(
    Date.UTC(year, monthNumber - 1 + amount, 1),
  );

  return date.toISOString().slice(0, 7);
}

function getCalendarDays(month: string): (string | null)[] {
  const [year, monthNumber] = month.split('-').map(Number);

  const firstDay = new Date(
    Date.UTC(year, monthNumber - 1, 1),
  ).getUTCDay();

  const daysInMonth = new Date(
    Date.UTC(year, monthNumber, 0),
  ).getUTCDate();

  const mondayOffset = (firstDay + 6) % 7;

  return Array.from({ length: 42 }, (_, index) => {
    const day = index - mondayOffset + 1;

    if (day < 1 || day > daysInMonth) {
      return null;
    }

    return `${month}-${String(day).padStart(2, '0')}`;
  });
}

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getFeedingLabel(type: FeedingRecord['feedingType']): string {
  switch (type) {
    case 'formula':
      return 'Formula feeding';
    case 'breast_milk':
      return 'Breast milk';
    case 'solid_food':
      return 'Solid food';
    case 'other':
      return 'Other feeding';
    default:
      return 'Feeding';
  }
}

function getCareLabel(type: CareEventRecord['eventType']): string {
  switch (type) {
    case 'vomiting':
      return 'Vomiting';
    case 'urination':
      return 'Urination';
    case 'bowel_movement':
      return 'Bowel movement';
    case 'diaper_change':
      return 'Diaper change';
    default:
      return 'Care activity';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getRecordDescription(item: TimelineItem): string {
  if (item.type === 'feeding') {
    return item.record.amountMl !== undefined
      ? `${item.record.amountMl} ml`
      : 'Amount not recorded';
  }

  if (item.record.eventType === 'diaper_change') {
    return [
      item.record.hasUrine ? 'Urine' : null,
      item.record.hasStool ? 'Stool' : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'No details recorded';
  }

  return '';
}

function createReportHtml(params: {
  babyName: string;
  date: string;
  timeZone: string;
  timeline: TimelineItem[];
  totalMl: number;
  careSummary: ReturnType<typeof calculateCareEventSummary>;
  feedingCount: number;
}): string {
  const {
    babyName,
    date,
    timeZone,
    timeline,
    totalMl,
    careSummary,
    feedingCount,
  } = params;

  const recordsHtml = timeline.length
    ? timeline
        .map((item) => {
          const title =
            item.type === 'feeding'
              ? getFeedingLabel(item.record.feedingType)
              : getCareLabel(item.record.eventType);

          const description = getRecordDescription(item);

          const notes = item.record.notes
            ? `<p class="notes">${escapeHtml(item.record.notes)}</p>`
            : '';

          return `
            <tr>
              <td>${escapeHtml(formatTime(item.timestamp))}</td>
              <td>${escapeHtml(title)}</td>
              <td>${escapeHtml(description || '—')}</td>
              <td>${notes || '—'}</td>
            </tr>
          `;
        })
        .join('')
    : `
      <tr>
        <td colspan="4" class="empty">
          No records were recorded for this day.
        </td>
      </tr>
    `;

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />

        <style>
          * {
            box-sizing: border-box;
          }

          body {
            font-family: Arial, sans-serif;
            color: #24332d;
            padding: 28px;
            font-size: 12px;
          }

          h1 {
            color: #18845b;
            margin-bottom: 5px;
            font-size: 25px;
          }

          .subtitle {
            color: #718078;
            margin-bottom: 24px;
          }

          .details {
            border: 1px solid #e1e9e4;
            border-radius: 8px;
            padding: 14px;
            margin-bottom: 22px;
          }

          .details p {
            margin: 5px 0;
          }

          h2 {
            font-size: 16px;
            margin: 22px 0 12px;
          }

          .summary {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
          }

          .metric {
            width: 31%;
            border: 1px solid #e1e9e4;
            border-radius: 8px;
            padding: 12px;
            margin-bottom: 6px;
          }

          .metric strong {
            display: block;
            font-size: 19px;
            color: #18845b;
            margin-bottom: 5px;
          }

          .metric span {
            color: #718078;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 12px;
          }

          th, td {
            text-align: left;
            border-bottom: 1px solid #e6ece8;
            padding: 10px 7px;
            vertical-align: top;
            word-break: break-word;
          }

          th {
            background: #f1f6f3;
            color: #365247;
          }

          .notes {
            margin: 0;
          }

          .empty {
            text-align: center;
            color: #718078;
            padding: 24px;
          }

          .footer {
            margin-top: 28px;
            padding-top: 12px;
            border-top: 1px solid #e1e9e4;
            color: #829088;
            font-size: 10px;
          }
        </style>
      </head>

      <body>
        <h1>Bubilo</h1>
        <p class="subtitle">Baby Care Daily Report</p>

        <div class="details">
          <p><strong>Baby:</strong> ${escapeHtml(babyName)}</p>
          <p><strong>Date:</strong> ${escapeHtml(formatDate(date))}</p>
          <p><strong>Timezone:</strong> ${escapeHtml(timeZone)}</p>
        </div>

        <h2>Daily Summary</h2>

        <div class="summary">
          <div class="metric">
            <strong>${feedingCount}</strong>
            <span>Feedings</span>
          </div>

          <div class="metric">
            <strong>${totalMl} ml</strong>
            <span>Total feeding amount</span>
          </div>

          <div class="metric">
            <strong>${careSummary.vomitingCount}</strong>
            <span>Vomiting</span>
          </div>

          <div class="metric">
            <strong>${careSummary.urinationCount}</strong>
            <span>Urination</span>
          </div>

          <div class="metric">
            <strong>${careSummary.bowelMovementCount}</strong>
            <span>Bowel movements</span>
          </div>

          <div class="metric">
            <strong>${careSummary.diaperChangeCount}</strong>
            <span>Diaper changes</span>
          </div>
        </div>

        <h2>Activity Timeline</h2>

        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Activity</th>
              <th>Details</th>
              <th>Notes</th>
            </tr>
          </thead>

          <tbody>
            ${recordsHtml}
          </tbody>
        </table>

        <div class="footer">
          Generated by Bubilo · ${escapeHtml(formatDate(date))}
        </div>
      </body>
    </html>
  `;
}

export default function HistoryTabScreen() {
  const { user, isLoading: authLoading } = useAuth();

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = getLocalDate(timeZone);

  const [babies, setBabies] = useState<BabyProfile[]>([]);
  const [selectedBabyId, setSelectedBabyId] = useState('');

  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(
    today.slice(0, 7),
  );

  const [feedings, setFeedings] = useState<FeedingRecord[]>([]);
  const [careEvents, setCareEvents] = useState<CareEventRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const calendarDays = useMemo(
    () => getCalendarDays(calendarMonth),
    [calendarMonth],
  );

  useEffect(() => {
    setCalendarMonth(selectedDate.slice(0, 7));
  }, [selectedDate]);

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        return undefined;
      }

      let active = true;

      async function loadBabies() {
        try {
          setError(null);

          const tokens = await getTokens();

          if (!tokens?.accessToken) {
            throw new Error(
              'Your session has expired. Please sign in again.',
            );
          }

          const result = await getBabies(tokens.accessToken);

          if (!active) {
            return;
          }

          setBabies(result);

          setSelectedBabyId((currentId) => {
            if (
              currentId &&
              result.some((baby) => baby.id === currentId)
            ) {
              return currentId;
            }

            return result[0]?.id ?? '';
          });

          setRefreshKey((current) => current + 1);
        } catch (err) {
          if (active) {
            setError(
              err instanceof Error
                ? err.message
                : 'Unable to load baby profiles.',
            );
          }
        }
      }

      void loadBabies();

      return () => {
        active = false;
      };
    }, [user]),
  );

  useEffect(() => {
    if (!user || !selectedBabyId) {
      setFeedings([]);
      setCareEvents([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    let active = true;

    async function loadHistory() {
      try {
        setLoading(true);
        setError(null);

        const tokens = await getTokens();

        if (!tokens?.accessToken) {
          throw new Error(
            'Your session has expired. Please sign in again.',
          );
        }

        const [feedingRecords, careRecords] = await Promise.all([
          getFeedings(
            selectedBabyId,
            selectedDate,
            timeZone,
            tokens.accessToken,
          ),
          getCareEvents(
            selectedBabyId,
            selectedDate,
            timeZone,
            tokens.accessToken,
          ),
        ]);

        if (!active) {
          return;
        }

        setFeedings(feedingRecords);
        setCareEvents(careRecords);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load history.',
          );
        }
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadHistory();

    return () => {
      active = false;
    };
  }, [
    user,
    selectedBabyId,
    selectedDate,
    timeZone,
    refreshKey,
  ]);

  const timeline = useMemo<TimelineItem[]>(() => {
    const feedingItems: TimelineItem[] = feedings.map((record) => ({
      id: `feeding-${record.id}`,
      type: 'feeding',
      timestamp: record.fedAt,
      record,
    }));

    const careItems: TimelineItem[] = careEvents.map((record) => ({
      id: `care-${record.id}`,
      type: 'care',
      timestamp: record.occurredAt,
      record,
    }));

    return [...feedingItems, ...careItems].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() -
        new Date(a.timestamp).getTime(),
    );
  }, [feedings, careEvents]);

  const careSummary = useMemo(
    () => calculateCareEventSummary(careEvents),
    [careEvents],
  );

  const totalMl = useMemo(
    () =>
      feedings.reduce(
        (total, record) => total + (record.amountMl ?? 0),
        0,
      ),
    [feedings],
  );

  const selectedBaby = babies.find(
    (baby) => baby.id === selectedBabyId,
  );

  const isToday = selectedDate === today;
  const isFutureDate = selectedDate >= today;

  const refreshHistory = () => {
    setRefreshing(true);
    setRefreshKey((current) => current + 1);
  };

  const exportPdf = async (action: 'share' | 'download') => {
    if (!selectedBaby) {
      Alert.alert('No baby selected', 'Select a baby first.');
      return;
    }

    try {
      setExportingPdf(true);

      const html = createReportHtml({
        babyName: selectedBaby.name,
        date: selectedDate,
        timeZone,
        timeline,
        totalMl,
        careSummary,
        feedingCount: feedings.length,
      });

      // Generate the PDF and request Base64 data for Android SAF saving.
      const file = await Print.printToFileAsync({
        html,
        base64: action === 'download' && Platform.OS === 'android',
      });

      const safeBabyName = selectedBaby.name
        .replace(/[^a-z0-9-_]/gi, '-')
        .replace(/-+/g, '-');

      const fileName = `Bubilo-${safeBabyName}-${selectedDate}.pdf`;

      if (action === 'share') {
        const canShare = await Sharing.isAvailableAsync();

        if (!canShare) {
          Alert.alert(
            'Sharing unavailable',
            'Sharing is not available on this device.',
          );
          return;
        }

        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Bubilo Daily Report - ${selectedBaby.name}`,
          UTI: 'com.adobe.pdf',
        });

        return;
      }

      if (Platform.OS === 'android') {
        if (!file.base64) {
          throw new Error('Unable to read the generated PDF data.');
        }

        const permission =
          await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

        if (!permission.granted) {
          return;
        }

        // Android SAF expects the filename without the file extension.
        const fileNameWithoutExtension =
          `Bubilo-${safeBabyName}-${selectedDate}-${Date.now()}`;

        const destinationUri =
          await FileSystem.StorageAccessFramework.createFileAsync(
            permission.directoryUri,
            fileNameWithoutExtension,
            'application/pdf',
          );

        await FileSystem.writeAsStringAsync(
          destinationUri,
          file.base64,
          {
            encoding: FileSystem.EncodingType.Base64,
          },
        );

        Alert.alert(
          'PDF saved successfully',
          `${fileName} has been saved to your selected folder.`,
        );

        return;
      }

      if (Platform.OS === 'ios') {
        const canShare = await Sharing.isAvailableAsync();

        if (!canShare) {
          Alert.alert(
            'Saving unavailable',
            'The Files sharing option is not available on this device.',
          );
          return;
        }

        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Save Bubilo Report - ${selectedBaby.name}`,
          UTI: 'com.adobe.pdf',
        });

        return;
      }

      Alert.alert(
        'Unsupported platform',
        'PDF download is supported on Android and iOS.',
      );
    } catch (err) {
      Alert.alert(
        'PDF operation failed',
        err instanceof Error
          ? err.message
          : 'Unable to create or save the PDF report.',
      );
    } finally {
      setExportingPdf(false);
    }
  };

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

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshHistory}
          />
        }
      >
        <View style={styles.header}>
          <AppText variant="heading">History</AppText>

          <AppText variant="body" color="textSecondary">
            Review your baby's daily feeding and care records.
          </AppText>
        </View>

        {babies.length > 0 && (
          <View style={styles.section}>
            <AppText variant="subtitle">Select baby</AppText>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.babySelector}
            >
              {babies.map((baby) => {
                const selected = baby.id === selectedBabyId;

                return (
                  <Pressable
                    key={baby.id}
                    onPress={() => setSelectedBabyId(baby.id)}
                    style={[
                      styles.babyChip,
                      selected && styles.babyChipSelected,
                    ]}
                  >
                    <AppText
                      variant="label"
                      color={selected ? 'white' : 'text'}
                    >
                      {baby.name}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {selectedBaby && (
          <View style={styles.dateSection}>
            <View style={styles.dateNavigation}>
              <Pressable
                style={styles.dateButton}
                onPress={() =>
                  setSelectedDate((date) => changeDate(date, -1))
                }
              >
                <AppText variant="title" color="primary">
                  ‹
                </AppText>
              </Pressable>

              <View style={styles.dateInfo}>
                <AppText variant="label">
                  {isToday ? 'Today' : 'Selected date'}
                </AppText>

                <AppText
                  variant="subtitle"
                  style={styles.dateText}
                >
                  {formatDate(selectedDate)}
                </AppText>
              </View>

              <Pressable
                disabled={isFutureDate}
                style={[
                  styles.dateButton,
                  isFutureDate && styles.disabledButton,
                ]}
                onPress={() =>
                  setSelectedDate((date) => changeDate(date, 1))
                }
              >
                <AppText
                  variant="title"
                  color={isFutureDate ? 'textSecondary' : 'primary'}
                >
                  ›
                </AppText>
              </Pressable>
            </View>

            <Pressable
              onPress={() => setCalendarVisible((visible) => !visible)}
              style={styles.calendarToggle}
            >
              <AppText variant="label" color="primary">
                {calendarVisible ? 'Close calendar' : 'Choose date'}
              </AppText>
            </Pressable>

            {calendarVisible && (
              <View style={styles.calendar}>
                <View style={styles.calendarHeader}>
                  <Pressable
                    onPress={() =>
                      setCalendarMonth((month) => changeMonth(month, -1))
                    }
                    style={styles.calendarArrow}
                  >
                    <AppText variant="title" color="primary">
                      ‹
                    </AppText>
                  </Pressable>

                  <AppText variant="subtitle">
                    {formatMonth(calendarMonth)}
                  </AppText>

                  <Pressable
                    disabled={calendarMonth >= today.slice(0, 7)}
                    onPress={() =>
                      setCalendarMonth((month) => changeMonth(month, 1))
                    }
                    style={[
                      styles.calendarArrow,
                      calendarMonth >= today.slice(0, 7) &&
                        styles.disabledButton,
                    ]}
                  >
                    <AppText
                      variant="title"
                      color={
                        calendarMonth >= today.slice(0, 7)
                          ? 'textSecondary'
                          : 'primary'
                      }
                    >
                      ›
                    </AppText>
                  </Pressable>
                </View>

                <View style={styles.calendarGrid}>
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
                    (day) => (
                      <View key={day} style={styles.calendarCell}>
                        <AppText
                          variant="caption"
                          color="textSecondary"
                        >
                          {day}
                        </AppText>
                      </View>
                    ),
                  )}
                </View>

                <View style={styles.calendarGrid}>
                  {calendarDays.map((date, index) => {
                    if (!date) {
                      return (
                        <View
                          key={`empty-${index}`}
                          style={styles.calendarCell}
                        />
                      );
                    }

                    const day = Number(date.slice(-2));
                    const isSelected = date === selectedDate;
                    const isCurrentDay = date === today;
                    const isFuture = date > today;

                    return (
                      <Pressable
                        key={date}
                        disabled={isFuture}
                        onPress={() => {
                          setSelectedDate(date);
                          setCalendarVisible(false);
                        }}
                        style={[
                          styles.calendarCell,
                          styles.calendarDay,
                          isSelected && styles.calendarDaySelected,
                          isCurrentDay &&
                            !isSelected &&
                            styles.calendarToday,
                          isFuture && styles.calendarDayDisabled,
                        ]}
                      >
                        <AppText
                          variant="label"
                          color={isSelected ? 'white' : 'text'}
                        >
                          {day}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {!isToday && (
              <Pressable
                onPress={() => setSelectedDate(today)}
                style={styles.todayButton}
              >
                <AppText variant="label" color="primary">
                  Back to today
                </AppText>
              </Pressable>
            )}

            <View style={styles.pdfActions}>
              <Pressable
                disabled={loading || exportingPdf}
                onPress={() => void exportPdf('share')}
                style={[
                  styles.exportButton,
                  styles.pdfActionButton,
                  (loading || exportingPdf) && styles.disabledButton,
                ]}
              >
                {exportingPdf ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <AppText variant="label" color="white">
                    Share PDF
                  </AppText>
                )}
              </Pressable>

              <Pressable
                disabled={loading || exportingPdf}
                onPress={() => void exportPdf('download')}
                style={[
                  styles.downloadButton,
                  styles.pdfActionButton,
                  (loading || exportingPdf) && styles.disabledButton,
                ]}
              >
                <AppText variant="label" color="primary">
                  Download PDF
                </AppText>
              </Pressable>
            </View>
          </View>
        )}

        {!loading && babies.length === 0 && !error && (
          <AppCard style={styles.messageCard}>
            <AppText variant="subtitle">
              No baby profiles yet
            </AppText>

            <AppText color="textSecondary">
              Create a baby profile to start viewing history.
            </AppText>
          </AppCard>
        )}

        {selectedBaby && (
          <>
            <View style={styles.section}>
              <AppText variant="subtitle">Daily summary</AppText>

              {loading ? (
                <View style={styles.summaryLoading}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              ) : (
                <View style={styles.summaryGrid}>
                  <AppCard style={styles.summaryCard}>
                    <AppText variant="heading" color="primary" tabularNums>
                      {feedings.length}
                    </AppText>
                    <AppText variant="caption" color="textSecondary">
                      Feedings
                    </AppText>
                  </AppCard>

                  <AppCard style={styles.summaryCard}>
                    <AppText variant="heading" color="primary" tabularNums>
                      {totalMl}
                    </AppText>
                    <AppText variant="caption" color="textSecondary">
                      Total ml
                    </AppText>
                  </AppCard>

                  <AppCard style={styles.summaryCard}>
                    <AppText variant="heading" color="primary" tabularNums>
                      {careSummary.vomitingCount}
                    </AppText>
                    <AppText variant="caption" color="textSecondary">
                      Vomiting
                    </AppText>
                  </AppCard>

                  <AppCard style={styles.summaryCard}>
                    <AppText variant="heading" color="primary" tabularNums>
                      {careSummary.urinationCount}
                    </AppText>
                    <AppText variant="caption" color="textSecondary">
                      Urination
                    </AppText>
                  </AppCard>

                  <AppCard style={styles.summaryCard}>
                    <AppText variant="heading" color="primary" tabularNums>
                      {careSummary.bowelMovementCount}
                    </AppText>
                    <AppText variant="caption" color="textSecondary">
                      Bowel movements
                    </AppText>
                  </AppCard>

                  <AppCard style={styles.summaryCard}>
                    <AppText variant="heading" color="primary" tabularNums>
                      {careSummary.diaperChangeCount}
                    </AppText>
                    <AppText variant="caption" color="textSecondary">
                      Diaper changes
                    </AppText>
                  </AppCard>
                </View>
              )}
            </View>

            <View style={styles.timelineSection}>
              <View style={styles.timelineHeader}>
                <AppText variant="subtitle">
                  Activity timeline
                </AppText>

                <AppText variant="caption" color="textSecondary">
                  {timeline.length} records
                </AppText>
              </View>

              {loading ? (
                <View style={styles.stateContainer}>
                  <ActivityIndicator
                    size="large"
                    color={colors.primary}
                  />
                  <AppText color="textSecondary">
                    Loading history...
                  </AppText>
                </View>
              ) : error ? (
                <AppCard style={styles.messageCard}>
                  <AppText variant="subtitle">
                    Unable to load history
                  </AppText>

                  <AppText color="textSecondary">
                    {error}
                  </AppText>

                  <Pressable
                    style={styles.retryButton}
                    onPress={refreshHistory}
                  >
                    <AppText variant="label" color="white">
                      Try again
                    </AppText>
                  </Pressable>
                </AppCard>
              ) : timeline.length === 0 ? (
                <AppCard style={styles.messageCard}>
                  <AppText variant="subtitle">
                    No records for this day
                  </AppText>

                  <AppText color="textSecondary">
                    Feeding and care activities recorded for this date
                    will appear here.
                  </AppText>
                </AppCard>
              ) : (
                <View style={styles.timelineList}>
                  {timeline.map((item) => (
                    <AppCard
                      key={item.id}
                      style={styles.timelineCard}
                    >
                      <View style={styles.timelineRow}>
                        <View
                          style={[
                            styles.timelineIndicator,
                            item.type === 'feeding'
                              ? styles.feedingIndicator
                              : styles.careIndicator,
                          ]}
                        />

                        <View style={styles.timelineContent}>
                          <View style={styles.timelineTitleRow}>
                            <AppText variant="subtitle">
                              {item.type === 'feeding'
                                ? getFeedingLabel(item.record.feedingType)
                                : getCareLabel(item.record.eventType)}
                            </AppText>

                            <AppText
                              variant="caption"
                              color="textSecondary"
                            >
                              {formatTime(item.timestamp)}
                            </AppText>
                          </View>

                          {item.type === 'feeding' ? (
                            item.record.amountMl !== undefined && (
                              <AppText
                                variant="body"
                                color="primary"
                                style={styles.recordDetail}
                              >
                                {item.record.amountMl} ml
                              </AppText>
                            )
                          ) : (
                            item.record.eventType === 'diaper_change' && (
                              <AppText
                                variant="caption"
                                color="textSecondary"
                                style={styles.recordDetail}
                              >
                                {getRecordDescription(item)}
                              </AppText>
                            )
                          )}

                          {item.record.notes ? (
                            <AppText
                              variant="caption"
                              color="textSecondary"
                              style={styles.notes}
                            >
                              {item.record.notes}
                            </AppText>
                          ) : null}
                        </View>
                      </View>
                    </AppCard>
                  ))}
                </View>
              )}
            </View>
          </>
        )}

        {error && babies.length === 0 && (
          <AppCard style={styles.messageCard}>
            <AppText variant="subtitle">
              Unable to load baby profiles
            </AppText>

            <AppText color="textSecondary">
              {error}
            </AppText>

            <Pressable
              style={styles.retryButton}
              onPress={refreshHistory}
            >
              <AppText variant="label" color="white">
                Try again
              </AppText>
            </Pressable>
          </AppCard>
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

  content: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingBottom: spacing['3xl'],
  },

  header: {
    gap: spacing.xs,
    marginBottom: spacing.xl,
  },

  section: {
    marginBottom: spacing.xl,
    gap: spacing.md,
  },

  babySelector: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },

  babyChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },

  babyChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  dateSection: {
    marginBottom: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },

  dateNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },

  dateButton: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  disabledButton: {
    opacity: 0.35,
  },

  dateInfo: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },

  dateText: {
    textAlign: 'center',
  },

  calendarToggle: {
    alignSelf: 'center',
    paddingVertical: spacing.md,
  },

  calendar: {
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md,
  },

  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  calendarArrow: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  calendarCell: {
    width: '14.2857%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  calendarDay: {
    borderRadius: radius.full,
  },

  calendarDaySelected: {
    backgroundColor: colors.primary,
  },

  calendarToday: {
    borderWidth: 1,
    borderColor: colors.primary,
  },

  calendarDayDisabled: {
    opacity: 0.3,
  },

  todayButton: {
    alignSelf: 'center',
    paddingVertical: spacing.md,
  },

  pdfActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },

  pdfActionButton: {
    flex: 1,
  },

  exportButton: {
    minHeight: 46,
    backgroundColor: colors.button,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },

  downloadButton: {
    minHeight: 46,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },

  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },

  summaryCard: {
    width: '31.5%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    gap: spacing.xs,
  },

  summaryLoading: {
    padding: spacing.xl,
    alignItems: 'center',
  },

  timelineSection: {
    gap: spacing.md,
  },

  timelineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  timelineList: {
    gap: spacing.sm,
  },

  timelineCard: {
    padding: spacing.md,
  },

  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },

  timelineIndicator: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    marginTop: 6,
  },

  feedingIndicator: {
    backgroundColor: colors.primary,
  },

  careIndicator: {
    backgroundColor: colors.button,
  },

  timelineContent: {
    flex: 1,
    gap: spacing.xs,
  },

  timelineTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },

  recordDetail: {
    marginTop: spacing.xs,
  },

  notes: {
    marginTop: spacing.xs,
    lineHeight: 19,
  },

  stateContainer: {
    padding: spacing['2xl'],
    alignItems: 'center',
    gap: spacing.md,
  },

  messageCard: {
    padding: spacing.xl,
    gap: spacing.md,
    alignItems: 'center',
  },

  retryButton: {
    backgroundColor: colors.button,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});
