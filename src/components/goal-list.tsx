// The Goals half of the Plans tab.
import { router } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { formatMoney, goalProgress } from '@/lib/finance';
import { useSavedData } from '@/lib/store';
import { Icon } from './icons';
import { Card, ProgressBar, Txt } from './parts';
import { TourTarget } from './tour';
import { Button } from './ui/button';
import { useThemeColors } from './ui/theme-provider';

/** Every goal, with what each has saved. */
export function GoalList() {
  const { settings, goals, goalEntries } = useSavedData();
  const colors = useThemeColors();
  const money = (cents: number) => formatMoney(cents, settings.currency);
  const rows = goals.map((goal) => ({ goal, ...goalProgress(goal, goalEntries) }));
  const savedTotal = rows.reduce((total, row) => total + row.savedCents, 0);
  const targetTotal = goals.reduce((total, goal) => total + goal.targetCents, 0);

  return (
    <>
      <TourTarget id="goals.total">
        <View>
          <Txt className="text-[13px] text-muted-foreground">Total saved</Txt>
          <Txt weight="700" className="text-3xl" testID="goals-total">
            {money(savedTotal)}
          </Txt>
          <Txt className="text-xs text-muted-foreground">{`of ${money(targetTotal)} across ${goals.length} ${goals.length === 1 ? 'goal' : 'goals'}`}</Txt>
        </View>
      </TourTarget>

      {!goals.length && <Txt className="text-muted-foreground">No goals yet.</Txt>}
      {rows.map(({ goal, savedCents, percent }) => (
        <Card key={goal.id} chart className="gap-2.5 p-3.5">
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${goal.name} goal`} className="flex-row items-center gap-3 active:opacity-80" onPress={() => router.push(`/goal?id=${goal.id}`)}>
            <View className="h-11 w-11 items-center justify-center rounded-full border border-border bg-muted">
              <Icon name={goal.icon} color={colors.foreground} size={20} />
            </View>
            <View className="flex-1 gap-0.5">
              <Txt weight="600" className="text-[15px]">
                {goal.name}
              </Txt>
              <Txt className="text-xs text-muted-foreground">{`${money(savedCents)} of ${money(goal.targetCents)}`}</Txt>
            </View>
            <Pencil size={18} color={colors.foreground} />
          </Pressable>
          <ProgressBar percent={percent} />
          <View className="flex-row items-center justify-between gap-2">
            <Txt className="flex-1 text-xs text-muted-foreground">{`${percent}% saved · ${money(Math.max(goal.targetCents - savedCents, 0))} to go`}</Txt>
            <Pressable accessibilityRole="link" accessibilityLabel={`Add money to ${goal.name}`} hitSlop={14} onPress={() => router.push(`/add?type=goal&goal=${goal.id}`)}>
              <Txt weight="600" className="text-xs underline">
                Add money
              </Txt>
            </Pressable>
          </View>
        </Card>
      ))}

      <TourTarget id="goals.new">
        <Button variant="outline" fill="muted" dashed onPress={() => router.push('/goal')}>
          + New goal
        </Button>
      </TourTarget>
    </>
  );
}
