import { ArrowRight, Camera, Check, Coffee, Receipt, Target, TrendingUp } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, Pressable, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { Bubble, Card, Choice, CurrencyList, Field, ProfilePicture, Screen, Txt } from '@/components/parts';
import { FormError } from '@/components/form';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useThemeColors } from '@/components/ui/theme-provider';
import { connectBackupFolder } from '@/lib/backup';
import { choosePhoto, setReminder } from '@/lib/device';
import { currencySymbol, formatMoney, monthlyNeeded, monthlyPay, toCents } from '@/lib/finance';
import { addGoal, chooseExpenseCategories, saveSettings, useSavedData, type PayFrequency } from '@/lib/store';

const LAST_STEP = 7;
const SKIPPABLE_STEPS = [4, 5, 6];

const CATEGORY_CHOICES = [
  { name: 'Food', icon: 'utensils' },
  { name: 'Transport', icon: 'car' },
  { name: 'Bills', icon: 'receipt' },
  { name: 'Shopping', icon: 'shopping-bag' },
  { name: 'Health', icon: 'heart-pulse' },
  { name: 'Coffee', icon: 'coffee' },
  { name: 'Home', icon: 'house' },
  { name: 'Travel', icon: 'plane' },
  { name: 'Fun', icon: 'gamepad' },
  { name: 'Study', icon: 'book-open' },
  { name: 'Pets', icon: 'paw-print' },
  { name: 'Gifts', icon: 'gift' },
];
const PRESELECTED = ['Food', 'Transport', 'Bills'];
const FREQUENCIES: { value: PayFrequency; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'twiceMonthly', label: 'Twice a month' },
  { value: 'weekly', label: 'Weekly' },
];
const GOAL_IDEAS = [
  { name: 'Emergency', icon: 'piggy-bank' },
  { name: 'Travel', icon: 'plane' },
  { name: 'Home', icon: 'house' },
];
const TIMEFRAMES = [3, 6, 12, 24];

function Heading({ title, hint, centered }: { title: string; hint: string; centered?: boolean }) {
  return (
    <View className={centered ? 'items-center gap-2' : 'gap-2'}>
      <Txt weight="700" className={centered ? 'text-center text-[28px] leading-9' : 'text-[28px] leading-9'} accessibilityRole="header">
        {title}
      </Txt>
      <Txt className={centered ? 'text-center text-[15px] text-muted-foreground' : 'text-[15px] text-muted-foreground'}>{hint}</Txt>
    </View>
  );
}

/** The bubbles around the logo on the welcome step, placed as in the wireframe (350 x 300). */
const BUBBLES = [
  { icon: TrendingUp, left: 20, top: 30, size: 72 },
  { icon: Target, left: 268, top: 44, size: 64 },
  { icon: Receipt, left: 36, top: 212, size: 60 },
  { icon: Coffee, left: 252, top: 200, size: 76 },
];

/** Bobs its child up and down. Reanimated stops this when the phone has reduced motion on. */
function Floating({ delay, style, children }: { delay: number; style: ViewStyle; children: React.ReactNode }) {
  const offset = useSharedValue(0);
  useEffect(() => {
    offset.value = withDelay(delay, withRepeat(withTiming(-10, { duration: 1500 }), -1, true));
  }, [delay, offset]);
  const floating = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  return <Animated.View style={[{ position: 'absolute' }, style, floating]}>{children}</Animated.View>;
}

function WelcomeArt() {
  const colors = useThemeColors();
  return (
    <View style={{ width: 350, height: 300 }}>
      <Floating delay={0} style={{ left: 105, top: 80 }}>
        <View className="h-[140px] w-[140px] items-center justify-center rounded-full bg-primary">
          <Logo size={104} color={colors.primaryForeground} />
        </View>
      </Floating>
      {BUBBLES.map(({ icon: BubbleIcon, left, top, size }, index) => (
        <Floating key={index} delay={(index + 1) * 300} style={{ left, top }}>
          <View className="items-center justify-center rounded-full border border-border bg-muted" style={{ width: size, height: size }}>
            <BubbleIcon size={size * 0.42} color={colors.foreground} />
          </View>
        </Floating>
      ))}
    </View>
  );
}

function Summary({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card>
      <Txt className="text-sm text-muted-foreground">{label}</Txt>
      <Txt weight="700" className="text-2xl">
        {value}
      </Txt>
      {note && <Txt className="text-sm text-muted-foreground">{note}</Txt>}
    </Card>
  );
}

export default function Onboarding() {
  const { settings } = useSavedData();
  const colors = useThemeColors();
  const [step, setStep] = useState(0);
  const [pay, setPay] = useState('');
  const [limit, setLimit] = useState('');
  const [frequency, setFrequency] = useState<PayFrequency>('monthly');
  const [categories, setCategories] = useState(PRESELECTED);
  const [skippedCategories, setSkippedCategories] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [target, setTarget] = useState('');
  const [months, setMonths] = useState(6);
  const [reminderProblem, setReminderProblem] = useState('');
  const [restoreProblem, setRestoreProblem] = useState('');

  const name = settings.name.trim();
  const comma = name ? `, ${name}` : '';
  const money = (cents: number) => formatMoney(cents, settings.currency);
  const symbol = currencySymbol(settings.currency);
  const income = monthlyPay(toCents(pay), frequency);
  const leftToSave = Math.max(income - toCents(limit), 0);
  const targetCents = toCents(target);
  const goalTitle = goalName.trim() || 'My goal';

  function skip() {
    if (step === 4) {
      setPay('');
      setLimit('');
    }
    if (step === 5) setSkippedCategories(true);
    if (step === 6) setTarget('');
    setStep(step + 1);
  }

  /** A restored backup has already been onboarded, so the app leaves this screen by itself. */
  async function restore() {
    const result = await connectBackupFolder();
    if (result === 'saved') setRestoreProblem('No backup was found in that folder. It will be used to back up from now on.');
    if (result === 'failed') setRestoreProblem('That folder could not be used. Try another one.');
  }

  function next() {
    if (step === 5) setSkippedCategories(false);
    setStep(step + 1);
  }

  function finish() {
    if (!skippedCategories) {
      chooseExpenseCategories(CATEGORY_CHOICES.filter((c) => categories.includes(c.name)));
    }
    if (targetCents) {
      const icon = GOAL_IDEAS.find((idea) => idea.name === goalName)?.icon ?? 'piggy-bank';
      addGoal({ name: goalTitle, icon, targetCents, startingCents: 0, months });
    }
    // Last, because this leaves the onboarding screen.
    saveSettings({ payCents: toCents(pay), payFrequency: frequency, monthlyLimitCents: toCents(limit), onboarded: true });
  }

  const steps = [
    <View key="welcome" className="flex-1 items-center justify-center gap-3">
      <WelcomeArt />
      <Txt weight="700" className="self-stretch text-center text-3xl" accessibilityRole="header">
        Welcome to Sinop
      </Txt>
      <Txt className="self-stretch text-center text-muted-foreground">
        Spend with care. Track spending, save for your goals and celebrate every bit of progress.
      </Txt>
      <Txt weight="600" className="self-stretch text-center">May sinop, may ipon.</Txt>
      <Txt className="self-stretch text-center text-muted-foreground">Spend wisely, and savings follow.</Txt>
    </View>,

    <View key="name" className="gap-4">
      <Heading title="First, what should we call you?" hint="Add your name, and a photo if you like." />
      <ProfilePicture name={name} photoUri={settings.photoUri} />
      <Button variant="outline" className="self-center" icon={<Camera size={18} color={colors.foreground} />} onPress={() => void choosePhoto()}>
        Add photo
      </Button>
      <Field
        label="Your name"
        placeholder="e.g. Alex"
        maxLength={24}
        value={settings.name}
        onChangeText={(text) => saveSettings({ name: text })}
      />
    </View>,

    <View key="currency" className="gap-4">
      <Heading title="Pick your currency" hint={`Amounts will show like ${symbol} 1,234`} />
      <CurrencyList selected={settings.currency} onSelect={(currency) => saveSettings({ currency })} />
    </View>,

    <View key="look" className="gap-4">
      <Heading title={`Make it yours${comma}`} hint="You can change these later in Profile." />
      <Txt weight="500">Appearance</Txt>
      <View className="flex-row gap-2">
        <Choice label="Light" selected={settings.theme === 'light'} onPress={() => saveSettings({ theme: 'light' })} />
        <Choice label="Dark" selected={settings.theme === 'dark'} onPress={() => saveSettings({ theme: 'dark' })} />
      </View>
      {Platform.OS !== 'web' && (
        <>
          <Card className="flex-row items-center justify-between">
            <View className="flex-1">
              <Txt weight="600">Daily reminder</Txt>
              <Txt className="text-sm text-muted-foreground">A nudge to log your spending</Txt>
            </View>
            <Switch accessibilityLabel="Daily reminder" value={settings.remind} onValueChange={(on) => void setReminder(on).then(setReminderProblem)} />
          </Card>
          <FormError message={reminderProblem} />
        </>
      )}
    </View>,

    <View key="income" className="gap-4">
      <Heading title="What comes in?" hint="This helps you see what is left to save." />
      <Txt weight="500">How often are you paid?</Txt>
      <View className="flex-row gap-2">
        {FREQUENCIES.map((option) => (
          <Choice key={option.value} label={option.label} selected={frequency === option.value} onPress={() => setFrequency(option.value)} />
        ))}
      </View>
      <Field label="Take-home pay each payday" suffix={symbol} keyboardType="decimal-pad" placeholder="0" value={pay} onChangeText={setPay} />
      <Field label="Monthly spending limit" suffix={symbol} keyboardType="decimal-pad" placeholder="0" value={limit} onChangeText={setLimit} />
      <Summary
        label="Left to save each month"
        value={money(leftToSave)}
        note={!income ? 'Enter your pay to see this.' : toCents(limit) > income ? `Your limit is ${money(toCents(limit) - income)} more than your income.` : `Out of ${money(income)} a month.`}
      />
    </View>,

    <View key="categories" className="gap-4">
      <Heading title="Pick your categories" hint="Tap the ones you use. You can add your own later." />
      <View className="flex-row flex-wrap">
        {CATEGORY_CHOICES.map((choice) => {
          const selected = categories.includes(choice.name);
          return (
            <Bubble
              key={choice.name}
              label={choice.name}
              icon={choice.icon}
              selected={selected}
              onPress={() => setCategories(selected ? categories.filter((c) => c !== choice.name) : [...categories, choice.name])}
            />
          );
        })}
      </View>
      <Txt className="text-center text-muted-foreground">{categories.length} selected</Txt>
    </View>,

    <View key="goal" className="gap-4">
      <Heading title="What are you saving for?" hint="Set a first goal and we will track it." />
      <View className="flex-row gap-2">
        {GOAL_IDEAS.map((idea) => (
          <Choice key={idea.name} label={idea.name} selected={goalName === idea.name} onPress={() => setGoalName(idea.name)} />
        ))}
      </View>
      <Field label="Goal name" placeholder="e.g. Japan trip" maxLength={24} value={goalName} onChangeText={setGoalName} />
      <Field label="Target amount" suffix={symbol} keyboardType="decimal-pad" placeholder="0" value={target} onChangeText={setTarget} />
      <Txt weight="500">Reach it in</Txt>
      <View className="flex-row gap-2">
        {TIMEFRAMES.map((option) => (
          <Choice key={option} label={`${option} mo`} selected={months === option} onPress={() => setMonths(option)} />
        ))}
      </View>
      <Summary
        label="Save each month"
        value={money(monthlyNeeded(targetCents, 0, months))}
        note={targetCents ? `Over ${months} months.` : 'Enter a target amount to see this.'}
      />
    </View>,

    <View key="done" className="flex-1 justify-center gap-5">
      <View className="h-[140px] w-[140px] items-center justify-center self-center rounded-full bg-primary">
        <Check size={64} color={colors.primaryForeground} />
      </View>
      <Heading centered title={`You’re all set${comma}!`} hint="Log your first transaction to start your streak." />
      <Card className="gap-2.5 p-3.5">
        {[
          ['To save monthly', income ? money(leftToSave) : 'Not set'],
          ['Categories', skippedCategories ? 'Default set' : `${categories.length} selected`],
          ['First goal', targetCents ? `${goalTitle}, ${money(targetCents)}` : 'Not set'],
        ].map(([label, value]) => (
          <View key={label} className="flex-row justify-between gap-3">
            <Txt className="text-sm text-muted-foreground">{label}</Txt>
            <Txt weight="600" className="flex-1 text-right text-sm">
              {value}
            </Txt>
          </View>
        ))}
      </Card>
    </View>,
  ];

  return (
    <Screen
      footer={
        <>
          {step > 0 && step < LAST_STEP && (
            <Button variant="outline" fill="muted" className="min-h-[52px] flex-1" onPress={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          <Button
            className="min-h-[52px] flex-[2]"
            iconAfter={step < LAST_STEP ? <ArrowRight size={18} color={colors.primaryForeground} /> : undefined}
            onPress={step === LAST_STEP ? finish : next}>
            {step === 0 ? 'Get started' : step === LAST_STEP ? 'Go to dashboard' : 'Continue'}
          </Button>
        </>
      }>
      <View className="flex-row gap-1.5" accessible accessibilityLabel={`Step ${step + 1} of ${steps.length}`}>
        {steps.map((_, index) => (
          <View key={index} className={`h-1.5 flex-1 rounded-full ${index <= step ? 'bg-primary' : 'bg-border'}`} />
        ))}
      </View>
      {steps[step]}
      {step === 0 && Platform.OS !== 'web' && (
        <>
          <FormError message={restoreProblem} />
          <Pressable accessibilityRole="button" className="min-h-11 items-center justify-center" onPress={() => void restore()}>
            <Txt className="text-sm text-muted-foreground underline">Restore my data</Txt>
          </Pressable>
        </>
      )}
      {SKIPPABLE_STEPS.includes(step) && (
        <Pressable accessibilityRole="button" className="mt-auto min-h-11 items-center justify-center" onPress={skip}>
          <Txt className="text-sm text-muted-foreground underline">Skip for now</Txt>
        </Pressable>
      )}
    </Screen>
  );
}
