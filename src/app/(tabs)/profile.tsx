import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FormError } from '@/components/form';
import { Card, ProfilePicture, Screen, ScreenTitle, ThemeToggle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useThemeColors } from '@/components/ui/theme-provider';
import { choosePhoto, exportData, setReminder } from '@/lib/device';
import { currencySymbol } from '@/lib/finance';
import { useSavedData } from '@/lib/store';

function Row({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="min-h-14 flex-row items-center gap-2 rounded-2xl border border-border bg-card px-4">
      <Txt weight="600" className="flex-1">
        {label}
      </Txt>
      {value && <Txt className="text-muted-foreground">{value}</Txt>}
      <ChevronRight size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { settings } = useSavedData();
  const name = settings.name.trim();
  const [problem, setProblem] = useState('');

  return (
    <Screen>
      <ScreenTitle title="Profile">
        <View />
      </ScreenTitle>
      <Card className="items-center">
        <ProfilePicture name={name} photoUri={settings.photoUri} />
        <Txt weight="700" className="text-lg">
          {name || 'Your name'}
        </Txt>
        <Button variant="secondary" size="sm" onPress={() => void choosePhoto()}>
          Add photo
        </Button>
      </Card>
      <Card className="flex-row items-center justify-between">
        <Txt weight="600">Appearance</Txt>
        <ThemeToggle />
      </Card>
      <Row label="Currency" value={currencySymbol(settings.currency)} onPress={() => router.push('/currency')} />
      <Row label="Categories" onPress={() => router.push('/categories')} />
      <Card className="flex-row items-center justify-between">
        <View className="flex-1">
          <Txt weight="600">Notifications</Txt>
          <Txt className="text-sm text-muted-foreground">Daily reminder at 8 pm</Txt>
        </View>
        <Switch accessibilityLabel="Daily reminder" value={settings.remind} onValueChange={(on) => void setReminder(on).then(setProblem)} />
      </Card>
      <Row label="Export data" onPress={() => void exportData()} />
      <FormError message={problem} />
    </Screen>
  );
}
