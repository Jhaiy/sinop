const mockStorage = new Map<string, string>();

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockStorage.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockStorage.set(key, value),
  },
}));

type Store = typeof import('../store');

/** Loads the module again, as an app restart would. Saved data survives. */
function openStore(): Store {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../store');
}

const lunch = { kind: 'expense', amountCents: 1250, categoryId: 'food', date: '2026-12-28', note: 'Lunch' } as const;

let store: Store;

beforeEach(() => {
  mockStorage.clear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  store = openStore();
});

afterEach(() => jest.restoreAllMocks());

describe('fresh install', () => {
  it('returns default settings', () => {
    expect(store.getSettings()).toEqual({
      name: '',
      currency: 'SGD',
      balanceAdjustmentCents: 0,
      theme: 'light',
      remind: false,
      payFrequency: 'monthly',
      payCents: 0,
      monthlyLimitCents: 0,
      onboarded: false,
    });
  });

  it('returns the default categories from the wireframe', () => {
    const names = (kind: string) => store.getCategories().filter((c) => c.kind === kind).map((c) => c.name);
    expect(names('expense')).toEqual(['Food', 'Transport', 'Bills', 'Shopping', 'Health', 'Other']);
    expect(names('income')).toEqual(['Salary', 'Freelance', 'Gift', 'Investment', 'Refund', 'Other']);
    expect(new Set(store.getCategories().map((c) => c.id)).size).toBe(12);
  });

  it('returns empty lists', () => {
    expect(store.getTransactions()).toEqual([]);
    expect(store.getGoals()).toEqual([]);
    expect(store.getGoalEntries()).toEqual([]);
    expect(store.getBudgets()).toEqual([]);
  });
});

describe('settings', () => {
  it('changes only the given fields and keeps them after a restart', () => {
    store.saveSettings({ name: 'Alex', theme: 'dark' });
    expect(openStore().getSettings()).toMatchObject({ name: 'Alex', theme: 'dark', currency: 'SGD' });
  });
});

describe('transactions', () => {
  it('returns a saved transaction after a restart', () => {
    const saved = store.addTransaction(lunch);
    expect(saved.id).toEqual(expect.any(String));
    expect(openStore().getTransactions()).toEqual([saved]);
  });

  it('gives every transaction its own id', () => {
    const first = store.addTransaction(lunch);
    const second = store.addTransaction(lunch);
    expect(first.id).not.toBe(second.id);
  });

  it('deletes only the chosen transaction', () => {
    const first = store.addTransaction(lunch);
    const second = store.addTransaction(lunch);
    store.deleteTransaction(first.id);
    expect(store.getTransactions()).toEqual([second]);
  });

  it.each([0, -100, NaN, 10.5, Infinity])('rejects the amount %p', (amountCents) => {
    expect(() => store.addTransaction({ ...lunch, amountCents })).toThrow(/amount/i);
    expect(store.getTransactions()).toEqual([]);
  });
});

describe('categories', () => {
  const coffee = { kind: 'expense', name: 'Coffee', icon: 'coffee' } as const;

  it('saves a new category with the name trimmed', () => {
    store.addCategory({ ...coffee, name: '  Coffee ' });
    expect(openStore().getCategories()).toContainEqual(expect.objectContaining(coffee));
  });

  it('rejects a blank name', () => {
    expect(() => store.addCategory({ ...coffee, name: '   ' })).toThrow(/name/i);
  });

  it('rejects a name already used by the same kind, ignoring case', () => {
    expect(() => store.addCategory({ ...coffee, name: 'food' })).toThrow(/exists/i);
  });

  it('allows the same name for the other kind', () => {
    expect(() => store.addCategory({ kind: 'income', name: 'Food', icon: 'utensils' })).not.toThrow();
  });
});

describe('choosing expense categories during onboarding', () => {
  it('replaces the expense categories, keeps Other, and leaves income alone', () => {
    store.chooseExpenseCategories([
      { name: 'Food', icon: 'utensils' },
      { name: 'Coffee', icon: 'coffee' },
    ]);
    const names = (kind: string) => store.getCategories().filter((c) => c.kind === kind).map((c) => c.name);
    expect(names('expense')).toEqual(['Food', 'Coffee', 'Other']);
    expect(names('income')).toHaveLength(6);
    expect(store.getCategories().find((c) => c.name === 'Food')?.id).toBe('food');
  });
});

describe('goals', () => {
  const trip = { name: 'Japan trip', icon: 'plane', targetCents: 300000, startingCents: 80000, months: 6 };

  it('saves a goal and money added to it', () => {
    const goal = store.addGoal(trip);
    const entry = store.addGoalEntry({ goalId: goal.id, amountCents: 5000, date: '2026-12-28' });
    const reopened = openStore();
    expect(reopened.getGoals()).toEqual([goal]);
    expect(reopened.getGoalEntries()).toEqual([entry]);
  });

  it('rejects a blank name and a target of zero', () => {
    expect(() => store.addGoal({ ...trip, name: ' ' })).toThrow(/name/i);
    expect(() => store.addGoal({ ...trip, targetCents: 0 })).toThrow(/amount/i);
  });

  it('rejects money for a goal that does not exist', () => {
    expect(() => store.addGoalEntry({ goalId: 'missing', amountCents: 5000, date: '2026-12-28' })).toThrow(/goal/i);
  });
});

describe('budgets', () => {
  it('keeps one budget per category, with the latest limit', () => {
    store.saveBudget({ categoryId: 'food', limitCents: 30000 });
    store.saveBudget({ categoryId: 'food', limitCents: 45000 });
    expect(store.getBudgets()).toEqual([{ categoryId: 'food', limitCents: 45000 }]);
  });

  it('rejects a limit of zero', () => {
    expect(() => store.saveBudget({ categoryId: 'food', limitCents: 0 })).toThrow(/amount/i);
  });
});

describe('logging and damaged data', () => {
  it('logs the record id but not the note or amount', () => {
    const saved = store.addTransaction({ ...lunch, note: 'private note', amountCents: 987654 });
    const logged = JSON.stringify(jest.mocked(console.log).mock.calls);
    expect(logged).toContain(saved.id);
    expect(logged).not.toContain('private note');
    expect(logged).not.toContain('987654');
  });

  it('returns the default and logs an error when stored data is corrupt', () => {
    mockStorage.set('sinop.transactions', '{not json');
    expect(store.getTransactions()).toEqual([]);
    expect(console.error).toHaveBeenCalled();
  });

  it('keeps a copy of corrupt data before overwriting it', () => {
    mockStorage.set('sinop.transactions', '{not json');
    store.addTransaction(lunch);
    expect(mockStorage.get('sinop.transactions.corrupt')).toBe('{not json');
  });
});
