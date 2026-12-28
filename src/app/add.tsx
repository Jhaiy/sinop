import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AccountPicker, pickedAccount } from '@/components/bank-card';
import { FormButtons, FormError, useSave } from '@/components/form';
import { Bubble, Card, Choice, Field, Label, ProgressBar, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useThemeColors } from '@/components/ui/theme-provider';
import { TourTarget } from '@/components/tour';
import { currencySymbol, formatMoney, goalProgress, toCents, toDateKey } from '@/lib/finance';
import { addGoalEntry, addTransaction, confirmAutomation, useSavedData, type Kind } from '@/lib/store';
import { showToast } from '@/lib/toast';

type Type = Kind | 'goal';
const TYPES: { value: Type; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'goal', label: 'Goal' },
];
const ACCOUNT_LABELS: Record<Type, string> = { expense: 'Paid with', income: 'Received in', goal: 'Taken from' };
const QUICK_AMOUNTS = [10, 50, 100];

export default function AddScreen() {
  const params = useLocalSearchParams<{ type?: Type; automation?: string; date?: string; goal?: string }>();
  const { settings, categories, goals, goalEntries, automations, accounts } = useSavedData();
  // Set when Home asked about a payment that is due: the form starts filled in with it.
  const [due] = useState(() => {
    const automation = automations.find((a) => a.id === params.automation);
    return automation && params.date ? { ...automation, date: params.date } : undefined;
  });
  const [type, setType] = useState<Type>(params.type ?? 'expense');
  const [amount, setAmount] = useState(due ? String(due.amountCents / 100) : '');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => {
    if (!due) return new Date();
    const [year, month, day] = due.date.split('-').map(Number);
    return new Date(year, month - 1, day);
  });
  const [categoryId, setCategoryId] = useState(due?.categoryId ?? '');
  const [goalId, setGoalId] = useState(params.goal ?? '');
  const [accountId, setAccountId] = useState(due?.accountId);
  const { error, save } = useSave();
  const colors = useThemeColors();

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
      const account = pickedAccount(accounts, accountId)?.id;
      if (isGoal) addGoalEntry({ goalId: goal?.id ?? '', amountCents: cents, date: day, accountId: account });
      else {
        const transaction = { kind: type, amountCents: cents, categoryId: category.id, date: day, note: note.trim(), accountId: account };
        if (due && type === 'income') confirmAutomation(due.id, due.date, transaction);
        else addTransaction(transaction);
      }

      // Reached only when the save above did not throw.
      const title = isGoal ? 'Money added' : `${type === 'income' ? 'Income' : 'Expense'} added`;
      showToast({ state: 'success', title, description: `${money(cents)} · ${isGoal ? goal?.name : category.name}` });
    });
  }

  return (
    <Screen footer={<FormButtons soft saveLabel={saveLabel} onSave={submit} />}>
      <ScreenTitle title="Add transaction" />
      <AccountPicker label={ACCOUNT_LABELS[type]} selected={accountId} onSelect={setAccountId} />
      <TourTarget id="add.type">
        <SegmentedControl<Type> options={TYPES} value={type} onValueChange={setType} />
      </TourTarget>

      <TourTarget id="add.amount">
        <View className="flex-row items-center justify-center gap-2 border-b border-border py-4">
          <Txt weight="700" className="text-[40px]">
            {symbol}
          </Txt>
          <TextInput
            accessibilityLabel="Amount"
            className="min-w-24 p-0 text-[40px] text-foreground"
            style={{ fontFamily: 'Geist_700Bold' }}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.mutedForeground}
            cursorColor={colors.foreground}
            maxLength={12}
            value={amount}
            onChangeText={setAmount}
          />
        </View>
      </TourTarget>
      <FormError message={error} />

      {isGoal ? (
        <>
          <View className="flex-row gap-2">
            {QUICK_AMOUNTS.map((value) => (
              <Choice key={value} label={`+ ${symbol} ${value}`} selected={false} onPress={() => setAmount(String((cents + value * 100) / 100))} />
            ))}
          </View>
          <Label>Add money to</Label>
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
            <Label>Category</Label>
            <View className="flex-row gap-4">
              <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push(`/categories?type=${type}`)}>
                <Txt weight="500" className="text-[13px] underline">
                  Edit
                </Txt>
              </Pressable>
              <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push(`/category?type=${type}`)}>
                <Txt weight="500" className="text-[13px] underline">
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
          {type === 'income' && !due && (
            <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push(`/automation?category=${category.id}`)}>
              <Txt weight="600" className="text-sm underline">
                Get this regularly? Automate it
              </Txt>
            </Pressable>
          )}
        </>
      )}

      <View className="gap-1.5">
        <Label>Date</Label>
        <DatePicker value={date} onChange={setDate} max={new Date()} formatDate={(d) => (toDateKey(d) === toDateKey(new Date()) ? 'Today' : d.toLocaleDateString())} />
      </View>

      {!isGoal && <Field label="Note" placeholder="Optional" maxLength={40} value={note} onChangeText={setNote} />}

      {isGoal && history.length > 0 && (
        <View className="gap-2">
          <Label>Money added</Label>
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
