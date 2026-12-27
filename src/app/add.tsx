import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FormButtons, FormError, useSave } from '@/components/form';
import { Bubble, Card, Choice, Field, ProgressBar, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { currencySymbol, formatMoney, goalProgress, toCents, toDateKey } from '@/lib/finance';
import { addGoalEntry, addTransaction, useSavedData, type Kind } from '@/lib/store';
import { showToast } from '@/lib/toast';

type Type = Kind | 'goal';
const TYPES: { value: Type; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'goal', label: 'Goal' },
];
const QUICK_AMOUNTS = [10, 50, 100];

export default function AddScreen() {
  const params = useLocalSearchParams<{ type?: Type }>();
  const { settings, categories, goals, goalEntries } = useSavedData();
  const [type, setType] = useState<Type>(params.type ?? 'expense');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => new Date());
  const [categoryId, setCategoryId] = useState('');
  const [goalId, setGoalId] = useState('');
  const { error, save } = useSave();

  const isGoal = type === 'goal';
  const money = (cents: number) => formatMoney(cents, settings.currency);
  const symbol = currencySymbol(settings.currency);
  const cents = toCents(amount);
  const options = categories.filter((c) => c.kind === type);
  // Falls back to the first option until the user picks one.
  const category = options.find((c) => c.id === categoryId) ?? options[0];
  const goal = goals.find((g) => g.id === goalId) ?? goals[0];
  const progress = goal && goalProgress(goal, goalEntries);
  const history = goalEntries.filter((e) => e.goalId === goal?.id).slice(-3).reverse();

  const goalLabel = cents ? `Add ${money(cents)}` : 'Add money';
  const saveLabel = isGoal ? goalLabel : `Save ${category?.name.toLowerCase()} ${type}`;

  function submit() {
    save(() => {
      const day = toDateKey(date);
      if (isGoal) addGoalEntry({ goalId: goal?.id ?? '', amountCents: cents, date: day });
      else addTransaction({ kind: type, amountCents: cents, categoryId: category.id, date: day, note: note.trim() });

      // Reached only when the save above did not throw.
      const title = isGoal ? 'Money added' : `${type === 'income' ? 'Income' : 'Expense'} added`;
      showToast({ state: 'success', title, description: `${money(cents)} · ${isGoal ? goal?.name : category.name}` });
    });
  }

  return (
    <Screen footer={<FormButtons saveLabel={saveLabel} onSave={submit} />}>
      <ScreenTitle title="Add transaction" />
      <SegmentedControl<Type> options={TYPES} value={type} onValueChange={setType} />

      <Field label="Amount" suffix={symbol} size="lg" keyboardType="decimal-pad" placeholder="0.00" maxLength={12} value={amount} onChangeText={setAmount} />
      <FormError message={error} />

      {isGoal ? (
        <>
          <View className="flex-row gap-2">
            {QUICK_AMOUNTS.map((value) => (
              <Choice key={value} label={`+ ${symbol} ${value}`} selected={false} onPress={() => setAmount(String((cents + value * 100) / 100))} />
            ))}
          </View>
          <Txt weight="500">Add money to</Txt>
          {!goal && (
            <Button variant="secondary" onPress={() => router.push('/goal')}>
              Create your first goal
            </Button>
          )}
          <View className="flex-row flex-wrap">
            {goals.map((g) => (
              <Bubble key={g.id} label={g.name} icon={g.icon} selected={g.id === goal?.id} onPress={() => setGoalId(g.id)} />
            ))}
          </View>
          {goal && progress && (
            <Card>
              <View className="flex-row justify-between gap-3">
                <Txt weight="600">{`${money(progress.savedCents)} of ${money(goal.targetCents)}`}</Txt>
                <Txt weight="600">{`${progress.percent}%`}</Txt>
              </View>
              <ProgressBar percent={progress.percent} />
            </Card>
          )}
        </>
      ) : (
        <>
          <View className="flex-row items-center justify-between">
            <Txt weight="500">Category</Txt>
            <View className="flex-row gap-4">
              <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push(`/categories?type=${type}`)}>
                <Txt weight="600" className="text-sm">
                  Edit
                </Txt>
              </Pressable>
              <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push(`/category?type=${type}`)}>
                <Txt weight="600" className="text-sm">
                  + New category
                </Txt>
              </Pressable>
            </View>
          </View>
          <View className="flex-row flex-wrap">
            {options.map((c) => (
              <Bubble key={c.id} label={c.name} icon={c.icon} selected={c.id === category?.id} onPress={() => setCategoryId(c.id)} />
            ))}
          </View>
        </>
      )}

      <Txt weight="500">Date</Txt>
      <DatePicker value={date} onChange={setDate} max={new Date()} />

      {!isGoal && <Field label="Note" placeholder="Optional" maxLength={40} value={note} onChangeText={setNote} />}

      {isGoal && history.length > 0 && (
        <View className="gap-2">
          <Txt weight="500">Money added</Txt>
          {history.map((entry) => (
            <View key={entry.id} className="flex-row justify-between">
              <Txt className="text-muted-foreground">{entry.date}</Txt>
              <Txt weight="600">{`+ ${money(entry.amountCents)}`}</Txt>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
