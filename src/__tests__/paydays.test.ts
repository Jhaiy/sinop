import * as Notifications from 'expo-notifications';

import { addDays, toDateKey } from '@/lib/finance';
import { syncPaydayNotifications } from '@/lib/paydays';
import { deleteAutomation, saveAutomation, saveSettings, setAutomationOn } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const mockScheduled = new Map<string, any>();

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { DEFAULT: 3 },
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...mockScheduled.keys()].map((identifier) => ({ identifier }))),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => void mockScheduled.delete(id)),
  scheduleNotificationAsync: jest.fn(async (request: any) => void mockScheduled.set(request.identifier, request)),
}));

const today = toDateKey(new Date());
const tomorrow = addDays(today, 1);
const salary = { categoryId: 'salary', amountCents: 300000, frequency: 'weekly' as const, dates: [tomorrow], askFirst: false };

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  mockScheduled.clear();
  saveSettings({ currency: 'SGD' });
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: true } as never);
});

afterEach(() => jest.restoreAllMocks());

const all = () => [...mockScheduled.values()];

it('tells the user on each of the next three paydays, at 9 in the morning', async () => {
  saveAutomation(salary, today);
  await syncPaydayNotifications();
  expect(all()).toHaveLength(3);
  expect(all()[0].content).toEqual({ title: 'Payday: S$ 3,000 from Salary', body: 'Sinop adds it to your balance. Open the app to check it.' });
  const at: Date = all()[0].trigger.date;
  expect([toDateKey(at), at.getHours()]).toEqual([tomorrow, 9]);
});

it('asks instead when the automation asks first', async () => {
  saveAutomation({ ...salary, askFirst: true }, today);
  await syncPaydayNotifications();
  expect(all()[0].content).toEqual({ title: 'Did your Salary arrive?', body: 'Open Sinop to add S$ 3,000 or skip it. Nothing changes until you do.' });
});

it('drops them when paused or deleted, and leaves the daily reminder alone', async () => {
  mockScheduled.set('daily', { identifier: 'daily' });
  const { id } = saveAutomation(salary, today);
  await syncPaydayNotifications();
  setAutomationOn(id, false, today);
  await syncPaydayNotifications();
  expect(all()).toHaveLength(1);
  setAutomationOn(id, true, today);
  await syncPaydayNotifications();
  deleteAutomation(id);
  await syncPaydayNotifications();
  expect(all()).toEqual([{ identifier: 'daily' }]);
});

it('schedules nothing without permission', async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: false } as never);
  saveAutomation(salary, today);
  await syncPaydayNotifications();
  expect(all()).toEqual([]);
});
