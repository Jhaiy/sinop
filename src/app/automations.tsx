import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { leaveForm } from '@/components/form';
import { TourTarget } from '@/components/tour';
import { Icon } from '@/components/icons';
import { Card, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useThemeColors } from '@/components/ui/theme-provider';
import { addDuePayments } from '@/lib/automations';
import { allowPaydayNotifications } from '@/lib/paydays';
import { accountLabel, addDays, nextDate, scheduleText, shortDay, toDateKey } from '@/lib/finance';
import { usePrivateMoney } from '@/lib/privacy';
import { setAutomationOn, useSavedData, type Automation } from '@/lib/store';

function AutomationCard({ automation }: { automation: Automation }) {
  const colors = useThemeColors();
  const { settings, categories, accounts } = useSavedData();
  const money = usePrivateMoney(settings.currency);
  const account = accounts.find((a) => a.id === automation.accountId);
  const category = categories.find((c) => c.id === automation.categoryId);
  const name = category?.name ?? 'Income';
  const today = toDateKey(new Date());
  const tomorrowOfDone = addDays(automation.doneThrough, 1);
  const next = nextDate(automation, tomorrowOfDone > today ? tomorrowOfDone : today);

  function toggle(on: boolean) {
    setAutomationOn(automation.id, on, today);
    if (!on) return;
    addDuePayments();
    void allowPaydayNotifications();
  }

  return (
    <Card className="flex-row items-center gap-3 p-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${name} automation`}
        className="flex-1 flex-row items-center gap-3 active:opacity-80"
        onPress={() => router.push(`/automation?id=${automation.id}`)}>
        <View className="h-11 w-11 items-center justify-center rounded-full border border-border bg-background">
          <Icon name={category?.icon ?? 'ellipsis'} color={colors.foreground} size={20} />
        </View>
        <View className="flex-1">
          <Txt weight="600">{`${name} · ${money(automation.amountCents)}`}</Txt>
          <Txt className="text-xs text-muted-foreground">{scheduleText(automation)}</Txt>
          <Txt className="text-xs text-muted-foreground">{[automation.on ? `Next on ${shortDay(next)}` : 'Paused', account && `into ${accountLabel(account)}`].filter(Boolean).join(' · ')}</Txt>
        </View>
      </Pressable>
      <Switch accessibilityLabel={`${name} automation`} value={automation.on} onValueChange={toggle} />
    </Card>
  );
}

export default function AutomationsScreen() {
  const { automations } = useSavedData();
  return (
    <Screen
      footer={
        <>
          <Button variant="outline" className="min-h-[52px] w-28" onPress={leaveForm}>
            Done
          </Button>
          <TourTarget id="automations.new" style={{ flex: 1 }}>
            <Button className="min-h-[52px] flex-1" onPress={() => router.push('/automation')}>
              + New automation
            </Button>
          </TourTarget>
        </>
      }>
      <ScreenTitle plain title="Automations" />
      <TourTarget id="automations.intro">
        <Txt className="text-sm text-muted-foreground">Money you receive regularly gets added for you on the day.</Txt>
      </TourTarget>
      {automations.map((automation) => (
        <AutomationCard key={automation.id} automation={automation} />
      ))}
      {!automations.length && <Txt className="text-muted-foreground">No automations yet.</Txt>}
    </Screen>
  );
}
