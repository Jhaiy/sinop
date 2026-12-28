import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { addDays, toDateKey } from '@/lib/finance';
import { addTransaction, saveSettings } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const openHome = () => renderRouter('./src/app', { initialUrl: '/' });
const today = toDateKey(new Date());
const log = (date: string) => addTransaction({ kind: 'expense', categoryId: 'food', amountCents: 500, date, note: '' });

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  saveSettings({ onboarded: true, currency: 'SGD' });
});

it('hides the milestone card until there is a milestone', async () => {
  await openHome();
  expect(screen.queryByLabelText('Open milestones')).toBeNull();
});

it('shows the recent milestone, which opens Milestones', async () => {
  for (let back = 0; back < 7; back++) log(addDays(today, -back));
  await openHome();
  expect(screen.getByText('7 days in a row')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Open milestones'));
  expect(screen).toHavePathname('/milestones');
});

it('logs today from the picture until something is logged, then opens Profile', async () => {
  await openHome();
  await fireEvent.press(screen.getByLabelText('Log today, 0-day logging streak'));
  expect(screen).toHavePathname('/add');
});

it('opens Profile from the picture once today is logged', async () => {
  log(today);
  await openHome();
  await fireEvent.press(screen.getByLabelText('Open profile, 1-day logging streak'));
  expect(screen).toHavePathname('/profile');
});
