import { dueDates, nextDate, scheduleText } from '../finance';
import {
  confirmAutomation,
  deleteAutomation,
  deleteCategory,
  getAutomations,
  getTransactions,
  runAutomations,
  saveAutomation,
  setAutomationOn,
  skipAutomation,
} from '../store';

const storage: Map<string, string> = (globalThis as any).mockStorage;

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
});

afterEach(() => jest.restoreAllMocks());

const salary = { categoryId: 'salary', amountCents: 300000, frequency: 'monthly' as const, dates: ['2026-01-15'], askFirst: false };
const days = () => getTransactions().map((t) => t.date);

describe('schedules', () => {
  it('lists weekly, monthly and twice-monthly dates after a day', () => {
    expect(dueDates({ frequency: 'weekly', dates: ['2026-01-02'] }, '2026-01-02', '2026-01-20')).toEqual(['2026-01-09', '2026-01-16']);
    expect(dueDates({ frequency: 'monthly', dates: ['2026-01-15'] }, '2026-01-01', '2026-03-15')).toEqual(['2026-01-15', '2026-02-15', '2026-03-15']);
    expect(dueDates({ frequency: 'twiceMonthly', dates: ['2026-01-30', '2026-02-15'] }, '2026-01-01', '2026-03-01')).toEqual(['2026-01-30', '2026-02-15', '2026-02-28']);
  });

  it('uses the last day of a shorter month, then goes back to the chosen day', () => {
    expect(dueDates({ frequency: 'monthly', dates: ['2026-01-31'] }, '2026-01-31', '2026-03-31')).toEqual(['2026-02-28', '2026-03-31']);
  });

  it('finds the next date, today included', () => {
    expect(nextDate({ frequency: 'monthly', dates: ['2026-01-15'] }, '2026-01-15')).toBe('2026-01-15');
    expect(nextDate({ frequency: 'monthly', dates: ['2026-01-15'] }, '2026-01-16')).toBe('2026-02-15');
  });

  it('describes itself', () => {
    expect(scheduleText({ frequency: 'weekly', dates: ['2026-01-02'] })).toBe('Every Friday');
    expect(scheduleText({ frequency: 'monthly', dates: ['2026-01-23'] })).toBe('Monthly on the 23rd');
    expect(scheduleText({ frequency: 'twiceMonthly', dates: ['2026-01-30', '2026-02-11'] })).toBe('Twice a month on the 11th and 30th');
  });
});

describe('running automations', () => {
  it('adds each missed payday once', () => {
    saveAutomation(salary, '2026-01-10');
    expect(runAutomations('2026-01-14')).toEqual([]);
    expect(runAutomations('2026-03-20')).toHaveLength(3);
    expect(runAutomations('2026-03-20')).toEqual([]);
    expect(days()).toEqual(['2026-01-15', '2026-02-15', '2026-03-15']);
    expect(getTransactions()[0]).toMatchObject({ kind: 'income', amountCents: 300000, categoryId: 'salary' });
  });

  it('does not add again after an edit on the payday', () => {
    const { id } = saveAutomation(salary, '2026-01-15');
    runAutomations('2026-01-15');
    saveAutomation({ ...salary, amountCents: 100 }, '2026-01-15', id);
    runAutomations('2026-01-15');
    expect(days()).toEqual(['2026-01-15']);
  });

  it('skips what it missed while paused', () => {
    const { id } = saveAutomation(salary, '2026-01-10');
    setAutomationOn(id, false, '2026-01-10');
    runAutomations('2026-02-20');
    setAutomationOn(id, true, '2026-02-20');
    runAutomations('2026-03-15');
    expect(days()).toEqual(['2026-03-15']);
  });

  it('waits to be asked, then adds what was confirmed or skips', () => {
    const { id } = saveAutomation({ ...salary, askFirst: true }, '2026-01-10');
    expect(runAutomations('2026-02-20')).toEqual([]);
    confirmAutomation(id, '2026-01-15', { kind: 'income', amountCents: 5, categoryId: 'salary', date: '2026-01-16', note: '' });
    skipAutomation(id, '2026-02-15');
    expect(days()).toEqual(['2026-01-16']);
    expect(getAutomations()[0].doneThrough).toBe('2026-02-15');
  });

  it('rejects a bad amount or category', () => {
    expect(() => saveAutomation({ ...salary, amountCents: 0 }, '2026-01-10')).toThrow('above zero');
    expect(() => saveAutomation({ ...salary, categoryId: 'food' }, '2026-01-10')).toThrow('income type');
  });

  it('goes away when deleted, or with its category', () => {
    const { id } = saveAutomation(salary, '2026-01-10');
    deleteAutomation(id);
    expect(getAutomations()).toEqual([]);
    saveAutomation(salary, '2026-01-10');
    deleteCategory('salary');
    expect(getAutomations()).toEqual([]);
  });
});
