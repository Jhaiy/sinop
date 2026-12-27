// Every read and write of saved data goes through this file.
// Data lives on the device, one JSON value per key.

import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import { MOCK_DATA, USE_MOCK_DATA } from './overrides';

export type Kind = 'expense' | 'income';
export type PayFrequency = 'monthly' | 'twiceMonthly' | 'weekly';

export type Settings = {
  name: string;
  photoUri?: string;
  currency: string;
  theme: 'light' | 'dark';
  remind: boolean;
  payFrequency: PayFrequency;
  payCents: number;
  monthlyLimitCents: number;
  /** What the user's correction adds to the balance worked out from transactions. */
  balanceAdjustmentCents: number;
  onboarded: boolean;
};
export type Category = { id: string; kind: Kind; name: string; icon: string };
/** `date` is a local calendar day, 'YYYY-MM-DD'. */
export type Transaction = { id: string; kind: Kind; amountCents: number; categoryId: string; date: string; note: string };
export type Goal = { id: string; name: string; icon: string; targetCents: number; startingCents: number; months: number };
export type GoalEntry = { id: string; goalId: string; amountCents: number; date: string };
export type Budget = { categoryId: string; limitCents: number; warnPercent?: number };

const DEFAULT_SETTINGS: Settings = {
  name: '',
  currency: 'SGD',
  theme: 'light',
  remind: false,
  payFrequency: 'monthly',
  payCents: 0,
  monthlyLimitCents: 0,
  balanceAdjustmentCents: 0,
  onboarded: false,
};

const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', kind: 'expense', name: 'Food', icon: 'utensils' },
  { id: 'transport', kind: 'expense', name: 'Transport', icon: 'car' },
  { id: 'bills', kind: 'expense', name: 'Bills', icon: 'zap' },
  { id: 'shopping', kind: 'expense', name: 'Shopping', icon: 'shopping-bag' },
  { id: 'health', kind: 'expense', name: 'Health', icon: 'heart-pulse' },
  { id: 'other', kind: 'expense', name: 'Other', icon: 'ellipsis' },
  { id: 'salary', kind: 'income', name: 'Salary', icon: 'briefcase' },
  { id: 'freelance', kind: 'income', name: 'Freelance', icon: 'laptop' },
  { id: 'income-gift', kind: 'income', name: 'Gift', icon: 'gift' },
  { id: 'investment', kind: 'income', name: 'Investment', icon: 'trending-up' },
  { id: 'refund', kind: 'income', name: 'Refund', icon: 'rotate-ccw' },
  { id: 'income-other', kind: 'income', name: 'Other', icon: 'ellipsis' },
];

const KEYS = {
  settings: 'sinop.settings',
  categories: 'sinop.categories',
  transactions: 'sinop.transactions',
  goals: 'sinop.goals',
  goalEntries: 'sinop.goalEntries',
  budgets: 'sinop.budgets',
} as const;

const useMock = USE_MOCK_DATA && __DEV__;

/** Returns the saved value, or `fallback` when nothing usable is saved. */
function read<T>(key: string, fallback: T): T {
  const text = Storage.getItemSync(key);
  if (text === null) return fallback;
  try {
    const value: unknown = JSON.parse(text);
    const sameShape = typeof value === 'object' && value !== null && Array.isArray(value) === Array.isArray(fallback);
    if (sameShape) return value as T;
  } catch {
    // Handled below, together with a value of the wrong shape.
  }
  console.error(`[store] could not read ${key}, using the default`);
  // Keep the unreadable text so the next write does not destroy it.
  Storage.setItemSync(`${key}.corrupt`, text);
  return fallback;
}

function write(key: string, value: unknown, action: string): void {
  Storage.setItemSync(key, JSON.stringify(value));
  console.log(`[store] ${action}`);
  snapshot = null;
  listeners.forEach((listener) => listener());
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function requireAmount(cents: number): void {
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('Enter an amount above zero');
}

function requireName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Enter a name');
  return trimmed;
}

/** Adds a record with a new id to the end of a saved list. */
function append<T extends { id: string }>(key: string, list: T[], record: Omit<T, 'id'>, label: string): T {
  const saved = { ...record, id: newId() } as T;
  write(key, [...list, saved], `added ${label} ${saved.id}`);
  return saved;
}

export function getSettings(): Settings {
  const fallback = useMock ? MOCK_DATA.settings : {};
  return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(KEYS.settings, fallback) };
}

export function saveSettings(changes: Partial<Settings>): Settings {
  const settings = { ...getSettings(), ...changes };
  write(KEYS.settings, settings, `saved settings: ${Object.keys(changes).join(', ')}`);
  return settings;
}

export function getCategories(): Category[] {
  return read(KEYS.categories, DEFAULT_CATEGORIES);
}

/** The trimmed name, when no other category of this kind has it. */
function requireFreeName(categories: Category[], kind: Kind, name: string, ownId?: string): string {
  const trimmed = requireName(name);
  const taken = categories.some((c) => c.id !== ownId && c.kind === kind && c.name.toLowerCase() === trimmed.toLowerCase());
  if (taken) throw new Error('That category already exists');
  return trimmed;
}

export function addCategory(category: Omit<Category, 'id'>): Category {
  const categories = getCategories();
  const name = requireFreeName(categories, category.kind, category.name);
  return append(KEYS.categories, categories, { ...category, name }, 'category');
}

export function updateCategory(id: string, changes: { name: string; icon: string }): Category {
  const categories = getCategories();
  const current = categories.find((c) => c.id === id);
  if (!current) throw new Error('That category no longer exists');
  const updated = { ...current, icon: changes.icon, name: requireFreeName(categories, current.kind, changes.name, id) };
  write(KEYS.categories, categories.map((c) => (c.id === id ? updated : c)), `updated category ${id}`);
  return updated;
}

/** Removes the category and its budget. Its transactions stay and show as "Uncategorised". */
export function deleteCategory(id: string): void {
  const categories = getCategories();
  const current = categories.find((c) => c.id === id);
  if (!current) return;
  if (categories.filter((c) => c.kind === current.kind).length === 1) throw new Error('Keep at least one category');
  write(KEYS.categories, categories.filter((c) => c.id !== id), `deleted category ${id}`);
  deleteBudget(id);
}

/** Makes the categories picked during onboarding the expense categories. "Other" always stays. */
export function chooseExpenseCategories(chosen: { name: string; icon: string }[]): void {
  const current = getCategories();
  const expense = chosen.map(
    (choice) =>
      current.find((c) => c.kind === 'expense' && c.name === choice.name) ??
      ({ ...choice, id: newId(), kind: 'expense' } as const)
  );
  const rest = current.filter((c) => c.kind === 'income' || (c.name === 'Other' && !chosen.some((o) => o.name === 'Other')));
  write(KEYS.categories, [...expense, ...rest], `chose ${expense.length} expense categories`);
}

export function getTransactions(): Transaction[] {
  return read(KEYS.transactions, useMock ? MOCK_DATA.transactions : []);
}

export function addTransaction(transaction: Omit<Transaction, 'id'>): Transaction {
  requireAmount(transaction.amountCents);
  return append(KEYS.transactions, getTransactions(), transaction, 'transaction');
}

export function deleteTransaction(id: string): void {
  const remaining = getTransactions().filter((t) => t.id !== id);
  write(KEYS.transactions, remaining, `deleted transaction ${id}`);
}

export function getGoals(): Goal[] {
  return read(KEYS.goals, useMock ? MOCK_DATA.goals : []);
}

export function addGoal(goal: Omit<Goal, 'id'>): Goal {
  requireAmount(goal.targetCents);
  return append(KEYS.goals, getGoals(), { ...goal, name: requireName(goal.name) }, 'goal');
}

export function getGoalEntries(): GoalEntry[] {
  return read(KEYS.goalEntries, useMock ? MOCK_DATA.goalEntries : []);
}

export function addGoalEntry(entry: Omit<GoalEntry, 'id'>): GoalEntry {
  requireAmount(entry.amountCents);
  if (!getGoals().some((g) => g.id === entry.goalId)) throw new Error('Choose a goal first');
  return append(KEYS.goalEntries, getGoalEntries(), entry, 'goal entry');
}

export function getBudgets(): Budget[] {
  return read(KEYS.budgets, useMock ? MOCK_DATA.budgets : []);
}

export function deleteBudget(categoryId: string): void {
  const remaining = getBudgets().filter((b) => b.categoryId !== categoryId);
  write(KEYS.budgets, remaining, `deleted budget for category ${categoryId}`);
}

/** One budget per category. `replacing` is the category an edited budget used to be for. */
export function saveBudget(budget: Budget, replacing?: string): void {
  requireAmount(budget.limitCents);
  const others = getBudgets().filter((b) => b.categoryId !== budget.categoryId && b.categoryId !== replacing);
  write(KEYS.budgets, [...others, budget], `saved budget for category ${budget.categoryId}`);
}

// Screens subscribe to one snapshot of everything, rebuilt after each write.
export type SavedData = {
  settings: Settings;
  categories: Category[];
  transactions: Transaction[];
  goals: Goal[];
  goalEntries: GoalEntry[];
  budgets: Budget[];
};

let snapshot: SavedData | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): SavedData {
  snapshot ??= {
    settings: getSettings(),
    categories: getCategories(),
    transactions: getTransactions(),
    goals: getGoals(),
    goalEntries: getGoalEntries(),
    budgets: getBudgets(),
  };
  return snapshot;
}

/** Everything saved, for export. */
export function getAllData(): SavedData {
  return getSnapshot();
}

/** All saved data. The screen re-renders after any write. */
export function useSavedData(): SavedData {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
