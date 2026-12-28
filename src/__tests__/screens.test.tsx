import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { setAmountsShown } from '@/lib/privacy';
import { addDays, toDateKey } from '@/lib/finance';
import { addGoal, addTransaction, saveBudget, saveSettings } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const saved = (key: string) => JSON.parse(storage.get(`sinop.${key}`) ?? 'null');

const openAt = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const pressLabelled = (label: string) => fireEvent.press(screen.getByLabelText(label));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const daysAgo = (days: number) => addDays(toDateKey(new Date()), -days);

const expense = (amountCents: number, note: string, date = daysAgo(0), categoryId = 'food') =>
  addTransaction({ kind: 'expense', amountCents, categoryId, date, note });
const income = (amountCents: number, note: string) =>
  addTransaction({ kind: 'income', amountCents, categoryId: 'salary', date: daysAgo(0), note });

beforeEach(() => {
  setAmountsShown(true);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  // A write through the store drops its cached copy of the previous test's data.
  saveSettings({ currency: 'SGD' });
  storage.clear();
  saveSettings({ onboarded: true, name: 'Alex' });
});

afterEach(() => jest.restoreAllMocks());

describe('Home', () => {
  it('has empty states', async () => {
    await openAt('/');
    expect(screen.getByTestId('balance')).toHaveTextContent('S$ 0');
    expect(screen.getByText('No transactions yet.')).toBeTruthy();
    expect(screen.getByText('No goals yet.')).toBeTruthy();
  });

  it('shows totals and recent transactions from saved data', async () => {
    income(300000, 'Pay');
    expense(1250, 'Lunch');
    await openAt('/');
    expect(screen.getByTestId('balance')).toHaveTextContent('S$ 2,987.50');
    expect(screen.getByTestId('month-income')).toHaveTextContent('S$ 3,000');
    expect(screen.getByTestId('month-expenses')).toHaveTextContent('S$ 12.50');
    expect(screen.getByText('Lunch')).toBeTruthy();
  });

  it('narrows goal progress to the goal that is pressed', async () => {
    addGoal({ name: 'Emergency', icon: 'piggy-bank', targetCents: 100000, startingCents: 50000, months: 6 });
    addGoal({ name: 'Travel', icon: 'plane', targetCents: 300000, startingCents: 30000, months: 6 });
    await openAt('/');
    expect(screen.getByTestId('goal-total')).toHaveTextContent('S$ 800');
    await pressLabelled('Travel goal');
    expect(screen.getByTestId('goal-total')).toHaveTextContent('S$ 300');
    await pressLabelled('Travel goal');
    expect(screen.getByTestId('goal-total')).toHaveTextContent('S$ 800');
  });

  it('changes the chart time range', async () => {
    await openAt('/');
    await press('Last 7 days');
    expect(screen.getByRole('button', { name: 'Last 7 days', selected: true })).toBeTruthy();
  });

  it('opens the full list from See all', async () => {
    await openAt('/');
    await press('See all');
    expect(screen).toHavePathname('/milestones');
  });
});

describe('Milestones', () => {
  it('has an empty feed', async () => {
    await openAt('/milestones');
    expect(screen.getByText('0-day logging streak')).toBeTruthy();
    expect(screen.getByText('No milestones yet. Keep logging.')).toBeTruthy();
  });

  it('celebrates a 7-day streak and can be cheered', async () => {
    for (let day = 0; day < 7; day++) expense(100, 'Coffee', daysAgo(day));
    await openAt('/milestones');
    expect(screen.getByText('7 days in a row')).toBeTruthy();
    await press('Cheer');
    expect(screen.getByText('Cheered')).toBeTruthy();
  });

  it('lists income only on the Income tab', async () => {
    income(300000, 'Pay');
    expense(1250, 'Lunch');
    await openAt('/milestones');
    await press('Income');
    expect(screen.getByText('Pay')).toBeTruthy();
    expect(screen.queryByText('Lunch')).toBeNull();
  });

  it('searches expenses by note or category', async () => {
    expense(1250, 'Lunch');
    expense(900, 'Bus card', daysAgo(1), 'transport');
    await openAt('/milestones?tab=expense');
    await type('Search expenses', 'transport');
    expect(screen.getByText('Bus card')).toBeTruthy();
    expect(screen.queryByText('Lunch')).toBeNull();
  });
});

describe('Budgets', () => {
  it('shows what is left and flags a budget near its limit', async () => {
    saveBudget({ categoryId: 'food', limitCents: 10000 });
    expense(8500, 'Dinner');
    await openAt('/budgets');
    expect(screen.getByTestId('left-to-spend')).toHaveTextContent('S$ 15');
    expect(screen.getByText('Near limit')).toBeTruthy();
    expect(screen.getByText('S$ 85 / S$ 100')).toBeTruthy();
  });

  it('adds a budget', async () => {
    await openAt('/budgets');
    expect(screen.getByText('No budgets yet.')).toBeTruthy();
    await press('+ New budget');
    await press('Bills');
    await type('Monthly limit', '120');
    await press('Save budget');
    expect(saved('budgets')).toEqual([{ categoryId: 'bills', limitCents: 12000, warnPercent: 90 }]);
    expect(screen.getByText('S$ 0 / S$ 120')).toBeTruthy();
  });
});

describe('Profile', () => {
  it('shows the saved name and currency', async () => {
    saveSettings({ currency: 'PHP' });
    await openAt('/profile');
    expect(screen.getByText('Alex')).toBeTruthy();
    await press('Currency');
    expect(screen).toHavePathname('/currency');
  });

  it('opens categories', async () => {
    await openAt('/profile');
    await press('Categories');
    expect(screen).toHavePathname('/categories');
  });
});
