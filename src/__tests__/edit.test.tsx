import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { setAmountsShown } from '@/lib/privacy';
import { addTransaction, deleteCategory, getBudgets, getCategories, saveBudget, saveSettings, updateCategory } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const saved = (key: string) => JSON.parse(storage.get(`sinop.${key}`) ?? 'null');

const openAt = (url: string) => renderRouter('./src/app', { initialUrl: url });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const pressLabelled = (label: string) => fireEvent.press(screen.getByLabelText(label));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  setAmountsShown(true);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  storage.clear();
  saveSettings({ onboarded: true, name: 'Alex', currency: 'SGD', monthlyLimitCents: 0, balanceAdjustmentCents: 0 });
});

afterEach(() => jest.restoreAllMocks());

const spend = (amountCents: number) =>
  addTransaction({ kind: 'expense', amountCents, categoryId: 'food', date: new Date().toLocaleDateString('en-CA'), note: '' });

describe('categories', () => {
  it('renames a category but not to a name already taken', () => {
    updateCategory('food', { name: ' Meals ', icon: 'coffee' });
    expect(getCategories()).toContainEqual({ id: 'food', kind: 'expense', name: 'Meals', icon: 'coffee' });
    expect(() => updateCategory('food', { name: 'bills', icon: 'coffee' })).toThrow('already exists');
  });

  it('deletes a category with its budget, keeping at least one of each kind', () => {
    saveBudget({ categoryId: 'food', limitCents: 100 });
    deleteCategory('food');
    expect(getCategories().some((c) => c.id === 'food')).toBe(false);
    expect(getBudgets()).toEqual([]);
    ['transport', 'bills', 'shopping', 'health'].forEach(deleteCategory);
    expect(() => deleteCategory('other')).toThrow('at least one');
  });

  it('edits one from the list', async () => {
    await openAt('/categories');
    await pressLabelled('Edit Food');
    await type('Name', 'Meals');
    await press('Save category');
    expect(saved('categories')).toContainEqual(expect.objectContaining({ id: 'food', name: 'Meals' }));
  });
});

describe('editing amounts', () => {
  it('sets the current balance without touching transactions', async () => {
    spend(500);
    await openAt('/');
    await pressLabelled('Open accounts');
    await press('Set the balance without accounts');
    await type('Current balance', '100');
    await press('Save balance');
    expect(screen.getByTestId('total-balance')).toHaveTextContent('S$ 100');
    await press('Done');
    expect(screen.getByTestId('balance')).toHaveTextContent('S$ 100');
    expect(saved('transactions')).toHaveLength(1);
  });

  it('changes the monthly limit to match what is left to spend', async () => {
    spend(500);
    await openAt('/budgets');
    await pressLabelled('Edit left to spend this month');
    await type('Left to spend this month', '50');
    await press('Save amount');
    expect(saved('settings').monthlyLimitCents).toBe(5500);
  });

  it('edits a budget and its warning level, then deletes it on the second tap', async () => {
    saveBudget({ categoryId: 'food', limitCents: 10000 });
    await openAt('/budgets');
    await pressLabelled('Edit Food budget');
    await pressLabelled('Raise by 50');
    await press('75%');
    await press('Save budget');
    expect(saved('budgets')).toEqual([{ categoryId: 'food', limitCents: 15000, warnPercent: 75 }]);
    await pressLabelled('Edit Food budget');
    await pressLabelled('Delete budget');
    expect(saved('budgets')).toHaveLength(1);
    await pressLabelled('Tap again to delete this budget');
    expect(saved('budgets')).toEqual([]);
  });
});

it('greets the user by name on Home', async () => {
  await openAt('/');
  expect(screen.getByText('Welcome Alex')).toBeTruthy();
});
