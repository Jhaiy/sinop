// Every read and write of saved data goes through this file.
// Data lives on the device, one JSON value per key.

import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import { accountFlow, addDays, dueDates, goalProgress } from './finance';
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
  /** Pages whose first-visit walkthrough was finished or skipped. */
  seenTours?: string[];
  /** The folder backups are written to, and the name this install uses there. */
  backupDir?: string;
  backupId?: string;
};
export type Category = { id: string; kind: Kind; name: string; icon: string };
export type AccountType = 'card' | 'wallet';
/** A bank card or e-wallet. `last4`, `holder`, `network` and `shade` are only shown for cards. */
export type Account = {
  id: string;
  type: AccountType;
  name: string;
  last4: string;
  holder: string;
  network: string;
  shade: number;
  /** What it holds on top of the transactions recorded against it. */
  openingCents: number;
};
/** `date` is a local calendar day, 'YYYY-MM-DD'. */
export type Transaction = { id: string; kind: Kind; amountCents: number; categoryId: string; date: string; note: string; accountId?: string };
export type Goal = { id: string; name: string; icon: string; targetCents: number; startingCents: number; months: number };
export type GoalEntry = { id: string; goalId: string; amountCents: number; date: string; accountId?: string };
export type Budget = { categoryId: string; limitCents: number; warnPercent?: number };
/** Income added on each payday. Paydays up to `doneThrough` are already dealt with. */
export type Automation = {
  id: string;
  categoryId: string;
  amountCents: number;
  frequency: PayFrequency;
  /** One day, or two when paid twice a month. */
  dates: string[];
  askFirst: boolean;
  on: boolean;
  doneThrough: string;
  /** Where the money is received. */
  accountId?: string;
};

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
  { id: 'bills', kind: 'expense', name: 'Bills', icon: 'receipt' },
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
  automations: 'sinop.automations',
  accounts: 'sinop.accounts',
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

/** Removes the category, its budget and its automations. Its transactions stay and show as "Uncategorised". */
export function deleteCategory(id: string): void {
  const categories = getCategories();
  const current = categories.find((c) => c.id === id);
  if (!current) return;
  if (categories.filter((c) => c.kind === current.kind).length === 1) throw new Error('Keep at least one category');
  write(KEYS.categories, categories.filter((c) => c.id !== id), `deleted category ${id}`);
  deleteBudget(id);
  const automations = getAutomations();
  if (automations.some((a) => a.categoryId === id)) {
    write(KEYS.automations, automations.filter((a) => a.categoryId !== id), `deleted automations for category ${id}`);
  }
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

/** `savedCents` is what the goal holds now; leave it out to keep that as it is. */
export function updateGoal(id: string, changes: Omit<Goal, 'id' | 'startingCents'>, savedCents?: number): Goal {
  const goals = getGoals();
  const current = goals.find((g) => g.id === id);
  if (!current) throw new Error('That goal no longer exists');
  requireAmount(changes.targetCents);
  const added = goalProgress(current, getGoalEntries()).savedCents - current.startingCents;
  const startingCents = savedCents === undefined ? current.startingCents : savedCents - added;
  const updated = { ...current, ...changes, name: requireName(changes.name), startingCents };
  write(KEYS.goals, goals.map((g) => (g.id === id ? updated : g)), `updated goal ${id}`);
  return updated;
}

export function getGoalEntries(): GoalEntry[] {
  return read(KEYS.goalEntries, useMock ? MOCK_DATA.goalEntries : []);
}

export function addGoalEntry(entry: Omit<GoalEntry, 'id'>): GoalEntry {
  requireAmount(entry.amountCents);
  if (!getGoals().some((g) => g.id === entry.goalId)) throw new Error('Choose a goal first');
  return append(KEYS.goalEntries, getGoalEntries(), entry, 'goal entry');
}

/** The money added to it goes too, so it returns to the accounts it was taken from. */
export function deleteGoal(id: string): void {
  write(KEYS.goalEntries, getGoalEntries().filter((e) => e.goalId !== id), `deleted entries for goal ${id}`);
  write(KEYS.goals, getGoals().filter((g) => g.id !== id), `deleted goal ${id}`);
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

export function getAutomations(): Automation[] {
  return read(KEYS.automations, useMock ? MOCK_DATA.automations : []);
}

export function getAccounts(): Account[] {
  return read(KEYS.accounts, useMock ? MOCK_DATA.accounts : []);
}

/**
 * Adds an account, or changes the one with `id`. `balanceCents` is what it holds now;
 * leave it out to keep the balance of an existing account as it is.
 */
export function saveAccount(input: Omit<Account, 'id' | 'openingCents'>, balanceCents?: number, id?: string): Account {
  const accounts = getAccounts();
  const current = accounts.find((a) => a.id === id);
  const details = { ...input, name: requireName(input.name) };
  const flow = current ? accountFlow(current.id, getTransactions(), getGoalEntries()) : 0;
  const openingCents = balanceCents === undefined ? (current?.openingCents ?? 0) : balanceCents - flow;
  if (!current) return append(KEYS.accounts, accounts, { ...details, openingCents }, 'account');
  const updated = { ...details, id: current.id, openingCents };
  write(KEYS.accounts, accounts.map((a) => (a.id === id ? updated : a)), `updated account ${id}`);
  return updated;
}

/** Its transactions stay; they just no longer belong to an account. */
export function deleteAccount(id: string): void {
  write(KEYS.accounts, getAccounts().filter((a) => a.id !== id), `deleted account ${id}`);
}

/** The later of the two, so a payday is never added twice. */
function later(a: string, b: string): string {
  return a > b ? a : b;
}

/** Adds an automation, or changes the one with `id`. Paydays before `today` are never filled in. */
export function saveAutomation(input: Omit<Automation, 'id' | 'on' | 'doneThrough'>, today: string, id?: string): Automation {
  requireAmount(input.amountCents);
  if (!getCategories().some((c) => c.id === input.categoryId && c.kind === 'income')) throw new Error('Choose an income type');
  const dates = input.dates.slice(0, input.frequency === 'twiceMonthly' ? 2 : 1);
  if (dates.length === 2 && dates[0].slice(8) === dates[1].slice(8)) throw new Error('Choose two different days');

  const automations = getAutomations();
  const current = automations.find((a) => a.id === id);
  const yesterday = addDays(today, -1);
  const changes = { ...input, dates };
  if (!current) return append(KEYS.automations, automations, { ...changes, on: true, doneThrough: yesterday }, 'automation');
  const updated = { ...current, ...changes, doneThrough: later(current.doneThrough, yesterday) };
  write(KEYS.automations, automations.map((a) => (a.id === id ? updated : a)), `updated automation ${id}`);
  return updated;
}

function changeAutomation(id: string, change: (current: Automation) => Partial<Automation>, action: string): void {
  write(KEYS.automations, getAutomations().map((a) => (a.id === id ? { ...a, ...change(a) } : a)), `${action} automation ${id}`);
}

/** Turning one back on does not fill in what it missed. */
export function setAutomationOn(id: string, on: boolean, today: string): void {
  changeAutomation(id, (a) => ({ on, doneThrough: on ? later(a.doneThrough, addDays(today, -1)) : a.doneThrough }), on ? 'resumed' : 'paused');
}

export function deleteAutomation(id: string): void {
  write(KEYS.automations, getAutomations().filter((a) => a.id !== id), `deleted automation ${id}`);
}

/** The id ties a transaction to its payday, so an interrupted run cannot add it twice. */
function addPayday(automationId: string, day: string, transaction: Omit<Transaction, 'id'>): Transaction {
  requireAmount(transaction.amountCents);
  const transactions = getTransactions();
  const id = `auto-${automationId}-${day}`;
  const existing = transactions.find((t) => t.id === id);
  if (existing) return existing;
  const saved = { ...transaction, id };
  write(KEYS.transactions, [...transactions, saved], `added transaction ${id}`);
  return saved;
}

/** Records a payment the user was asked about. */
export function confirmAutomation(id: string, day: string, transaction: Omit<Transaction, 'id'>): void {
  addPayday(id, day, transaction);
  changeAutomation(id, (a) => ({ doneThrough: later(a.doneThrough, day) }), 'confirmed');
}

export function skipAutomation(id: string, day: string): void {
  changeAutomation(id, (a) => ({ doneThrough: later(a.doneThrough, day) }), 'skipped');
}

/** Adds every payment that has come due and does not need asking. Returns what it added. */
export function runAutomations(today: string): Transaction[] {
  return getAutomations()
    .filter((a) => a.on && !a.askFirst)
    .flatMap((a) => {
      const due = dueDates(a, a.doneThrough, today);
      const added = due.map((date) =>
        addPayday(a.id, date, { kind: 'income', amountCents: a.amountCents, categoryId: a.categoryId, date, note: '', accountId: a.accountId })
      );
      if (due.length) changeAutomation(a.id, () => ({ doneThrough: today }), 'ran');
      return added;
    });
}

// Screens subscribe to one snapshot of everything, rebuilt after each write.
export type SavedData = {
  settings: Settings;
  categories: Category[];
  transactions: Transaction[];
  goals: Goal[];
  goalEntries: GoalEntry[];
  budgets: Budget[];
  automations: Automation[];
  accounts: Account[];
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
    automations: getAutomations(),
    accounts: getAccounts(),
  };
  return snapshot;
}

/** True until something worth keeping has been added. */
export function isEmpty(): boolean {
  return [getTransactions(), getGoals(), getGoalEntries(), getBudgets(), getAutomations(), getAccounts()].every((list) => !list.length);
}

/** Replaces everything with a backup. The reminder has to be turned on again, as the phone forgot it. */
export function restoreData(data: SavedData): void {
  const { photoUri } = getSettings();
  write(KEYS.categories, data.categories, 'restored categories');
  write(KEYS.transactions, data.transactions, 'restored transactions');
  write(KEYS.goals, data.goals, 'restored goals');
  write(KEYS.goalEntries, data.goalEntries, 'restored goal entries');
  write(KEYS.budgets, data.budgets, 'restored budgets');
  write(KEYS.automations, data.automations, 'restored automations');
  // Backups made before accounts existed have none.
  write(KEYS.accounts, data.accounts ?? [], 'restored accounts');
  write(KEYS.settings, { ...data.settings, photoUri, remind: false }, 'restored settings');
}

/** Everything saved, for export. */
export function getAllData(): SavedData {
  return getSnapshot();
}

/** All saved data. The screen re-renders after any write. */
export function useSavedData(): SavedData {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
