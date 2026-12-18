import { addDaysISO, parseISODate } from '@/lib/date';
import { Prediction, Settings } from '@/types';

type NotificationsModule = typeof import('expo-notifications');

let notificationsModulePromise: Promise<NotificationsModule> | null = null;

async function getNotifications(): Promise<NotificationsModule> {
  if (!notificationsModulePromise) {
    notificationsModulePromise = import('expo-notifications')
      .then((module) => {
        module.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowAlert: true,
            shouldPlaySound: false,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
          }),
        });
        return module;
      })
      .catch((error) => {
        notificationsModulePromise = null;
        throw error;
      });
  }
  return notificationsModulePromise;
}

export async function requestNotificationPermission(): Promise<boolean> {
  const Notifications = await getNotifications();
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function parseTime(time: string): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export async function syncReminders(settings: Settings, prediction: Prediction): Promise<void> {
  const Notifications = await getNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();

  if (!settings.remindersEnabled) return;

  if (prediction.nextPeriodStart) {
    const notifyDate = addDaysISO(prediction.nextPeriodStart, -settings.periodReminderDaysBefore);
    const triggerDate = parseISODate(notifyDate);
    triggerDate.setHours(9, 0, 0, 0);
    if (triggerDate.getTime() > Date.now()) {
      await Notifications.scheduleNotificationAsync({
        identifier: 'period-reminder',
        content: {
          title: 'Period expected soon',
          body: `Your next period is estimated to start ${notifyDate}.`,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerDate },
      });
    }
  }

  if (settings.dailyLogReminderEnabled && settings.dailyLogReminderTime) {
    const parsed = parseTime(settings.dailyLogReminderTime);
    if (parsed) {
      await Notifications.scheduleNotificationAsync({
        identifier: 'daily-log-reminder',
        content: {
          title: 'How are you feeling?',
          body: 'Take a moment to log your symptoms today.',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: parsed.hour,
          minute: parsed.minute,
        },
      });
    }
  }
}

export async function cancelAllReminders(): Promise<void> {
  const Notifications = await getNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();
}
