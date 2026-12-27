// The features that ask the phone for something: photo, daily reminder and export.

import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';

import { syncPaydayNotifications } from './paydays';
import { getAllData, getSettings, saveSettings } from './store';
import { showToast } from './toast';

const REMINDER_HOUR = 20;
const REMINDER_CHANNEL = 'daily-reminder';

async function pickAndKeepPhoto(): Promise<void> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
  if (result.canceled) return;

  const previous = getSettings().photoUri;
  // A new name each time, so the old picture is not shown from the image cache.
  const copy = new File(Paths.document, `profile-${Date.now()}.jpg`);
  await new File(result.assets[0].uri).copy(copy);
  saveSettings({ photoUri: copy.uri });
  showToast({ state: 'success', title: 'Photo updated' });

  if (!previous) return;
  const old = new File(previous);
  if (old.exists) old.delete();
}

/** Lets the user choose a picture and keeps a copy, because the picked file is temporary. */
export async function choosePhoto(): Promise<void> {
  try {
    await pickAndKeepPhoto();
  } catch (problem) {
    console.error('[device] photo failed:', (problem as Error).message);
    showToast({ state: 'error', title: 'Photo not saved', description: 'Try another picture.' });
  }
}

/** Turns the daily reminder on or off. Returns a message when it could not be turned on. */
export async function setReminder(on: boolean): Promise<string> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  // That also dropped the payday notifications.
  void syncPaydayNotifications();
  if (!on) {
    saveSettings({ remind: false });
    showToast({ state: 'info', title: 'Reminder off' });
    return '';
  }

  // Android 13 only shows the permission prompt once a channel exists.
  // eslint-disable-next-line import/namespace -- the export exists; the rule cannot follow it
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, { name: 'Daily reminder', importance: Notifications.AndroidImportance.DEFAULT });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) {
    saveSettings({ remind: false });
    return 'Allow notifications for Sinop in your phone settings to get the reminder.';
  }

  await Notifications.scheduleNotificationAsync({
    content: { title: 'Sinop', body: 'Have you logged today’s spending?' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: REMINDER_HOUR, minute: 0, channelId: REMINDER_CHANNEL },
  });
  saveSettings({ remind: true });
  console.log(`[device] daily reminder set for ${REMINDER_HOUR}:00`);
  showToast({ state: 'success', title: 'Reminder on', description: 'Every day at 8 pm.' });
  return '';
}

/** Writes everything saved to a JSON file and opens the share sheet. */
export async function exportData(): Promise<void> {
  try {
    const file = new File(Paths.cache, 'sinop-export.json');
    await file.write(JSON.stringify(getAllData(), null, 2));
    console.log('[device] exported saved data');
    // No success toast: the share sheet does not say whether the file was sent anywhere.
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export Sinop data' });
  } catch (problem) {
    console.error('[device] export failed:', (problem as Error).message);
    showToast({ state: 'error', title: 'Export failed', description: 'Your data is still saved in the app.' });
  }
}
