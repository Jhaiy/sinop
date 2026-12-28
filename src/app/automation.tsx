// New automation, or editing the one for ?id=.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AccountPicker, pickedAccount } from '@/components/bank-card';
import { FormButtons, FormError, useSave } from '@/components/form';
import { Card, Choice, Field, Label, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Icon } from '@/components/icons';
import { DatePicker } from '@/components/ui/date-picker';
import { Switch } from '@/components/ui/switch';
import { useThemeColors } from '@/components/ui/theme-provider';
import { TourTarget } from '@/components/tour';
import { addDuePayments } from '@/lib/automations';
import { allowPaydayNotifications } from '@/lib/paydays';
import { addDays, currencySymbol, nextDate, paydayText, scheduleText, shortDay, toCents, toDateKey } from '@/lib/finance';
import { deleteAutomation, saveAutomation, useSavedData, type PayFrequency } from '@/lib/store';
import { showToast } from '@/lib/toast';

const FREQUENCIES: { value: PayFrequency; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'twiceMonthly', label: 'Twice a month' },
  { value: 'monthly', label: 'Monthly' },
];

function toDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

export default function AutomationScreen() {
  const params = useLocalSearchParams<{ id?: string; category?: string }>();
  const { settings, categories, automations, accounts } = useSavedData();
  const options = categories.filter((c) => c.kind === 'income');
  const today = toDateKey(new Date());
  // Kept from the first render, so the screen does not change under the user while it closes after a delete.
  const [editing] = useState(() => automations.find((a) => a.id === params.id));
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? params.category ?? options[0]?.id ?? '');
  const [amount, setAmount] = useState(editing ? String(editing.amountCents / 100) : '');
  const [frequency, setFrequency] = useState<PayFrequency>(editing?.frequency ?? 'monthly');
  // Starts tomorrow, so a new automation does not add money the moment it is saved.
  const [dates, setDates] = useState(() => {
    const first = editing?.dates[0] ?? addDays(today, 1);
    return [first, editing?.dates[1] ?? addDays(first, 15)];
  });
  const [askFirst, setAskFirst] = useState(editing?.askFirst ?? false);
  const [accountId, setAccountId] = useState(editing?.accountId);
  const { error, save } = useSave();
  const colors = useThemeColors();

  const twice = frequency === 'twiceMonthly';
  const schedule = { frequency, dates };
  const next = nextDate(schedule, today);
  const shorterMonths = frequency !== 'weekly' && dates.slice(0, twice ? 2 : 1).some((day) => Number(day.slice(8)) > 28);
  const name = options.find((c) => c.id === categoryId)?.name;

  function submit() {
    save(() => {
      saveAutomation({ categoryId, amountCents: toCents(amount), frequency, dates, askFirst, accountId: pickedAccount(accounts, accountId)?.id }, today, editing?.id);
      showToast({ state: 'success', title: 'Automation saved', description: name });
      addDuePayments();
      void allowPaydayNotifications();
    });
  }

  function remove() {
    save(() => {
      deleteAutomation(editing!.id);
      showToast({ state: 'success', title: 'Automation deleted', description: name });
    });
  }

  const dateField = (index: number, label: string) => (
    <View className="flex-1 gap-1.5">
      <Label>{label}</Label>
      <DatePicker
        value={toDate(dates[index])}
        onChange={(date) => setDates(dates.map((day, i) => (i === index ? toDateKey(date) : day)))}
        repeats={frequency === 'weekly' ? 'weekly' : 'monthly'}
        formatDate={(date) => paydayText(frequency, toDateKey(date))}
      />
    </View>
  );

  return (
    <Screen
      footer={<FormButtons saveLabel={editing ? 'Save changes' : 'Turn on'} onSave={submit} deleteLabel="automation" onDelete={editing && remove} />}>
      <ScreenTitle plain title={editing ? 'Edit automation' : 'New automation'} />
      <AccountPicker label="Received in" selected={accountId} onSelect={setAccountId} />
      <Label>Income type</Label>
      <View className="-m-1 flex-row flex-wrap">
        {options.map((c) => {
          const selected = c.id === categoryId;
          return (
            <View key={c.id} className="w-1/3 p-1">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setCategoryId(c.id)}
                className={`min-h-11 flex-row items-center justify-center gap-1.5 rounded-xl border px-1 ${selected ? 'border-primary bg-primary' : 'border-border bg-muted'}`}>
                <Icon name={c.icon} color={selected ? colors.primaryForeground : colors.foreground} size={16} />
                <Txt weight="600" numberOfLines={1} className={`text-[13px] ${selected ? 'text-primary-foreground' : ''}`}>
                  {c.name}
                </Txt>
              </Pressable>
            </View>
          );
        })}
        <View className="w-1/3 p-1">
          <Pressable accessibilityRole="link" onPress={() => router.push('/category?type=income')} className="min-h-11 items-center justify-center rounded-xl border border-dashed border-border">
            <Txt weight="600" className="text-[13px]">
              + New
            </Txt>
          </Pressable>
        </View>
      </View>
      <TourTarget id="automation.amount">
        <Field label="Amount" suffix={currencySymbol(settings.currency)} size="lg" keyboardType="decimal-pad" placeholder="0" maxLength={12} value={amount} onChangeText={setAmount} />
      </TourTarget>
      <FormError message={error} />
      <Label>Repeats</Label>
      <View className="flex-row gap-2">
        {FREQUENCIES.map((option) => (
          <Choice key={option.value} label={option.label} selected={frequency === option.value} onPress={() => setFrequency(option.value)} />
        ))}
      </View>
      <View className="flex-row gap-2">
        {dateField(0, twice ? 'First payday' : 'Next payday')}
        {twice && dateField(1, 'Second payday')}
      </View>
      <Card className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <Txt weight="600">Ask me before adding</Txt>
          <Txt className="text-xs text-muted-foreground">For pay that changes each time</Txt>
        </View>
        <Switch accessibilityLabel="Ask me before adding" value={askFirst} onValueChange={setAskFirst} />
      </Card>
      <Txt className="text-sm text-muted-foreground" accessibilityLiveRegion="polite">
        {`${scheduleText(schedule)}. Next on ${shortDay(next)} ${next.slice(0, 4)}.${shorterMonths ? ' Shorter months use their last day.' : ''}`}
      </Txt>
    </Screen>
  );
}
