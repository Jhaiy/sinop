import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FormButtons, FormError, useSave } from '@/components/form';
import { Card, Choice, Field, Label, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Icon } from '@/components/icons';
import { useThemeColors } from '@/components/ui/theme-provider';
import { TourTarget } from '@/components/tour';
import { currencySymbol, formatMoney, goalProgress, monthlyNeeded, toCents } from '@/lib/finance';
import { addGoal, deleteGoal, updateGoal, useSavedData } from '@/lib/store';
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
  const params = useLocalSearchParams<{ id?: string }>();
  const { settings, goals, goalEntries } = useSavedData();
  // Kept from the first render, so the screen does not change under the user while it closes after a delete.
  const [editing] = useState(() => goals.find((g) => g.id === params.id));
  const [startSaved] = useState(() => (editing ? String(goalProgress(editing, goalEntries).savedCents / 100) : ''));
  const [name, setName] = useState(editing?.name ?? '');
  const [target, setTarget] = useState(editing ? String(editing.targetCents / 100) : '');
  const [alreadySaved, setAlreadySaved] = useState(startSaved);
  const [icon, setIcon] = useState(editing?.icon ?? GOAL_ICONS[0].icon);
  const [months, setMonths] = useState(editing?.months ?? 6);
  const { error, save } = useSave();
  const colors = useThemeColors();

  const money = (cents: number) => formatMoney(cents, settings.currency);
  const symbol = currencySymbol(settings.currency);
  const targetCents = toCents(target);
  const startingCents = toCents(alreadySaved);
  const left = Math.max(targetCents - startingCents, 0);

  let note = 'Enter a target amount to see this.';
  if (targetCents) note = left ? `${money(left)} to go over ${months} months.` : 'You have already reached this goal.';

  /** What to set the saved amount to; nothing when the field was not touched. */
  function changedSaved(): number | undefined {
    if (alreadySaved === startSaved) return undefined;
    // toCents also returns 0 for text it cannot read.
    if (!startingCents && !/^(0+(\.0{0,2})?)?$/.test(alreadySaved.trim())) throw new Error('Enter the saved amount as a number');
    return startingCents;
  }

  function submit() {
    save(() => {
      const details = { name, icon, targetCents, months };
      const saved = editing ? updateGoal(editing.id, details, changedSaved()) : addGoal({ ...details, startingCents });
      showToast({ state: 'success', title: editing ? 'Goal saved' : 'Goal created', description: saved.name });
    });
  }

  function remove() {
    save(() => {
      deleteGoal(editing!.id);
      showToast({ state: 'success', title: 'Goal deleted', description: editing!.name });
    });
  }

  return (
    <Screen
      footer={<FormButtons soft saveLabel={editing ? 'Save changes' : 'Save goal'} onSave={submit} deleteLabel="goal" onDelete={editing && remove} />}>
      <ScreenTitle title={editing ? 'Edit goal' : 'New goal'} />
      <Field label="Goal name" placeholder="e.g. Japan trip" maxLength={24} value={name} onChangeText={setName} />
      <TourTarget id="goal.target">
        <Field label="Target amount" suffix={symbol} size="lg" className="min-h-16" style={{ fontSize: 28, fontFamily: 'Geist_700Bold' }} keyboardType="decimal-pad" placeholder="0" maxLength={12} value={target} onChangeText={setTarget} />
      </TourTarget>
      <Field label="Saved so far" suffix={symbol} keyboardType="decimal-pad" placeholder="0" maxLength={12} value={alreadySaved} onChangeText={setAlreadySaved} />
      <FormError message={error} />
      <Label>Icon</Label>
      <View className="flex-row justify-between">
        {GOAL_ICONS.map((choice) => (
          <Pressable
            key={choice.label}
            accessibilityRole="button"
            accessibilityLabel={choice.label}
            accessibilityState={{ selected: icon === choice.icon }}
            onPress={() => setIcon(choice.icon)}
            className={`h-[52px] w-[52px] items-center justify-center rounded-full border ${icon === choice.icon ? 'border-primary bg-primary' : 'border-border bg-muted'}`}>
            <Icon name={choice.icon} color={icon === choice.icon ? colors.primaryForeground : colors.foreground} />
          </Pressable>
        ))}
      </View>
      <Label>Reach it in</Label>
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
