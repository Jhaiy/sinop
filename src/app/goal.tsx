import { useState } from 'react';
import { View } from 'react-native';

import { FormButtons, FormError, useSave } from '@/components/form';
import { Bubble, Card, Choice, Field, Screen, ScreenTitle, Txt } from '@/components/parts';
import { currencySymbol, formatMoney, monthlyNeeded, toCents } from '@/lib/finance';
import { addGoal, useSavedData } from '@/lib/store';
import { showToast } from '@/lib/toast';

const GOAL_ICONS = [
  { label: 'Savings', icon: 'piggy-bank' },
  { label: 'Travel', icon: 'plane' },
  { label: 'Home', icon: 'house' },
  { label: 'Car', icon: 'car' },
  { label: 'Study', icon: 'graduation-cap' },
  { label: 'Gift', icon: 'gift' },
];
const TIMEFRAMES = [3, 6, 12, 24];

export default function GoalScreen() {
  const { settings } = useSavedData();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [alreadySaved, setAlreadySaved] = useState('');
  const [icon, setIcon] = useState(GOAL_ICONS[0].icon);
  const [months, setMonths] = useState(6);
  const { error, save } = useSave();

  const money = (cents: number) => formatMoney(cents, settings.currency);
  const symbol = currencySymbol(settings.currency);
  const targetCents = toCents(target);
  const startingCents = toCents(alreadySaved);
  const left = Math.max(targetCents - startingCents, 0);

  let note = 'Enter a target amount to see this.';
  if (targetCents) note = left ? `${money(left)} to go over ${months} months.` : 'You have already reached this goal.';

  function submit() {
    save(() => {
      const added = addGoal({ name, icon, targetCents, startingCents, months });
      showToast({ state: 'success', title: 'Goal created', description: added.name });
    });
  }

  return (
    <Screen
      footer={
        <FormButtons saveLabel="Save goal" onSave={submit} />
      }>
      <ScreenTitle title="New goal" />
      <Field label="Goal name" placeholder="e.g. Japan trip" maxLength={24} value={name} onChangeText={setName} />
      <Field label="Target amount" suffix={symbol} keyboardType="decimal-pad" placeholder="0" maxLength={12} value={target} onChangeText={setTarget} />
      <Field label="Saved so far" suffix={symbol} keyboardType="decimal-pad" placeholder="0" maxLength={12} value={alreadySaved} onChangeText={setAlreadySaved} />
      <FormError message={error} />
      <Txt weight="500">Icon</Txt>
      <View className="flex-row flex-wrap">
        {GOAL_ICONS.map((choice) => (
          <Bubble key={choice.label} label={choice.label} icon={choice.icon} hideLabel selected={icon === choice.icon} onPress={() => setIcon(choice.icon)} />
        ))}
      </View>
      <Txt weight="500">Reach it in</Txt>
      <View className="flex-row gap-2">
        {TIMEFRAMES.map((option) => (
          <Choice key={option} label={`${option} months`} selected={months === option} onPress={() => setMonths(option)} />
        ))}
      </View>
      <Card>
        <Txt className="text-sm text-muted-foreground">Save each month</Txt>
        <Txt weight="700" className="text-2xl">
          {money(monthlyNeeded(targetCents, startingCents, months))}
        </Txt>
        <Txt className="text-sm text-muted-foreground">{note}</Txt>
      </Card>
    </Screen>
  );
}
