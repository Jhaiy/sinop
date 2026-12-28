import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { setAmountsShown } from '@/lib/privacy';
import { addDays, paydayText, toDateKey } from '@/lib/finance';
import { saveAutomation, saveSettings } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const saved = (key: string) => JSON.parse(storage.get(`sinop.${key}`) ?? '[]');

const openAt = (url: string) => renderRouter('./src/app', { initialUrl: url });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const pressLabelled = (label: string) => fireEvent.press(screen.getByLabelText(label));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

const today = toDateKey(new Date());
const salary = { categoryId: 'salary', amountCents: 300000, frequency: 'monthly' as const, dates: [today], askFirst: false };

beforeEach(() => {
  setAmountsShown(true);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  storage.clear();
  saveSettings({ onboarded: true, currency: 'SGD' });
});

afterEach(() => jest.restoreAllMocks());

it('opens from Profile and creates an automation', async () => {
  await openAt('/profile');
  await press('Automations');
  await press('+ New automation');
  await type('Amount', '2500');
  await press('Turn on');
  expect(saved('automations')).toEqual([expect.objectContaining({ categoryId: 'salary', amountCents: 250000, frequency: 'monthly', askFirst: false, on: true })]);
  expect(screen.getByText('Salary · S$ 2,500')).toBeTruthy();
});

it('asks for a second date when paid twice a month', async () => {
  await openAt('/automation');
  expect(screen.queryByText('Second payday')).toBeNull();
  await press('Twice a month');
  expect(screen.getByText('Second payday')).toBeTruthy();
});

it('pauses from the list', async () => {
  saveAutomation(salary, today);
  await openAt('/automations');
  await fireEvent(screen.getByLabelText('Salary automation'), 'valueChange', false);
  expect(saved('automations')[0].on).toBe(false);
  expect(screen.getByText('Paused')).toBeTruthy();
});

it('deletes on the second tap', async () => {
  saveAutomation(salary, today);
  await openAt('/automations');
  await pressLabelled('Edit Salary automation');
  await pressLabelled('Delete automation');
  await pressLabelled('Tap again to delete this automation');
  expect(saved('automations')).toEqual([]);
});

it('adds a due payment when the app opens', async () => {
  saveAutomation(salary, today);
  await openAt('/');
  expect(saved('transactions')).toEqual([expect.objectContaining({ amountCents: 300000, date: today })]);
});

it('asks on Home first, and lets the amount be changed', async () => {
  saveAutomation({ ...salary, askFirst: true }, today);
  await openAt('/');
  expect(saved('transactions')).toEqual([]);
  await pressLabelled('Add Salary payment');
  await type('Amount', '3100');
  await press('Save salary income');
  expect(saved('transactions')).toEqual([expect.objectContaining({ amountCents: 310000, date: today })]);
  expect(screen.queryByLabelText('Add Salary payment')).toBeNull();
});

it('skips a payment from Home', async () => {
  saveAutomation({ ...salary, dates: [addDays(today, -1)], askFirst: true }, addDays(today, -1));
  await openAt('/');
  await pressLabelled('Skip Salary payment');
  expect(saved('transactions')).toEqual([]);
  expect(screen.queryByLabelText('Skip Salary payment')).toBeNull();
});

it('offers to automate an income', async () => {
  await openAt('/add?type=income');
  await press('Get this regularly? Automate it');
  expect(screen.getByText('New automation')).toBeTruthy();
});

it('shows paydays without a month, and changes them only on Set date', async () => {
  saveAutomation(salary, today);
  const [automation] = saved('automations');
  await openAt(`/automation?id=${automation.id}`);
  const day = Number(today.slice(8));
  const other = day === 10 ? 11 : 10;
  const label = paydayText('monthly', today);
  const otherLabel = paydayText('monthly', `${today.slice(0, 8)}${other}`);

  const pick = async () => {
    await press(label);
    expect(screen.queryByLabelText('Next')).toBeNull();
    await pressLabelled(`Day ${other}`);
  };

  await pick();
  await pressLabelled('Close date picker');
  expect(screen.getByText(label)).toBeTruthy();

  await pick();
  await press('Set date');
  expect(screen.getByText(otherLabel)).toBeTruthy();
});
