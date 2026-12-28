// New budget, or editing the one for ?category=.
import { router, useLocalSearchParams } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { FormButtons, FormError, useSave } from '@/components/form';
import { Card, Choice, Label, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Icon } from '@/components/icons';
import { useThemeColors } from '@/components/ui/theme-provider';
import { TourTarget } from '@/components/tour';
import { currencySymbol, toCents } from '@/lib/finance';
import { deleteBudget, saveBudget, useSavedData, type Category } from '@/lib/store';
import { showToast } from '@/lib/toast';
import { cn } from '@/lib/utils';

const WARN_LEVELS = [75, 90, 100];
const STEP_CENTS = 5000;

function CategoryTile({ category, selected, onPress }: { category: Category; selected: boolean; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <View className="w-1/4 p-1">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={category.name}
        accessibilityState={{ selected }}
        onPress={onPress}
        className={cn('h-[72px] items-center justify-center gap-1.5 rounded-xl border px-1', selected ? 'border-primary bg-primary' : 'border-border bg-muted')}>
        <Icon name={category.icon} color={selected ? colors.primaryForeground : colors.foreground} />
        <Txt weight="600" numberOfLines={1} className={cn('text-[13px]', selected && 'text-primary-foreground')}>
          {category.name}
        </Txt>
      </Pressable>
    </View>
  );
}

function StepButton({ label, icon, onPress }: { label: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-[52px] w-[52px] items-center justify-center rounded-full border border-border bg-muted active:opacity-80">
      {icon}
    </Pressable>
  );
}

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
      <ScreenTitle plain title={editing ? 'Edit budget' : 'New budget'} />
      <Label>Category</Label>
      <View className="-m-1 flex-row flex-wrap">
        {options.map((c) => (
          <CategoryTile key={c.id} category={c} selected={c.id === categoryId} onPress={() => setCategoryId(c.id)} />
        ))}
      </View>
      <TourTarget id="budget.limit">
        <Card className="items-center gap-2.5">
          <Label>{`Monthly limit (${currencySymbol(settings.currency)})`}</Label>
          <View className="w-full flex-row items-center gap-3">
            <StepButton label="Lower by 50" icon={<Minus size={22} color={colors.foreground} />} onPress={() => step(-STEP_CENTS)} />
            <TextInput
              accessibilityLabel="Monthly limit"
              className="min-w-0 flex-1 p-0 text-center text-4xl text-foreground"
              style={{ fontFamily: 'Geist_700Bold' }}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.mutedForeground}
              cursorColor={colors.foreground}
              maxLength={12}
              value={limit}
              onChangeText={setLimit}
            />
            <StepButton label="Raise by 50" icon={<Plus size={22} color={colors.foreground} />} onPress={() => step(STEP_CENTS)} />
          </View>
        </Card>
      </TourTarget>
      <FormError message={error} />
      <Label>Warn me when I have used</Label>
      <View className="flex-row gap-2">
        {WARN_LEVELS.map((level) => (
          <Choice key={level} label={`${level}%`} selected={warnPercent === level} onPress={() => setWarnPercent(level)} />
        ))}
      </View>
      <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push('/categories')}>
        <Txt className="text-[13px] underline">
          Edit categories
        </Txt>
      </Pressable>
    </Screen>
  );
}
