// Pure calculations. Data comes in as arguments; nothing here reads storage.
// Money is in whole cents. Days are 'YYYY-MM-DD', months are 'YYYY-MM'.

import type { Account, Budget, Goal, GoalEntry, PayFrequency, Transaction } from './store';

export type Milestone =
  | { type: 'spentLess'; percent: number }
  | { type: 'goalHalfway' | 'goalReached'; goalId: string; savedCents: number; targetCents: number }
  | { type: 'budgetKept'; percentUsed: number }
  | { type: 'streak'; days: number };

export const CURRENCIES = [
  { code: 'SGD', symbol: 'S$', name: 'Singapore dollar' },
  { code: 'USD', symbol: 'US$', name: 'US dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British pound' },
  { code: 'PHP', symbol: '₱', name: 'Philippine peso' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian ringgit' },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian rupiah' },
  { code: 'JPY', symbol: '¥', name: 'Japanese yen' },
  { code: 'AUD', symbol: 'A$', name: 'Australian dollar' },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong dollar' },
  { code: 'INR', symbol: '₹', name: 'Indian rupee' },
  { code: 'THB', symbol: '฿', name: 'Thai baht' },
];

export function currencySymbol(code: string): string {
  return (CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0]).symbol;
}

/** 123456 -> "S$ 1,234.56". Changes the symbol only; amounts are never converted. */
export function formatMoney(cents: number, currency: string): string {
  const absolute = Math.abs(cents);
  const whole = String(Math.floor(absolute / 100)).replace(/\B(?=(\d{3})+$)/g, ',');
  const fraction = absolute % 100 ? `.${String(absolute % 100).padStart(2, '0')}` : '';
  return `${cents < 0 ? '-' : ''}${currencySymbol(currency)} ${whole}${fraction}`;
}

const STREAK_MILESTONE_DAYS = 7;
const NEAR_LIMIT_PERCENT = 80;

/** Typed text to cents. Returns 0 when the text is not a positive amount. */
export function toCents(text: string): number {
  const cleaned = text.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return 0;
  return Math.round(Number(cleaned) * 100);
}

export function toDateKey(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The day `days` after `day` (negative goes back). */
export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split('-').map(Number);
  return toDateKey(new Date(year, month - 1, date + days));
}

export function previousMonth(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return toDateKey(new Date(year, number - 2, 1)).slice(0, 7);
}

export function inMonth(transactions: Transaction[], month: string): Transaction[] {
  return transactions.filter((t) => t.date.startsWith(month));
}

function sum(items: { amountCents: number }[]): number {
  return items.reduce((total, item) => total + item.amountCents, 0);
}

function percentOf(part: number, whole: number): number {
  return whole ? Math.round((part / whole) * 100) : 0;
}

export function totals(transactions: Transaction[]): { incomeCents: number; expenseCents: number; balanceCents: number } {
  const incomeCents = sum(transactions.filter((t) => t.kind === 'income'));
  const expenseCents = sum(transactions.filter((t) => t.kind === 'expense'));
  return { incomeCents, expenseCents, balanceCents: incomeCents - expenseCents };
}

/** What the records against an account add up to: income in, expenses and goal money out. */
export function accountFlow(accountId: string, transactions: Transaction[], entries: GoalEntry[], month = '9999-12'): number {
  const mine = <T extends { accountId?: string; date: string }>(list: T[]) =>
    list.filter((item) => item.accountId === accountId && item.date.slice(0, 7) <= month);
  return totals(mine(transactions)).balanceCents - sum(mine(entries));
}

/** What an account holds, counting records up to the end of `month`. */
export function accountBalance(account: Account, transactions: Transaction[], entries: GoalEntry[], month?: string): number {
  return account.openingCents + accountFlow(account.id, transactions, entries, month);
}

/** "Everyday ··1234" for a card with its digits, otherwise just the name. */
export function accountLabel({ type, name, last4 }: Account): string {
  return type === 'card' && last4 ? `${name} ··${last4}` : name;
}

/** "Across 2 cards and 1 e-wallet". */
export function accountSummary(accounts: Account[]): string {
  const count = (type: Account['type'], noun: string) => {
    const n = accounts.filter((a) => a.type === type).length;
    return n ? `${n} ${noun}${n > 1 ? 's' : ''}` : '';
  };
  return `Across ${[count('card', 'card'), count('wallet', 'e-wallet')].filter(Boolean).join(' and ')}`;
}

/** Whole percent, or null when there is nothing to compare with. */
export function percentChange(currentCents: number, previousCents: number): number | null {
  if (!previousCents) return null;
  return Math.round(((currentCents - previousCents) / Math.abs(previousCents)) * 100);
}

/** Expenses only, biggest first. */
export function spendingByCategory(
  transactions: Transaction[],
  month: string
): { categoryId: string; cents: number; percent: number }[] {
  const expenses = inMonth(transactions, month).filter((t) => t.kind === 'expense');
  const byCategory = new Map<string, number>();
  expenses.forEach((t) => byCategory.set(t.categoryId, (byCategory.get(t.categoryId) ?? 0) + t.amountCents));
  const total = sum(expenses);
  return [...byCategory]
    .map(([categoryId, cents]) => ({ categoryId, cents, percent: percentOf(cents, total) }))
    .sort((a, b) => b.cents - a.cents);
}

/** Transactions dated from `first` to `last`, both included. */
export function between(transactions: Transaction[], first: string, last: string): Transaction[] {
  return transactions.filter((t) => t.date >= first && t.date <= last);
}

/** Expenses in four 7-day blocks ending today, oldest first. */
export function spendingByWeek(transactions: Transaction[], today: string): number[] {
  return [3, 2, 1, 0].map((weeksAgo) => {
    const last = addDays(today, -7 * weeksAgo);
    return totals(between(transactions, addDays(last, -6), last)).expenseCents;
  });
}

export function budgetStatus(
  budget: Budget,
  transactions: Transaction[],
  month: string
): { spentCents: number; percent: number; nearLimit: boolean } {
  const inCategory = inMonth(transactions, month).filter((t) => t.categoryId === budget.categoryId);
  const spentCents = totals(inCategory).expenseCents;
  return {
    spentCents,
    percent: percentOf(spentCents, budget.limitCents),
    // Compared without rounding, so 79.99% is not "near".
    nearLimit: spentCents * 100 >= budget.limitCents * (budget.warnPercent ?? NEAR_LIMIT_PERCENT),
  };
}

function budgetTotal(budgets: Budget[]): number {
  return budgets.reduce((total, budget) => total + budget.limitCents, 0);
}

export function leftToSpend(
  monthlyLimitCents: number,
  budgets: Budget[],
  transactions: Transaction[],
  month: string
): number {
  const limit = monthlyLimitCents || budgetTotal(budgets);
  if (!limit) return 0;
  return limit - totals(inMonth(transactions, month)).expenseCents;
}

export function goalProgress(goal: Goal, entries: GoalEntry[]): { savedCents: number; percent: number } {
  const savedCents = Math.max(goal.startingCents + sum(entries.filter((e) => e.goalId === goal.id)), 0);
  return { savedCents, percent: Math.min(percentOf(savedCents, goal.targetCents), 100) };
}

export function monthlyNeeded(targetCents: number, savedCents: number, months: number): number {
  return Math.ceil(Math.max(targetCents - savedCents, 0) / months);
}

export function monthlyPay(payCents: number, frequency: PayFrequency): number {
  const paydaysPerMonth = { monthly: 1, twiceMonthly: 2, weekly: 52 / 12 };
  return Math.round(payCents * paydaysPerMonth[frequency]);
}

export function loggingStreak(transactions: Transaction[], today: string): number {
  const loggedDays = new Set(transactions.map((t) => t.date));
  // Today only breaks the streak once it is over.
  let day = loggedDays.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (loggedDays.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1];
}

/** `count` months ending with today's, oldest first. */
export function lastMonths(today: string, count: number): string[] {
  const months = [today.slice(0, 7)];
  while (months.length < count) months.unshift(previousMonth(months[0]));
  return months;
}

export type FlowRange = '6months' | '30days' | '7days';
export type FlowPoint = { label: string; incomeCents: number; expenseCents: number };

function flowPoint(label: string, transactions: Transaction[]): FlowPoint {
  const { incomeCents, expenseCents } = totals(transactions);
  return { label, incomeCents, expenseCents };
}

/** Money in and out: by month, by 5-day block or by day, oldest first. */
export function flowSeries(transactions: Transaction[], range: FlowRange, today: string): FlowPoint[] {
  if (range === '6months') {
    return lastMonths(today, 6).map((month) => flowPoint(monthName(month), inMonth(transactions, month)));
  }
  const blockDays = range === '7days' ? 1 : 5;
  const blocks = range === '7days' ? 7 : 6;
  return Array.from({ length: blocks }, (_, index) => {
    const last = addDays(today, -blockDays * (blocks - 1 - index));
    const first = addDays(last, 1 - blockDays);
    return flowPoint(String(Number(last.slice(8))), between(transactions, first, last));
  });
}

/** Total saved across these goals by the end of each month. */
export function savedByMonth(goals: Goal[], entries: GoalEntry[], months: string[]): number[] {
  return months.map((month) => {
    const soFar = entries.filter((e) => e.date.slice(0, 7) <= month);
    return goals.reduce((total, goal) => total + goalProgress(goal, soFar).savedCents, 0);
  });
}

export type Schedule = { frequency: PayFrequency; dates: string[] };

/** The first day a schedule can pay on. Only twice a month uses the second date. */
function startDay({ frequency, dates }: Schedule): string {
  return frequency === 'twiceMonthly' && dates[1] < dates[0] ? dates[1] : dates[0];
}

function isPayday({ frequency, dates }: Schedule, day: string): boolean {
  const [year, month, date] = day.split('-').map(Number);
  if (frequency === 'weekly') {
    const [y, m, d] = dates[0].split('-').map(Number);
    return new Date(year, month - 1, date).getDay() === new Date(y, m - 1, d).getDay();
  }
  const monthLength = new Date(year, month, 0).getDate();
  // A shorter month pays on its last day.
  return dates.slice(0, frequency === 'twiceMonthly' ? 2 : 1).some((anchor) => Math.min(Number(anchor.slice(8)), monthLength) === date);
}

/** Paydays after `after`, up to and including `through`, oldest first. */
export function dueDates(schedule: Schedule, after: string, through: string): string[] {
  const start = startDay(schedule);
  const due: string[] = [];
  for (let day = after < start ? start : addDays(after, 1); day <= through; day = addDays(day, 1)) {
    if (isPayday(schedule, day)) due.push(day);
  }
  return due;
}

/** The first payday on or after `from`. */
export function nextDate(schedule: Schedule, from: string): string {
  const start = startDay(schedule);
  const begin = from > start ? from : start;
  return dueDates(schedule, addDays(begin, -1), addDays(begin, 31))[0];
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

/** The day a payday repeats on, without its month: "Friday" when weekly, else "23rd". */
export function paydayText(frequency: Schedule['frequency'], day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return frequency === 'weekly' ? WEEKDAYS[new Date(year, month - 1, date).getDay()] : ordinal(date);
}

export function scheduleText({ frequency, dates }: Schedule): string {
  if (frequency === 'weekly') return `Every ${paydayText(frequency, dates[0])}`;
  if (frequency === 'monthly') return `Monthly on the ${paydayText(frequency, dates[0])}`;
  const [first, second] = dates.map((day) => Number(day.slice(8))).sort((a, b) => a - b);
  return `Twice a month on the ${ordinal(first)} and ${ordinal(second)}`;
}

/** "2026-01-05" -> "5 Jan". */
export function shortDay(day: string): string {
  return `${Number(day.slice(8))} ${monthName(day)}`;
}

function spentLessMilestone(transactions: Transaction[], today: string): Milestone[] {
  const month = today.slice(0, 7);
  const lastMonth = previousMonth(month);
  const sameDayLastMonth = `${lastMonth}-${today.slice(8)}`;
  const now = totals(between(transactions, `${month}-01`, today)).expenseCents;
  const before = totals(between(transactions, `${lastMonth}-01`, sameDayLastMonth)).expenseCents;
  const change = percentChange(now, before);
  return change !== null && change < 0 ? [{ type: 'spentLess', percent: -change }] : [];
}

function goalMilestones(goals: Goal[], entries: GoalEntry[]): Milestone[] {
  return goals.flatMap((goal): Milestone[] => {
    const { savedCents, percent } = goalProgress(goal, entries);
    if (percent < 50) return [];
    const type = savedCents >= goal.targetCents ? 'goalReached' : 'goalHalfway';
    return [{ type, goalId: goal.id, savedCents, targetCents: goal.targetCents }];
  });
}

/** Checks the last full Monday-to-Sunday week against a week's share of the monthly budgets. */
function budgetKeptMilestone(budgets: Budget[], transactions: Transaction[], today: string): Milestone[] {
  const [year, month, date] = today.split('-').map(Number);
  const daysSinceMonday = (new Date(year, month - 1, date).getDay() + 6) % 7;
  const sunday = addDays(today, -daysSinceMonday - 1);
  const budgeted = new Set(budgets.map((b) => b.categoryId));
  const week = between(transactions, addDays(sunday, -6), sunday).filter((t) => budgeted.has(t.categoryId));
  const spent = totals(week).expenseCents;
  const allowance = Math.round((budgetTotal(budgets) * 12) / 52);
  if (!spent || spent > allowance) return [];
  return [{ type: 'budgetKept', percentUsed: percentOf(spent, allowance) }];
}

export function milestones(data: {
  transactions: Transaction[];
  goals: Goal[];
  goalEntries: GoalEntry[];
  budgets: Budget[];
  today: string;
}): Milestone[] {
  const { transactions, goals, goalEntries, budgets, today } = data;
  const days = loggingStreak(transactions, today);
  return [
    ...spentLessMilestone(transactions, today),
    ...goalMilestones(goals, goalEntries),
    ...budgetKeptMilestone(budgets, transactions, today),
    ...(days >= STREAK_MILESTONE_DAYS ? [{ type: 'streak', days } as const] : []),
  ];
}
