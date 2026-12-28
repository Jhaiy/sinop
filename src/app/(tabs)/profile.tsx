import { router } from 'expo-router';
import { Camera, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { FormError } from '@/components/form';
import { Card, ProfilePicture, Screen, ScreenTitle, ThemeToggle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useThemeColors } from '@/components/ui/theme-provider';
import { TourTarget } from '@/components/tour';
import { connectBackupFolder } from '@/lib/backup';
import { choosePhoto, exportData, setReminder } from '@/lib/device';
import { currencySymbol } from '@/lib/finance';
import { useSavedData } from '@/lib/store';
import { showToast } from '@/lib/toast';

function Row({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="min-h-14 flex-row items-center gap-2 rounded-[14px] border border-border bg-card px-3.5">
      <Txt className="flex-1 text-[15px]">
        {label}
      </Txt>
      {value && <Txt className="text-muted-foreground">{value}</Txt>}
      <ChevronRight size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const colors = useThemeColors();
  const { settings } = useSavedData();
  const name = settings.name.trim();
  const [problem, setProblem] = useState('');

  async function backUp() {
    const result = await connectBackupFolder();
    if (result === 'cancelled') return;
    if (result === 'failed') showToast({ state: 'error', title: 'Backup not saved', description: 'Choose another folder.' });
    else showToast({ state: 'success', title: result === 'restored' ? 'Data restored' : 'Backup on' });
  }

  return (
    <Screen>
      <ScreenTitle title="Profile">
        <View />
      </ScreenTitle>
      <Card className="items-center">
        <View>
          <ProfilePicture name={name} photoUri={settings.photoUri} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add profile picture"
            className="absolute -bottom-2 -right-2.5 h-11 w-11 items-center justify-center rounded-full border-[3px] border-card bg-primary"
            onPress={() => void choosePhoto()}>
            <Camera size={18} color={colors.primaryForeground} />
          </Pressable>
        </View>
        <Txt weight="700" className="text-lg">
          {name || 'Your name'}
        </Txt>
        <Button variant="outline" size="sm" onPress={() => void choosePhoto()}>
          Add photo
        </Button>
      </Card>
      <Card className="flex-row items-center justify-between py-1.5 pl-3.5 pr-2">
        <Txt className="text-[15px]">Appearance</Txt>
        <ThemeToggle />
      </Card>
      <Row label="Currency" value={currencySymbol(settings.currency)} onPress={() => router.push('/currency')} />
      <TourTarget id="profile.accounts">
        <Row label="Accounts" onPress={() => router.push('/accounts')} />
      </TourTarget>
      <TourTarget id="profile.categories">
        {/* The gap the page puts between rows, kept inside the highlight. */}
        <View className="gap-3.5">
          <Row label="Categories" onPress={() => router.push('/categories')} />
          <Row label="Automations" onPress={() => router.push('/automations')} />
        </View>
      </TourTarget>
      {Platform.OS !== 'web' && (
        <Card className="flex-row items-center justify-between">
          <View className="flex-1">
            <Txt weight="600">Notifications</Txt>
            <Txt className="text-sm text-muted-foreground">Daily reminder at 8 pm</Txt>
          </View>
          <Switch accessibilityLabel="Daily reminder" value={settings.remind} onValueChange={(on) => void setReminder(on).then(setProblem)} />
        </Card>
      )}
      <TourTarget id="profile.export">
        <Row label="Export data" onPress={() => void exportData()} />
      </TourTarget>
      {Platform.OS !== 'web' && (
        <>
          <Row label="Backup folder" value={settings.backupDir ? 'On' : 'Off'} onPress={() => void backUp()} />
          <Txt className="text-xs text-muted-foreground">
            {settings.backupDir
              ? 'Changes are copied to your folder. After reinstalling, choose it again to get your data back.'
              : 'Uninstalling deletes your data. Choose a folder to keep a copy that stays on your phone.'}
          </Txt>
        </>
      )}
      <FormError message={problem} />
    </Screen>
  );
}
