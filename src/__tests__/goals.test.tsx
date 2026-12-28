import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { goalProgress } from '@/lib/finance';
import { addGoal, addGoalEntry, getGoalEntries, getGoals, saveSettings, updateGoal } from '@/lib/store';
import { dismissToast } from '@/lib/toast';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const openAt = (url: string) => renderRouter('./src/app', { initialUrl: url });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const pressLabelled = (label: string) => fireEvent.press(screen.getByLabelText(label));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const today = new Date().toLocaleDateString('en-CA');

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  storage.clear();
  dismissToast();
  saveSettings({ onboarded: true, name: 'Alex', currency: 'SGD' });
});

afterEach(() => jest.restoreAllMocks());

/** S$ 1,200 of S$ 5,000: S$ 1,000 to start with and S$ 200 added since. */
function emergency() {
  const goal = addGoal({ name: 'Emergency', icon: 'piggy-bank', targetCents: 500000, startingCents: 100000, months: 12 });
  addGoalEntry({ goalId: goal.id, amountCents: 20000, date: today });
  return goal;
}

const savedCents = () => goalProgress(getGoals()[0], getGoalEntries()).savedCents;

it('changes a goal, keeping the money added to it', () => {
  const goal = emergency();
  updateGoal(goal.id, { name: ' Rainy day ', icon: 'house', targetCents: 600000, months: 24 });
  expect(getGoals()).toEqual([{ id: goal.id, name: 'Rainy day', icon: 'house', targetCents: 600000, startingCents: 100000, months: 24 }]);
  updateGoal(goal.id, { name: 'Rainy day', icon: 'house', targetCents: 600000, months: 24 }, 5000);
  expect(savedCents()).toBe(5000);
  expect(getGoalEntries()).toHaveLength(1);
  expect(() => updateGoal(goal.id, { name: '', icon: 'house', targetCents: 1, months: 3 })).toThrow('name');
});

it('lists every goal with the total saved', async () => {
  emergency();
  addGoal({ name: 'Travel', icon: 'plane', targetCents: 300000, startingCents: 80000, months: 6 });
  await openAt('/budgets?tab=goals');
  expect(screen.getByTestId('goals-total')).toHaveTextContent('S$ 2,000');
  expect(screen.getByText('of S$ 8,000 across 2 goals')).toBeTruthy();
  expect(screen.getByText('S$ 1,200 of S$ 5,000')).toBeTruthy();
  expect(screen.getByText('24% saved · S$ 3,800 to go')).toBeTruthy();
});

it('opens the list from Home, and switches between Budgets and Goals', async () => {
  emergency();
  await openAt('/');
  await press('Manage');
  expect(screen).toHavePathname('/budgets');
  expect(screen.getByTestId('goals-total')).toBeTruthy();
  await press('Budgets');
  expect(screen.queryByTestId('goals-total')).toBeNull();
  expect(screen.getByTestId('left-to-spend')).toBeTruthy();
  await press('Goals');
  expect(screen.getByTestId('goals-total')).toBeTruthy();
});

it('edits a goal from the list, leaving what is saved alone', async () => {
  emergency();
  await openAt('/budgets?tab=goals');
  await pressLabelled('Edit Emergency goal');
  expect(screen.getByLabelText('Saved so far').props.value).toBe('1200');
  await type('Goal name', 'Rainy day');
  await press('Save changes');
  expect(getGoals()[0]).toMatchObject({ name: 'Rainy day', startingCents: 100000 });
  expect(screen.getByTestId('goals-total')).toBeTruthy();
});

it('changes what is saved, refusing text that is not an amount', async () => {
  emergency();
  await openAt('/budgets?tab=goals');
  await pressLabelled('Edit Emergency goal');
  await type('Saved so far', 'abc');
  await press('Save changes');
  expect(screen.getByText('Enter the saved amount as a number')).toBeTruthy();
  await type('Saved so far', '1500');
  await press('Save changes');
  expect(savedCents()).toBe(150000);
});

it('deletes a goal from its editor', async () => {
  emergency();
  await openAt('/budgets?tab=goals');
  await pressLabelled('Edit Emergency goal');
  await pressLabelled('Delete goal');
  await pressLabelled('Tap again to delete this goal');
  expect(getGoals()).toEqual([]);
  expect(screen.getByText('No goals yet.')).toBeTruthy();
});

it('adds money to the goal that was chosen on the list', async () => {
  emergency();
  addGoal({ name: 'Travel', icon: 'plane', targetCents: 300000, startingCents: 0, months: 6 });
  await openAt('/budgets?tab=goals');
  await pressLabelled('Add money to Travel');
  await type('Amount', '50');
  await press('Add S$ 50');
  expect(getGoalEntries().at(-1)).toMatchObject({ goalId: getGoals()[1].id, amountCents: 5000 });
});
