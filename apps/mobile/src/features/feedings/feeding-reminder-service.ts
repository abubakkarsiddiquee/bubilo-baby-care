
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type FeedingReminderSettings = {
  enabled: boolean;
  intervalMinutes: number;
};

export const DEFAULT_FEEDING_REMINDER: FeedingReminderSettings = {
  enabled: false,
  intervalMinutes: 120,
};

const CHANNEL_ID = 'feeding-reminders';

const getReminderStorageKey = (babyId: string): string => {
  const safeBabyId = babyId.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `bubilo.feeding-reminder.${safeBabyId}`;
};

async function configureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Feeding reminders',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
  });
}

export async function getFeedingReminderSettings(
  babyId: string,
): Promise<FeedingReminderSettings> {
  const storedValue = await SecureStore.getItemAsync(
    getReminderStorageKey(babyId),
  );

  if (!storedValue) return DEFAULT_FEEDING_REMINDER;

  try {
    const parsed = JSON.parse(storedValue) as Partial<FeedingReminderSettings>;

    return {
      enabled: parsed.enabled === true,
      intervalMinutes:
        typeof parsed.intervalMinutes === 'number' &&
        Number.isFinite(parsed.intervalMinutes) &&
        parsed.intervalMinutes > 0
          ? parsed.intervalMinutes
          : DEFAULT_FEEDING_REMINDER.intervalMinutes,
    };
  } catch {
    return DEFAULT_FEEDING_REMINDER;
  }
}

export async function requestFeedingReminderPermission(): Promise<boolean> {
  await configureAndroidChannel();

  const currentPermission = await Notifications.getPermissionsAsync();

  if (currentPermission.granted) return true;

  const requestedPermission =
    await Notifications.requestPermissionsAsync();

  return requestedPermission.granted;
}

async function cancelBabyFeedingReminders(
  babyId: string,
): Promise<void> {
  const scheduled =
    await Notifications.getAllScheduledNotificationsAsync();

  const matching = scheduled.filter(notification => {
    const data = notification.content.data;

    return (
      data?.type === 'bubilo-feeding-reminder' &&
      data?.babyId === babyId
    );
  });

  await Promise.all(
    matching.map(notification =>
      Notifications.cancelScheduledNotificationAsync(
        notification.identifier,
      ),
    ),
  );
}

async function scheduleBabyFeedingReminder(
  babyId: string,
  babyName: string,
  intervalMinutes: number,
): Promise<void> {
  await configureAndroidChannel();
  await cancelBabyFeedingReminders(babyId);

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Feeding reminder',
      body: `It's time to check whether ${babyName} needs feeding.`,
      data: {
        type: 'bubilo-feeding-reminder',
        babyId,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: intervalMinutes * 60,
      repeats: true,
      ...(Platform.OS === 'android'
        ? { channelId: CHANNEL_ID }
        : {}),
    },
  });
}

export async function saveFeedingReminderSettings(
  babyId: string,
  babyName: string,
  settings: FeedingReminderSettings,
): Promise<void> {
  const key = getReminderStorageKey(babyId);

  if (!settings.enabled) {
    await cancelBabyFeedingReminders(babyId);

    await SecureStore.setItemAsync(
      key,
      JSON.stringify(settings),
    );

    return;
  }

  const permissionGranted =
    await requestFeedingReminderPermission();

  if (!permissionGranted) {
    throw new Error('Notification permission was not granted.');
  }

  await SecureStore.setItemAsync(
    key,
    JSON.stringify(settings),
  );

  await scheduleBabyFeedingReminder(
    babyId,
    babyName,
    settings.intervalMinutes,
  );
}

export async function resetFeedingReminderAfterRecord(
  babyId: string,
  babyName: string,
): Promise<void> {
  const settings = await getFeedingReminderSettings(babyId);

  if (!settings.enabled) return;

  await scheduleBabyFeedingReminder(
    babyId,
    babyName,
    settings.intervalMinutes,
  );
}
