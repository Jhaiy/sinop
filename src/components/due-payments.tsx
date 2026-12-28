// Payments from "Ask me before adding" automations that have come due.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, Txt } from './parts';
import { Button } from './ui/button';
import { dueDates, shortDay, toDateKey } from '@/lib/finance';
import { usePrivateMoney } from '@/lib/privacy';
import { skipAutomation, useSavedData } from '@/lib/store';

/** One card per automation, for its oldest unanswered payday. */
export function DuePayments() {
  const { settings, categories, automations } = useSavedData();
  const today = toDateKey(new Date());
  const money = usePrivateMoney(settings.currency);
  return automations
    .filter((a) => a.on && a.askFirst)
    .map((a) => {
      const [date] = dueDates(a, a.doneThrough, today);
      if (!date) return null;
      const name = categories.find((c) => c.id === a.categoryId)?.name ?? 'Income';
      return (
        <Card key={a.id}>
          <Txt weight="600">{`${name} · ${money(a.amountCents)}`}</Txt>
          <Txt className="text-sm text-muted-foreground">{`Due ${shortDay(date)}. Add it once it has arrived.`}</Txt>
          <View className="flex-row gap-2">
            <Button variant="outline" className="flex-1" accessibilityLabel={`Skip ${name} payment`} onPress={() => skipAutomation(a.id, date)}>
              Skip
            </Button>
            <Button className="flex-[2]" accessibilityLabel={`Add ${name} payment`} onPress={() => router.push(`/add?type=income&automation=${a.id}&date=${date}`)}>
              Add
            </Button>
          </View>
        </Card>
      );
    });
}
