// New card or e-wallet, or editing the one for ?id=.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { CARD_SHADES, FlipCard } from '@/components/bank-card';
import { FormButtons, FormError, useSave } from '@/components/form';
import { NetworkLogo, WalletLogo } from '@/components/network-logo';
import { TourTarget } from '@/components/tour';
import { Choice, EyeButton, Field, Label, Screen, ScreenTitle, Txt } from '@/components/parts';
import { useThemeColors } from '@/components/ui/theme-provider';
import { accountBalance, currencySymbol, toCents } from '@/lib/finance';
import { deleteAccount, saveAccount, useSavedData, type AccountType } from '@/lib/store';
import { useAmountsShown } from '@/lib/privacy';
import { showToast } from '@/lib/toast';

const NETWORKS = ['Visa', 'Mastercard', 'JCB', 'Amex', 'UnionPay', 'Other'];
const WALLETS = ['GCash', 'Maya', 'GrabPay', 'ShopeePay', 'PayPal', 'Other'];

/** An account can be overdrawn, so unlike other amounts this one may start with a minus. */
function parseBalance(text: string): number {
  const trimmed = text.trim();
  const negative = trimmed.startsWith('-');
  const digits = negative ? trimmed.slice(1) : trimmed;
  const cents = toCents(digits);
  if (!cents && !/^(0+(\.0{0,2})?)?$/.test(digits)) throw new Error('Enter the balance as a number');
  return negative ? -cents : cents;
}

export default function AccountScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { settings, accounts, transactions, goalEntries } = useSavedData();
  const width = useWindowDimensions().width - 40;
  // Kept from the first render, so the screen does not change under the user while it closes after a delete.
  const [editing] = useState(() => accounts.find((a) => a.id === params.id));
  const [startBalance] = useState(() => (editing ? String(accountBalance(editing, transactions, goalEntries) / 100) : ''));
  const [type, setType] = useState<AccountType>(editing?.type ?? 'card');
  const [name, setName] = useState(editing?.name ?? '');
  const [balance, setBalance] = useState(startBalance);
  const [holder, setHolder] = useState(editing ? editing.holder : settings.name);
  const [last4, setLast4] = useState(editing?.last4 ?? '');
  const [network, setNetwork] = useState(editing?.network || NETWORKS[0]);
  const [shade, setShade] = useState(editing?.shade ?? 0);
  const { error, save } = useSave();
  const colors = useThemeColors();

  const isCard = type === 'card';
  // What is already saved stays covered. A new account shows what is being typed.
  const hidden = !useAmountsShown() && !!editing;
  const noun = isCard ? 'card' : 'e-wallet';
  const symbol = currencySymbol(settings.currency);

  function submit() {
    save(() => {
      const card = isCard ? { last4, holder: holder.trim(), network, shade } : { last4: '', holder: '', network: '', shade: 0 };
      // Left alone when untouched, so saving a new name does not move any money.
      const cents = editing && balance === startBalance ? undefined : parseBalance(balance);
      saveAccount({ type, name, ...card }, cents, editing?.id);
      showToast({ state: 'success', title: editing ? 'Account saved' : 'Account added', description: name.trim() });
    });
  }

  function remove() {
    save(() => {
      deleteAccount(editing!.id);
      showToast({ state: 'success', title: 'Account deleted', description: editing!.name });
    });
  }

  const balanceField = (
    <Field label="Balance" suffix={symbol} keyboardType="numbers-and-punctuation" placeholder="0" maxLength={13} secureTextEntry={hidden} value={balance} onChangeText={setBalance} />
  );

  return (
    <Screen
      footer={<FormButtons saveLabel={editing ? 'Save changes' : `Add ${noun}`} onSave={submit} deleteLabel="account" onDelete={editing && remove} />}>
      <ScreenTitle plain title={`${editing ? 'Edit' : 'Add'} ${noun}`}>{editing && <EyeButton size={22} />}</ScreenTitle>
      <TourTarget id="account.type">
        <View className="flex-row gap-2">
          <Choice label="Bank card" selected={isCard} onPress={() => setType('card')} />
          <Choice label="E-wallet" selected={!isCard} onPress={() => setType('wallet')} />
        </View>
      </TourTarget>
      <FormError message={error} />

      {isCard ? (
        <>
          <FlipCard card={{ name, last4, holder, network, shade }} width={width} hidden={hidden} label="Flip card to show or hide details" />
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Field label="Bank or card name" placeholder="Everyday" maxLength={24} value={name} onChangeText={setName} />
            </View>
            <View className="flex-1">{balanceField}</View>
          </View>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Field label="Name on card" placeholder="Your name" maxLength={30} value={holder} onChangeText={setHolder} />
            </View>
            <View className="w-28">
              <Field label="Last 4 digits" placeholder="0000" keyboardType="number-pad" maxLength={4} secureTextEntry={hidden} value={last4} onChangeText={(text) => setLast4(text.replace(/\D/g, ''))} />
            </View>
          </View>
          <ScrollView horizontal className="grow-0" showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2" accessibilityLabel="Network">
            {NETWORKS.map((option) => (
              <View key={option} className="w-28 flex-row">
                <Choice
                  label={option}
                  icon={<NetworkLogo network={option} color={network === option ? colors.primaryForeground : colors.foreground} />}
                  selected={network === option}
                  onPress={() => setNetwork(option)}
                />
              </View>
            ))}
          </ScrollView>
          <View className="flex-row justify-between">
            <Label>Card color</Label>
            <Txt className="text-xs text-muted-foreground">Tap the card to flip</Txt>
          </View>
          {[0, 6].map((start) => (
            <View key={start} className="flex-row justify-between">
              {CARD_SHADES.slice(start, start + 6).map((option, i) => (
                <Pressable
                  key={option.name}
                  accessibilityRole="button"
                  accessibilityLabel={option.name}
                  accessibilityState={{ selected: shade === start + i }}
                  hitSlop={6}
                  onPress={() => setShade(start + i)}
                  className={`h-10 w-10 items-center justify-center rounded-full border-2 ${shade === start + i ? 'border-foreground' : 'border-transparent'}`}>
                  <View className="h-8 w-8 rounded-full border border-border" style={{ backgroundColor: option.swatch }} />
                </Pressable>
              ))}
            </View>
          ))}
        </>
      ) : (
        <>
          <Label>Popular</Label>
          <View className="-m-1 flex-row flex-wrap">
            {WALLETS.map((option) => (
              <View key={option} className="w-1/3 flex-row p-1">
                <Choice
                  label={option}
                  icon={<WalletLogo wallet={option} color={(option === 'Other' ? !WALLETS.includes(name) : name === option) ? colors.primaryForeground : colors.foreground} />}
                  selected={option === 'Other' ? !WALLETS.includes(name) : name === option}
                  onPress={() => setName(option === 'Other' ? '' : option)}
                />
              </View>
            ))}
          </View>
          <Field label="E-wallet name" placeholder="e.g. GCash" maxLength={24} value={name} onChangeText={setName} />
          {balanceField}
        </>
      )}
    </Screen>
  );
}
