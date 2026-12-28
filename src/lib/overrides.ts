// Mock data for checking screens with known numbers.
// Set USE_MOCK_DATA to true, then edit the values below. It only works in development builds,
// and only fills lists you have not saved anything to yet.

import type { Account, Automation, Budget, Goal, GoalEntry, Settings, Transaction } from './store';
import type { ToastOptions } from './toast';

export const USE_MOCK_DATA = false;

/** The first-visit walkthrough on each page. */
export const SHOW_TOURS = true;

/** A day `daysAgo` before today, so the mock data always looks recent. */
function day(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

const settings: Partial<Settings> = { name: 'Alex', monthlyLimitCents: 200000, onboarded: true };

const transactions: Transaction[] = [
  { id: 'm1', kind: 'income', amountCents: 350000, categoryId: 'salary', date: day(3), note: 'Salary' },
  { id: 'm2', kind: 'expense', amountCents: 1250, categoryId: 'food', date: day(0), note: 'Lunch' },
  { id: 'm3', kind: 'expense', amountCents: 8900, categoryId: 'bills', date: day(1), note: 'Phone' },
  { id: 'm4', kind: 'expense', amountCents: 2400, categoryId: 'transport', date: day(9), note: '' },
  { id: 'm5', kind: 'expense', amountCents: 15600, categoryId: 'shopping', date: day(35), note: 'Shoes' },
];

const goals: Goal[] = [
  { id: 'g1', name: 'Emergency', icon: 'piggy-bank', targetCents: 500000, startingCents: 120000, months: 12 },
  { id: 'g2', name: 'Travel', icon: 'plane', targetCents: 300000, startingCents: 80000, months: 6 },
];

const goalEntries: GoalEntry[] = [{ id: 'e1', goalId: 'g2', amountCents: 15000, date: day(13) }];

const budgets: Budget[] = [
  { categoryId: 'food', limitCents: 40000 },
  { categoryId: 'bills', limitCents: 10000 },
];

const automations: Automation[] = [
  { id: 'a1', categoryId: 'salary', amountCents: 350000, frequency: 'monthly', dates: [day(27)], askFirst: true, on: true, doneThrough: day(1) },
];

const accounts: Account[] = [
  { id: 'c1', type: 'card', name: 'Everyday', last4: '1234', holder: 'Alex', network: 'Visa', shade: 0, openingCents: 100000 },
  { id: 'c2', type: 'card', name: 'Savings', last4: '5678', holder: 'Alex', network: 'Mastercard', shade: 1, openingCents: 500000 },
  { id: 'w1', type: 'wallet', name: 'GCash', last4: '', holder: '', network: '', shade: 0, openingCents: 20000 },
];

export const MOCK_DATA = { settings, transactions, goals, goalEntries, budgets, automations, accounts };

/** Shown when the app opens, while USE_MOCK_DATA is on. Edit it to check each state, or set it to null. */
export const MOCK_TOAST: ToastOptions | null = { state: 'success', title: 'Expense added', description: 'S$ 12.50 · Food' };
