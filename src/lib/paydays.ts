// Phone notifications for the days an automation changes the data.
import * as Notifications from 'expo-notifications';

import { addDays, dueDates, formatMoney, toDateKey } from './finance';
import { getAutomations, getCategories, getSettings } from './store';

const HOUR = 9;
const CHANNEL = 'paydays';
const PREFIX = 'payday-';
/** How many paydays are booked ahead for each automation. They are topped up when the app opens. */
const AHEAD = 3;

async function schedule(): Promise<void> {
  const booked = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(booked.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));

  const on = getAutomations().filter((a) => a.on);
  if (!on.length || !(await Notifications.getPermissionsAsync()).granted) return;
  // eslint-disable-next-line import/namespace -- the export exists; the rule cannot follow it
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Paydays', importance: Notifications.AndroidImportance.DEFAULT });

  const now = new Date();
  const today = toDateKey(now);
  const categories = getCategories();
  const { currency } = getSettings();
  for (const automation of on) {
    const name = categories.find((c) => c.id === automation.categoryId)?.name ?? 'Income';
    const money = formatMoney(automation.amountCents, currency);
    const content = automation.askFirst
      ? { title: `Did your ${name} arrive?`, body: `Open Sinop to add ${money} or skip it. Nothing changes until you do.` }
      : { title: `Payday: ${money} from ${name}`, body: 'Sinop adds it to your balance. Open the app to check it.' };
    const after = automation.doneThrough > addDays(today, -1) ? automation.doneThrough : addDays(today, -1);
    // Far enough ahead to hold three monthly paydays.
    const upcoming = dueDates(automation, after, addDays(after, 400))
      .map((day) => {
        const [year, month, date] = day.split('-').map(Number);
        return { day, at: new Date(year, month - 1, date, HOUR) };
      })
      .filter(({ at }) => at > now)
      .slice(0, AHEAD);
    for (const { day, at } of upcoming) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${PREFIX}${automation.id}-${day}`,
        content,
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      });
    }
  }
}

let queue: Promise<void> = Promise.resolve();

/** Books the notifications again from the saved automations. Calls run one after another. */
export function syncPaydayNotifications(): Promise<void> {
  queue = queue.then(schedule).catch((problem: Error) => console.error('[paydays] could not schedule:', problem.message));
  return queue;
}

/** Asks to send notifications, when the user sets up an automation, then books them. */
export async function allowPaydayNotifications(): Promise<void> {
  try {
    // Android 13 only shows the permission prompt once a channel exists.
    // eslint-disable-next-line import/namespace -- the export exists; the rule cannot follow it
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Paydays', importance: Notifications.AndroidImportance.DEFAULT });
    await Notifications.requestPermissionsAsync();
  } catch (problem) {
    console.error('[paydays] could not ask for permission:', (problem as Error).message);
  }
  await syncPaydayNotifications();
}
