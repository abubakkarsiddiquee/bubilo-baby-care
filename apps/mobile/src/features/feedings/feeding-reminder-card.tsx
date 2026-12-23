import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { AppCard, AppText } from '@/components/ui';
import {
  DEFAULT_FEEDING_REMINDER,
  getFeedingReminderSettings,
  requestFeedingReminderPermission,
  saveFeedingReminderSettings,
  type FeedingReminderSettings,
} from '@/features/feedings/feeding-reminder-service';
import { colors, radius, spacing } from '@/theme';

type Props = {
  babyId: string;
  babyName: string;
};

const INTERVAL_OPTIONS = [
  { label: '30 min', value: 30 },
  { label: '1 hour', value: 60 },
  { label: '2 hours', value: 120 },
  { label: '3 hours', value: 180 },
  { label: '4 hours', value: 240 },
];

export function FeedingReminderCard({
  babyId,
  babyName,
}: Props) {
  const [settings, setSettings] = useState<FeedingReminderSettings>(
    DEFAULT_FEEDING_REMINDER,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;

    getFeedingReminderSettings(babyId)
      .then((result) => {
        if (mounted) setSettings(result);
      })
      .catch(() => {
        if (mounted) {
          Alert.alert(
            'Reminder settings',
            'Unable to load reminder settings.',
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [babyId]);

  async function updateSettings(
    nextSettings: FeedingReminderSettings,
  ) {
    setSaving(true);

    try {
      await saveFeedingReminderSettings(
        babyId,
        babyName,
        nextSettings,
      );

      setSettings(nextSettings);
    } catch (error) {
      Alert.alert(
        'Unable to update reminder',
        error instanceof Error
          ? error.message
          : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleReminder() {
    if (saving) return;

    if (settings.enabled) {
      await updateSettings({
        ...settings,
        enabled: false,
      });
      return;
    }

    setSaving(true);

    try {
      const permissionGranted =
        await requestFeedingReminderPermission();

      if (!permissionGranted) {
        Alert.alert(
          'Notification permission required',
          'Allow notifications for Bubilo in your device settings to receive feeding reminders.',
        );
        return;
      }

      await saveFeedingReminderSettings(
        babyId,
        babyName,
        {
          ...settings,
          enabled: true,
        },
      );

      setSettings((current) => ({
        ...current,
        enabled: true,
      }));
    } catch (error) {
      Alert.alert(
        'Unable to enable reminder',
        error instanceof Error
          ? error.message
          : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function selectInterval(intervalMinutes: number) {
    if (saving || intervalMinutes === settings.intervalMinutes) {
      return;
    }

    await updateSettings({
      ...settings,
      intervalMinutes,
    });
  }

  return (
    <AppCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <AppText variant="subtitle">
            Feeding reminders
          </AppText>
          <AppText variant="caption" color="textSecondary">
            Get a notification at your selected interval.
          </AppText>
        </View>

        {saving ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Pressable
            onPress={() => void toggleReminder()}
            style={[
              styles.toggle,
              settings.enabled && styles.toggleEnabled,
            ]}
            accessibilityRole="switch"
            accessibilityState={{ checked: settings.enabled }}
            accessibilityLabel="Feeding reminders"
          >
            <View
              style={[
                styles.toggleThumb,
                settings.enabled && styles.toggleThumbEnabled,
              ]}
            />
          </Pressable>
        )}
      </View>

      {loading ? (
        <ActivityIndicator
          style={styles.loader}
          color={colors.primary}
        />
      ) : (
        <>
          <AppText variant="label" style={styles.label}>
            Reminder interval
          </AppText>

          <View style={styles.options}>
            {INTERVAL_OPTIONS.map((option) => {
              const selected =
                settings.intervalMinutes === option.value;

              return (
                <Pressable
                  key={option.value}
                  disabled={saving}
                  onPress={() => void selectInterval(option.value)}
                  style={[
                    styles.option,
                    selected && styles.optionSelected,
                  ]}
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

          <AppText
            variant="caption"
            color="textSecondary"
            style={styles.status}
          >
            {settings.enabled
              ? `Enabled on this device · Every ${INTERVAL_OPTIONS.find((item) => item.value === settings.intervalMinutes)?.label ?? `${settings.intervalMinutes} minutes`}`
              : 'Reminder is off. Enable it to receive notifications.'}
          </AppText>

          <AppText
            variant="caption"
            color="textSecondary"
            style={styles.note}
          >
            This is a user-configured reminder, not a medical feeding schedule.
          </AppText>
        </>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing['2xl'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  heading: {
    flex: 1,
    gap: spacing.xs,
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    justifyContent: 'center',
    padding: 3,
  },
  toggleEnabled: {
    backgroundColor: colors.primary,
  },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: '#FFFFFF',
  },
  toggleThumbEnabled: {
    alignSelf: 'flex-end',
  },
  label: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  option: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionSelected: {
    backgroundColor: colors.accentSurface,
    borderColor: colors.accent,
  },
  status: {
    marginTop: spacing.md,
  },
  note: {
    marginTop: spacing.xs,
  },
  loader: {
    marginVertical: spacing.lg,
  },
});