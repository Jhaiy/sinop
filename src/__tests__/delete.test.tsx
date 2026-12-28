import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { accountBalance } from '@/lib/finance';
import { setAmountsShown } from '@/lib/privacy';
import { addGoal, addGoalEntry, addTransaction, deleteGoal, getGoalEntries, getGoals, getTransactions, saveAccount, saveSettings } from '@/lib/store';
import { dismissToast } from '@/lib/toast';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const openAt = (url: string) => renderRouter('./src/app', { initialUrl: url });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const pressLabelled = (label: string) => fireEvent.press(screen.getByLabelText(label));
const today = new Date().toLocaleDateString('en-CA');

beforeEach(() => {
  setAmountsShown(true);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  dismissToast();
  saveSettings({ onboarded: true, name: 'Alex', currency: 'SGD' });
});

afterEach(() => jest.restoreAllMocks());

const goal = (name: string) => addGoal({ name, icon: 'plane', targetCents: 10000, startingCents: 0, months: 6 });
const spend = (note: string) => addTransaction({ kind: 'expense', amountCents: 500, categoryId: 'food', date: today, note });

it('deletes a goal with the money added to it, which returns to its account', () => {
  const account = saveAccount({ type: 'wallet', name: 'Cash', last4: '', holder: '', network: '', shade: 0 }, 1000);
  const trip = goal('Trip');
  const car = goal('Car');
  addGoalEntry({ goalId: trip.id, amountCents: 400, date: today, accountId: account.id });
  addGoalEntry({ goalId: car.id, amountCents: 100, date: today });
  deleteGoal(trip.id);
  expect(getGoals().map((g) => g.id)).toEqual([car.id]);
  expect(getGoalEntries().map((e) => e.goalId)).toEqual([car.id]);
  expect(accountBalance(account, getTransactions(), getGoalEntries())).toBe(1000);
});

it('deletes a goal from Home on the second tap', async () => {
  goal('Trip');
  await openAt('/');
  expect(screen.queryByLabelText('Delete goal')).toBeNull();
  await pressLabelled('Trip goal');
  await pressLabelled('Delete goal');
  expect(getGoals()).toHaveLength(1);
  await pressLabelled('Tap again to delete this goal');
  expect(getGoals()).toEqual([]);
});

it.each(['/', '/milestones?tab=expense'])('deletes one transaction from %s by swiping it away', async (url) => {
  const lunch = spend('Lunch');
  spend('Dinner');
  await openAt(url);
  await press('Lunch');
  expect(screen.queryByLabelText('Delete transaction')).toBeNull();
  await fireEvent(screen.getByTestId(`swipe-${lunch.id}`), 'swipeableOpen', 'left');
  expect(getTransactions().map((t) => t.note)).toEqual(['Dinner']);
});

it('lets a screen reader delete a transaction without swiping', async () => {
  spend('Lunch');
  await openAt('/');
  await fireEvent(screen.getByTestId('transaction-Lunch'), 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
  expect(getTransactions()).toEqual([]);
});
