// New budget, or editing the one for ?category=.
import { router, useLocalSearchParams } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FormButtons, FormError, useSave } from '@/components/form';
import { Bubble, Choice, Field, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { useThemeColors } from '@/components/ui/theme-provider';
import { currencySymbol, toCents } from '@/lib/finance';
import { deleteBudget, saveBudget, useSavedData } from '@/lib/store';
import { showToast } from '@/lib/toast';

const WARN_LEVELS = [75, 90, 100];
const STEP_CENTS = 5000;

export default function BudgetScreen() {
  const params = useLocalSearchParams<{ category?: string }>();
  const colors = useThemeColors();
  const { settings, categories, budgets } = useSavedData();
  const options = categories.filter((c) => c.kind === 'expense');
  // Kept from the first render, so the screen does not change under the user while it closes after a delete.
  const [editing] = useState(() => budgets.find((b) => b.categoryId === params.category));
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? options[0]?.id ?? '');
  const [limit, setLimit] = useState(editing ? String(editing.limitCents / 100) : '');
  const [warnPercent, setWarnPercent] = useState(editing ? editing.warnPercent : 90);
  const { error, save } = useSave();
  const name = options.find((c) => c.id === categoryId)?.name;

  const step = (cents: number) => setLimit(String(Math.max(toCents(limit) + cents, 0) / 100));

  function submit() {
    save(() => {
      saveBudget({ categoryId, limitCents: toCents(limit), warnPercent }, editing?.categoryId);
      showToast({ state: 'success', title: 'Budget saved', description: name });
    });
  }

  function remove() {
    save(() => {
      deleteBudget(editing!.categoryId);
      showToast({ state: 'success', title: 'Budget deleted', description: name });
    });
  }

  return (
    <Screen footer={<FormButtons saveLabel="Save budget" onSave={submit} deleteLabel="budget" onDelete={editing && remove} />}>
      <ScreenTitle title={editing ? 'Edit budget' : 'New budget'} />
      <Txt weight="500">Category</Txt>
      <View className="flex-row flex-wrap">
        {options.map((c) => (
          <Bubble key={c.id} label={c.name} icon={c.icon} selected={c.id === categoryId} onPress={() => setCategoryId(c.id)} />
        ))}
      </View>
      <Field label="Monthly limit" suffix={currencySymbol(settings.currency)} keyboardType="decimal-pad" placeholder="0" maxLength={12} value={limit} onChangeText={setLimit} />
      <View className="flex-row gap-2">
        <Button variant="outline" className="flex-1" accessibilityLabel="Lower by 50" icon={<Minus size={18} color={colors.foreground} />} onPress={() => step(-STEP_CENTS)} />
        <Button variant="outline" className="flex-1" accessibilityLabel="Raise by 50" icon={<Plus size={18} color={colors.foreground} />} onPress={() => step(STEP_CENTS)} />
      </View>
      <FormError message={error} />
      <Txt weight="500">Warn me when I have used</Txt>
      <View className="flex-row gap-2">
        {WARN_LEVELS.map((level) => (
          <Choice key={level} label={`${level}%`} selected={warnPercent === level} onPress={() => setWarnPercent(level)} />
        ))}
      </View>
      <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push('/categories')}>
        <Txt weight="600" className="text-sm">
          Edit categories
        </Txt>
      </Pressable>
    </Screen>
  );
}
