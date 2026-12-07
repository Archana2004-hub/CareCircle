import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { apiRequest } from './api';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Ignore in environments where handler cannot be registered
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('carecircle-alerts', {
        name: 'CareCircle Alerts & Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        sound: 'default',
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    return finalStatus === 'granted';
  } catch {
    return false;
  }
}

export async function registerDevicePushToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (Constants.appOwnership === 'expo') return null;

  try {
    const granted = await ensureNotificationPermissions();
    if (!granted) return null;

    const tokenData = await Notifications.getExpoPushTokenAsync().catch(() => null);
    if (tokenData?.data) {
      await apiRequest('/auth/fcm-token', {
        method: 'POST',
        body: JSON.stringify({ fcmToken: tokenData.data }),
      }).catch(() => {});
      return tokenData.data;
    }
    return null;
  } catch {
    return null;
  }
}

export async function triggerInstantLocalNotification(title: string, body: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const granted = await ensureNotificationPermissions();
    if (!granted) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
      },
      trigger: null,
    });
  } catch {
    // Best-effort notification
  }
}

export async function syncLocalReminders({
  elderName = 'Elder',
  medicines = [],
  appointments = [],
}: {
  elderName?: string;
  medicines?: Array<{
    _id: string;
    medicineName: string;
    dosage: string;
    scheduleTimes: string[];
    status: string;
  }>;
  appointments?: Array<{
    _id: string;
    doctorName: string;
    clinicOrHospital: string;
    appointmentAt: string;
    status: string;
  }>;
}): Promise<number> {
  if (Platform.OS === 'web') return 0;

  try {
    const granted = await ensureNotificationPermissions();
    if (!granted) return 0;

    await Notifications.cancelAllScheduledNotificationsAsync();
    let count = 0;

    for (const med of medicines) {
      if (med.status !== 'active') continue;
      for (const timeStr of med.scheduleTimes || []) {
        const [hhStr, mmStr] = String(timeStr).split(':');
        const hour = Number(hhStr);
        const minute = Number(mmStr);
        if (isNaN(hour) || isNaN(minute)) continue;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Medicine Reminder: ${med.medicineName}`,
            body: `Time for ${elderName} to take ${med.medicineName} (${med.dosage}).`,
            sound: 'default',
            data: { type: 'medicine', scheduleId: med._id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour,
            minute,
            channelId: 'carecircle-alerts',
          },
        });
        count += 1;
      }
    }

    const now = Date.now();
    for (const appt of appointments) {
      if (appt.status !== 'upcoming') continue;
      const apptMs = new Date(appt.appointmentAt).getTime();
      for (const leadMinutes of [1440, 60]) {
        const triggerMs = apptMs - leadMinutes * 60 * 1000;
        if (triggerMs > now + 15000) {
          const leadLabel = leadMinutes >= 60 ? `${Math.round(leadMinutes / 60)}h` : `${leadMinutes}m`;
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `Appointment in ${leadLabel}: Dr. ${appt.doctorName}`,
              body: `${elderName}'s visit at ${appt.clinicOrHospital}.`,
              sound: 'default',
              data: { type: 'appointment', appointmentId: appt._id },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(triggerMs),
              channelId: 'carecircle-alerts',
            },
          });
          count += 1;
        }
      }
    }

    return count;
  } catch {
    return 0;
  }
}
