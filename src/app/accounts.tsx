// Every card and e-wallet, with what each holds.
import { router } from 'expo-router';
import { Pencil, Wallet } from 'lucide-react-native';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { FlipCard } from '@/components/bank-card';
import { leaveForm } from '@/components/form';
import { TourTarget } from '@/components/tour';
import { EyeButton, PressableCard, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { useThemeColors } from '@/components/ui/theme-provider';
import { accountBalance, toDateKey, totals } from '@/lib/finance';
import { useAmountsShown, usePrivateMoney } from '@/lib/privacy';
import { useSavedData, type Account } from '@/lib/store';

export default function AccountsScreen() {
  const { settings, accounts, transactions, goalEntries } = useSavedData();
  const colors = useThemeColors();
  const width = useWindowDimensions().width - 40;
  const money = usePrivateMoney(settings.currency);
  const shown = useAmountsShown();
  const balanceOf = (account: Account) => accountBalance(account, transactions, goalEntries);
  const cards = accounts.filter((a) => a.type === 'card');
  const wallets = accounts.filter((a) => a.type === 'wallet');
  const month = toDateKey(new Date()).slice(0, 7);
  const total = accounts.length
    ? accounts.reduce((sum, a) => sum + balanceOf(a), 0)
    : totals(transactions.filter((t) => t.date.slice(0, 7) <= month)).balanceCents + settings.balanceAdjustmentCents;
  const edit = (id: string) => router.push(`/account?id=${id}`);

  return (
    <Screen
      footer={
        <>
          <Button variant="outline" className="min-h-[52px] w-28" onPress={leaveForm}>
            Done
          </Button>
          <TourTarget id="accounts.new" style={{ flex: 1 }}>
            <Button className="min-h-[52px] flex-1" onPress={() => router.push('/account')}>
              + Add account
            </Button>
          </TourTarget>
        </>
      }>
      <ScreenTitle plain title="Accounts" />
      <TourTarget id="accounts.total">
        <View>
          <View className="flex-row items-center gap-3">
            <Txt className="text-[13px] text-muted-foreground">Total balance</Txt>
            <EyeButton />
          </View>
          <Txt weight="700" className="text-3xl" testID="total-balance">
            {money(total)}
          </Txt>
        </View>
      </TourTarget>

      {!accounts.length && (
        <>
          <Txt className="text-muted-foreground">No accounts yet. Add a bank card or e-wallet to track each balance.</Txt>
          <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push('/amount?kind=balance')}>
            <Txt weight="600" className="text-sm underline">
              Set the balance without accounts
            </Txt>
          </Pressable>
        </>
      )}

      {cards.length > 0 && <Txt className="text-[13px] text-muted-foreground">Cards · tap to flip</Txt>}
      {cards.map((card) => (
        <View key={card.id} className="gap-2">
          <FlipCard card={card} width={width} hidden={!shown} label={`Flip ${card.name} card to show or hide details`} />
          <View className="flex-row items-center justify-between">
            <Txt className="text-sm text-muted-foreground">
              Balance{' '}
              <Txt weight="700" className="text-sm">
                {money(balanceOf(card))}
              </Txt>
            </Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${card.name} card`} className="min-h-11 flex-row items-center gap-1.5" onPress={() => edit(card.id)}>
              <Pencil size={14} color={colors.foreground} />
              <Txt weight="600" className="text-sm">
                Edit
              </Txt>
            </Pressable>
          </View>
        </View>
      ))}

      {wallets.length > 0 && <Txt className="text-[13px] text-muted-foreground">E-wallets</Txt>}
      {wallets.map((wallet) => (
        <PressableCard key={wallet.id} accessibilityLabel={`Edit ${wallet.name} e-wallet`} className="h-[60px] flex-row items-center gap-3 px-3.5 py-0" onPress={() => edit(wallet.id)}>
          <View className="h-9 w-9 items-center justify-center rounded-full border border-border bg-background">
            <Wallet size={18} color={colors.foreground} />
          </View>
          <Txt weight="600" className="flex-1 text-[15px]" numberOfLines={1}>
            {wallet.name}
          </Txt>
          <Txt weight="600" className="text-[15px]">
            {money(balanceOf(wallet))}
          </Txt>
          <Pencil size={16} color={colors.foreground} />
        </PressableCard>
      ))}
    </Screen>
  );
}
