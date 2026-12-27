import * as finance from '../finance';
import type { Goal, GoalEntry, Transaction } from '../store';

// 2026-12-28 is a Monday.
const TODAY = '2026-12-28';

let nextId = 0;
function expense(date: string, amountCents: number, categoryId = 'food'): Transaction {
  nextId += 1;
  return { id: `t${nextId}`, kind: 'expense', amountCents, categoryId, date, note: '' };
}
function income(date: string, amountCents: number): Transaction {
  return { ...expense(date, amountCents, 'salary'), kind: 'income' };
}

const goal: Goal = { id: 'g1', name: 'Travel', icon: 'plane', targetCents: 100000, startingCents: 40000, months: 6 };
const addedToGoal = (amountCents: number, goalId = 'g1'): GoalEntry => ({ id: 'e1', goalId, amountCents, date: TODAY });

describe('toCents', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['0.10', 10],
    ['19.99', 1999],
    ['1,200.50', 120050],
  ])('reads %p as %p cents', (text, cents) => {
    expect(finance.toCents(text)).toBe(cents);
  });

  it.each(['', 'abc', '0', '-5', '1.2.3', '1.999'])('reads %p as not an amount', (text) => {
    expect(finance.toCents(text)).toBe(0);
  });
});

describe('dates', () => {
  it('uses the local day, not the UTC day', () => {
    // 01:00 in Singapore is still the previous day in UTC.
    expect(finance.toDateKey(new Date(2027, 0, 1, 1, 0))).toBe('2027-01-01');
  });

  it('steps back a month across a year boundary', () => {
    expect(finance.previousMonth('2027-01')).toBe('2026-12');
    expect(finance.previousMonth('2026-03')).toBe('2026-02');
  });

  it('keeps only the chosen month', () => {
    const december = expense('2026-12-31', 100);
    const list = [expense('2026-11-30', 100), december, expense('2027-01-01', 100), expense('2025-12-15', 100)];
    expect(finance.inMonth(list, '2026-12')).toEqual([december]);
  });
});

describe('totals', () => {
  it('adds cents exactly and subtracts expenses from income', () => {
    const list = [income(TODAY, 10), income(TODAY, 20), expense(TODAY, 5)];
    expect(finance.totals(list)).toEqual({ incomeCents: 30, expenseCents: 5, balanceCents: 25 });
  });

  it('is zero with no transactions', () => {
    expect(finance.totals([])).toEqual({ incomeCents: 0, expenseCents: 0, balanceCents: 0 });
  });

  it('compares with the previous month', () => {
    expect(finance.percentChange(15000, 10000)).toBe(50);
    expect(finance.percentChange(7500, 10000)).toBe(-25);
    expect(finance.percentChange(5000, 0)).toBeNull();
  });
});

describe('spending breakdowns', () => {
  it('groups this month by category, biggest first', () => {
    const list = [
      expense(TODAY, 2500, 'food'),
      expense(TODAY, 6000, 'bills'),
      expense(TODAY, 1500, 'food'),
      expense('2026-11-28', 9999, 'food'),
      income(TODAY, 9999),
    ];
    expect(finance.spendingByCategory(list, '2026-12')).toEqual([
      { categoryId: 'bills', cents: 6000, percent: 60 },
      { categoryId: 'food', cents: 4000, percent: 40 },
    ]);
  });

  it('splits the last 28 days into four weeks, oldest first', () => {
    const list = [
      expense('2026-11-30', 999), // 28 days ago, outside
      expense('2026-12-01', 100), // first day of week 1
      expense('2026-12-07', 100), // last day of week 1
      expense('2026-12-08', 200),
      expense('2026-12-15', 300),
      expense('2026-12-22', 400),
      expense(TODAY, 400),
      expense('2026-12-29', 999), // in the future
      income(TODAY, 999),
    ];
    expect(finance.spendingByWeek(list, TODAY)).toEqual([200, 200, 300, 800]);
  });
});

describe('budgets', () => {
  const food = { categoryId: 'food', limitCents: 10000 };

  it('counts this month’s spending in that category only', () => {
    const list = [expense(TODAY, 3000), expense(TODAY, 500, 'bills'), expense('2026-11-28', 900), income(TODAY, 100)];
    expect(finance.budgetStatus(food, list, '2026-12')).toEqual({ spentCents: 3000, percent: 30, nearLimit: false });
  });

  it.each([
    [7999, false],
    [8000, true],
    [12000, true],
  ])('with %p of 10000 cents spent, near limit is %p', (spent, nearLimit) => {
    expect(finance.budgetStatus(food, [expense(TODAY, spent)], '2026-12').nearLimit).toBe(nearLimit);
  });

  it('works out what is left from the monthly limit', () => {
    expect(finance.leftToSpend(50000, [food], [expense(TODAY, 3000)], '2026-12')).toBe(47000);
  });

  it('uses the sum of budgets when there is no monthly limit', () => {
    const budgets = [food, { categoryId: 'bills', limitCents: 5000 }];
    expect(finance.leftToSpend(0, budgets, [expense(TODAY, 3000)], '2026-12')).toBe(12000);
  });

  it('goes negative when overspent, and is zero with no limit at all', () => {
    expect(finance.leftToSpend(1000, [], [expense(TODAY, 3000)], '2026-12')).toBe(-2000);
    expect(finance.leftToSpend(0, [], [expense(TODAY, 3000)], '2026-12')).toBe(0);
  });
});

describe('goals and pay', () => {
  it('adds money to the starting amount, for that goal only', () => {
    const entries = [addedToGoal(10000), addedToGoal(99999, 'other')];
    expect(finance.goalProgress(goal, entries)).toEqual({ savedCents: 50000, percent: 50 });
  });

  it('caps the percentage at 100', () => {
    expect(finance.goalProgress(goal, [addedToGoal(100000)]).percent).toBe(100);
  });

  it('rounds the monthly amount up and never goes below zero', () => {
    expect(finance.monthlyNeeded(100000, 0, 3)).toBe(33334);
    expect(finance.monthlyNeeded(100000, 120000, 3)).toBe(0);
  });

  it.each([
    ['monthly', 100000],
    ['twiceMonthly', 200000],
    ['weekly', 433333],
  ] as const)('turns %s pay into pay per month', (frequency, perMonth) => {
    expect(finance.monthlyPay(100000, frequency)).toBe(perMonth);
  });
});

describe('logging streak', () => {
  it('counts consecutive days across a month boundary', () => {
    const list = [expense('2026-11-29', 1), expense('2026-11-30', 1), expense('2026-12-01', 1), expense('2026-12-01', 1)];
    expect(finance.loggingStreak(list, '2026-12-01')).toBe(3);
  });

  it('stays alive until today is over', () => {
    expect(finance.loggingStreak([expense('2026-12-26', 1), expense('2026-12-27', 1)], TODAY)).toBe(2);
  });

  it('resets after a missed day', () => {
    expect(finance.loggingStreak([expense('2026-12-26', 1)], TODAY)).toBe(0);
    expect(finance.loggingStreak([expense('2026-12-26', 1), expense(TODAY, 1)], TODAY)).toBe(1);
  });
});

describe('milestones', () => {
  const nothing = { transactions: [], goals: [], goalEntries: [], budgets: [], today: TODAY };
  const types = (data: Partial<Parameters<typeof finance.milestones>[0]>) =>
    finance.milestones({ ...nothing, ...data }).map((m) => m.type);

  it('has none without data', () => {
    expect(finance.milestones(nothing)).toEqual([]);
  });

  it('reports lower spending than the same days last month', () => {
    const transactions = [expense('2026-11-10', 10000), expense('2026-12-10', 7500)];
    expect(finance.milestones({ ...nothing, transactions })).toContainEqual({ type: 'spentLess', percent: 25 });
  });

  it('ignores last month’s days after today’s date', () => {
    const transactions = [expense('2026-11-20', 10000), expense('2026-12-05', 500)];
    expect(types({ transactions, today: '2026-12-05' })).not.toContain('spentLess');
  });

  it('reports a goal at half, then reached', () => {
    expect(types({ goals: [goal] })).toEqual([]);
    expect(types({ goals: [goal], goalEntries: [addedToGoal(10000)] })).toEqual(['goalHalfway']);
    expect(types({ goals: [goal], goalEntries: [addedToGoal(60000)] })).toEqual(['goalReached']);
  });

  // Weekly allowance = monthly budgets x 12 / 52. 52000 a month allows 12000 a week.
  const budgets = [{ categoryId: 'food', limitCents: 52000 }];

  it('reports last Monday-to-Sunday week kept under budget', () => {
    const transactions = [expense('2026-12-21', 3000), expense('2026-12-27', 3000)];
    expect(finance.milestones({ ...nothing, budgets, transactions })).toContainEqual({ type: 'budgetKept', percentUsed: 50 });
  });

  it('does not report a week that was over budget or had no spending', () => {
    expect(types({ budgets, transactions: [expense('2026-12-22', 12001)] })).not.toContain('budgetKept');
    expect(types({ budgets, transactions: [expense('2026-12-20', 100)] })).not.toContain('budgetKept');
  });

  it('reports a streak from 7 days', () => {
    const days = [22, 23, 24, 25, 26, 27, 28].map((d) => expense(`2026-12-${d}`, 1));
    expect(types({ transactions: days.slice(1) })).not.toContain('streak');
    expect(finance.milestones({ ...nothing, transactions: days })).toContainEqual({ type: 'streak', days: 7 });
  });
});

describe('formatMoney', () => {
  it.each([
    [123456, 'SGD', 'S$ 1,234.56'],
    [100000000, 'PHP', '₱ 1,000,000'],
    [-2000, 'USD', '-US$ 20'],
    [5, 'EUR', '€ 0.05'],
    [0, 'unknown', 'S$ 0'],
  ])('shows %p cents in %p as %p', (cents, currency, text) => {
    expect(finance.formatMoney(cents, currency)).toBe(text);
  });
});

describe('chart series', () => {
  it('lists the months ending with this one', () => {
    expect(finance.lastMonths('2027-02-10', 4)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
  });

  const list = [income('2026-07-01', 500), expense('2026-12-28', 100), expense('2026-12-22', 40), expense('2026-06-30', 9)];

  it('totals money in and out per month for the last 6 months', () => {
    const points = finance.flowSeries(list, '6months', TODAY);
    expect(points.map((p) => p.label)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
    expect(points[0]).toMatchObject({ incomeCents: 500, expenseCents: 0 });
    expect(points[5]).toMatchObject({ incomeCents: 0, expenseCents: 140 });
  });

  it('totals per day for the last 7 days', () => {
    const points = finance.flowSeries(list, '7days', TODAY);
    expect(points).toHaveLength(7);
    expect(points[0]).toMatchObject({ label: '22', expenseCents: 40 });
    expect(points[6]).toMatchObject({ label: '28', expenseCents: 100 });
  });

  it('totals in 5-day blocks for the last 30 days', () => {
    const points = finance.flowSeries(list, '30days', TODAY);
    expect(points).toHaveLength(6);
    expect(points[4].expenseCents).toBe(40);
    expect(points[5].expenseCents).toBe(100);
  });

  it('adds up what had been saved by the end of each month', () => {
    const entries = [{ ...addedToGoal(1000), date: '2026-11-15' }, addedToGoal(500)];
    expect(finance.savedByMonth([goal], entries, ['2026-10', '2026-11', '2026-12'])).toEqual([40000, 41000, 41500]);
  });
});
