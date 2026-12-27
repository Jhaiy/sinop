import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { toDateKey } from '@/lib/finance';
import { addGoal, saveSettings } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const saved = (key: string) => JSON.parse(storage.get(`sinop.${key}`) ?? 'null');

const openAt = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const pressLabelled = (label: string) => fireEvent.press(screen.getByLabelText(label));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const today = toDateKey(new Date());

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  // A write through the store drops its cached copy of the previous test's data.
  saveSettings({ currency: 'SGD' });
  storage.clear();
  saveSettings({ onboarded: true });
});

afterEach(() => jest.restoreAllMocks());

describe('add transaction', () => {
  it('saves an expense dated today and goes back', async () => {
    await openAt('/add');
    await type('Amount', '12.50');
    await press('Transport');
    await type('Note', 'Bus card');
    await press('Save transport expense');
    expect(saved('transactions')).toEqual([
      expect.objectContaining({ kind: 'expense', amountCents: 1250, categoryId: 'transport', date: today, note: 'Bus card' }),
    ]);
    expect(screen).toHavePathname('/');
  });

  it('saves income', async () => {
    await openAt('/add');
    await press('Income');
    await type('Amount', '3000');
    await press('Freelance');
    await press('Save freelance income');
    expect(saved('transactions')).toEqual([expect.objectContaining({ kind: 'income', categoryId: 'freelance' })]);
  });

  it('keeps the form open and explains a missing amount', async () => {
    await openAt('/add');
    await press('Save food expense');
    expect(screen.getByText('Enter an amount above zero')).toBeTruthy();
    expect(saved('transactions')).toBeNull();
    expect(screen).toHavePathname('/add');
  });

  it('saves nothing on Cancel', async () => {
    await openAt('/add');
    await type('Amount', '5');
    await press('Cancel');
    expect(saved('transactions')).toBeNull();
    expect(screen).toHavePathname('/');
  });
});

describe('add money to a goal', () => {
  const trip = { name: 'Japan trip', icon: 'plane', targetCents: 100000, startingCents: 20000, months: 6 };

  it('adds the typed amount plus the quick amounts', async () => {
    const goal = addGoal(trip);
    await openAt('/add?type=goal');
    expect(screen.getByText('S$ 200 of S$ 1,000')).toBeTruthy();
    await type('Amount', '25');
    await press('+ S$ 10');
    await press('Add S$ 35');
    expect(saved('goalEntries')).toEqual([expect.objectContaining({ goalId: goal.id, amountCents: 3500, date: today })]);
  });

  it('points to New goal when there is none', async () => {
    await openAt('/add?type=goal');
    await press('Create your first goal');
    expect(screen).toHavePathname('/goal');
  });
});

describe('new category', () => {
  it('saves an income category with the chosen icon', async () => {
    await openAt('/category');
    await press('Income');
    await type('Name', 'Bonus');
    await pressLabelled('wallet');
    await press('Save category');
    expect(saved('categories')).toContainEqual(expect.objectContaining({ kind: 'income', name: 'Bonus', icon: 'wallet' }));
  });

  it('explains a name that is already used', async () => {
    await openAt('/category');
    await type('Name', 'Food');
    await press('Save category');
    expect(screen.getByText('That category already exists')).toBeTruthy();
    expect(saved('categories')).toBeNull();
  });
});

describe('new goal', () => {
  it('shows the monthly amount and saves the goal', async () => {
    await openAt('/goal');
    await type('Goal name', 'Laptop');
    await type('Target amount', '1500');
    await type('Saved so far', '300');
    await press('12 months');
    expect(screen.getByText('S$ 100')).toBeTruthy();
    await pressLabelled('Study');
    await press('Save goal');
    expect(saved('goals')).toEqual([
      expect.objectContaining({ name: 'Laptop', icon: 'graduation-cap', targetCents: 150000, startingCents: 30000, months: 12 }),
    ]);
  });
});

describe('currency', () => {
  it('searches and applies the chosen currency', async () => {
    await openAt('/currency');
    await type('Search currency', 'peso');
    expect(screen.queryByText('US dollar')).toBeNull();
    await press('Philippine peso');
    await press('Use PHP');
    expect(saved('settings').currency).toBe('PHP');
  });

  it('keeps the old currency on Cancel', async () => {
    await openAt('/currency');
    await press('US dollar');
    await press('Cancel');
    expect(saved('settings').currency).toBe('SGD');
  });
});
