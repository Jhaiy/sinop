import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { saveSettings } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const saved = (key: string) => JSON.parse(storage.get(`sinop.${key}`) ?? 'null');

const openApp = () => renderRouter('./src/app');
const press = (label: string) => fireEvent.press(screen.getByText(label));
const pressLabelled = (label: string) => fireEvent.press(screen.getByLabelText(label));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const onStep = (step: number) => expect(screen.getByLabelText(`Step ${step} of 8`)).toBeTruthy();

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  // A write through the store drops its cached copy of the previous test's data.
  saveSettings({ onboarded: false, name: '', theme: 'light', currency: 'SGD', payCents: 0, monthlyLimitCents: 0 });
  storage.clear();
});

afterEach(() => jest.restoreAllMocks());

async function goToStep(step: number) {
  await openApp();
  await press('Get started');
  for (let current = 2; current < step; current++) await press('Continue');
}

describe('first launch', () => {
  it('shows onboarding', async () => {
    await openApp();
    expect(screen.getByText('Welcome to Sinop')).toBeTruthy();
    expect(screen.getByText('Get started')).toBeTruthy();
    onStep(1);
  });

  it('shows the Sinop logo on the welcome step', async () => {
    await openApp();
    expect(screen.getByLabelText('Sinop logo')).toBeTruthy();
  });

  it('goes straight to Home once onboarding is done', async () => {
    saveSettings({ onboarded: true });
    await openApp();
    expect(screen).toHavePathname('/');
    expect(screen.queryByText('Get started')).toBeNull();
  });
});

describe('onboarding steps', () => {
  it('moves forward and back', async () => {
    await goToStep(3);
    onStep(3);
    await press('Back');
    onStep(2);
  });

  it('offers Skip only on steps 5 to 7', async () => {
    await goToStep(4);
    expect(screen.queryByText('Skip for now')).toBeNull();
    await press('Continue');
    onStep(5);
    await press('Skip for now');
    onStep(6);
  });

  it('saves every choice and opens Home', async () => {
    await goToStep(2);
    await type('Your name', 'Alex');
    await press('Continue');
    await press('US dollar');
    await press('Continue');
    await press('Dark');
    await press('Continue');
    await type('Take-home pay each payday', '3000');
    await type('Monthly spending limit', '2000');
    await press('Continue');
    await press('Coffee');
    await press('Continue');
    await press('Travel');
    await type('Target amount', '1200');
    await press('Continue');
    expect(screen.getByText('You’re all set, Alex!')).toBeTruthy();
    await press('Go to dashboard');

    expect(screen).toHavePathname('/');
    expect(saved('settings')).toMatchObject({
      name: 'Alex',
      currency: 'USD',
      theme: 'dark',
      payCents: 300000,
      monthlyLimitCents: 200000,
      onboarded: true,
    });
    expect(saved('categories').filter((c: any) => c.kind === 'expense').map((c: any) => c.name)).toEqual([
      'Food',
      'Transport',
      'Bills',
      'Coffee',
      'Other',
    ]);
    expect(saved('goals')).toEqual([expect.objectContaining({ name: 'Travel', targetCents: 120000, months: 6 })]);
  });

  it('saves nothing from skipped steps', async () => {
    await goToStep(5);
    await type('Take-home pay each payday', '3000');
    await press('Skip for now');
    await press('Skip for now');
    await press('Skip for now');
    await press('Go to dashboard');
    expect(saved('settings')).toMatchObject({ payCents: 0, onboarded: true });
    expect(saved('categories')).toBeNull();
    expect(saved('goals')).toBeNull();
  });
});

describe('tabs', () => {
  beforeEach(() => saveSettings({ onboarded: true }));

  it('switches and remembers the theme', async () => {
    await openApp();
    await pressLabelled('Switch to dark theme');
    expect(saved('settings').theme).toBe('dark');
    expect(screen.getByLabelText('Switch to light theme')).toBeTruthy();
  });

  it('opens the three quick-add actions from the centre button', async () => {
    await openApp();
    expect(screen.queryByText('Add money to a goal')).toBeNull();
    await pressLabelled('Add');
    expect(screen.getByText('New goal')).toBeTruthy();
    expect(screen.getByText('Add money to a goal')).toBeTruthy();
    expect(screen.getByText('Add transaction')).toBeTruthy();
  });

  it('moves between tabs', async () => {
    await openApp();
    await pressLabelled('Budgets');
    expect(screen).toHavePathname('/budgets');
    await pressLabelled('Profile');
    expect(screen).toHavePathname('/profile');
  });
});
