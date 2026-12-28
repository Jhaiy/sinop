import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { leaveForm } from '@/components/form';
import { Icon } from '@/components/icons';
import { PressableCard, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useThemeColors } from '@/components/ui/theme-provider';
import { TourTarget } from '@/components/tour';
import { useSavedData, type Kind } from '@/lib/store';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];

export default function CategoriesScreen() {
  const params = useLocalSearchParams<{ type?: Kind }>();
  const colors = useThemeColors();
  const { categories } = useSavedData();
  const [kind, setKind] = useState<Kind>(params.type === 'income' ? 'income' : 'expense');

  return (
    <Screen
      footer={
        <>
          <Button variant="outline" className="min-h-[52px] flex-1" onPress={leaveForm}>
            Done
          </Button>
          <TourTarget id="categories.new" style={{ flex: 2 }}>
            <Button className="min-h-[52px] flex-[2]" onPress={() => router.push(`/category?type=${kind}`)}>
              + New category
            </Button>
          </TourTarget>
        </>
      }>
      <ScreenTitle plain title="Categories" />
      <TourTarget id="categories.kind">
        <SegmentedControl<Kind> options={KINDS} value={kind} onValueChange={setKind} />
      </TourTarget>
      {categories
        .filter((c) => c.kind === kind)
        .map((c) => (
          <PressableCard
            key={c.id}
            accessibilityLabel={`Edit ${c.name}`}
            className="min-h-14 flex-row items-center gap-3 bg-muted bg-none px-3 py-2"
            onPress={() => router.push(`/category?id=${c.id}`)}>
            <View className="h-9 w-9 items-center justify-center rounded-full border border-border bg-background">
              <Icon name={c.icon} color={colors.foreground} size={18} />
            </View>
            <Txt weight="500" className="flex-1">
              {c.name}
            </Txt>
            <ChevronRight size={18} color={colors.mutedForeground} />
          </PressableCard>
        ))}
    </Screen>
  );
}
