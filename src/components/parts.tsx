// Small building blocks shared by the screens.
import { cn } from '@/lib/utils';
import { Check, Eye, EyeOff, Trash2, User } from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Text, useWindowDimensions, View, type TextProps } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { accountLabel, CURRENCIES, formatMoney } from '@/lib/finance';
import { setAmountsShown, useAmountsShown, usePrivateMoney } from '@/lib/privacy';
import { deleteTransaction, useSavedData, type Category, type Transaction } from '@/lib/store';
import { showToast } from '@/lib/toast';
import { Icon } from './icons';
import { Squircle } from './squircle';
import { switchTheme } from './theme-transition';
import { tourScroll } from './tour';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { SearchBar } from './ui/search-bar';
import { useThemeColors } from './ui/theme-provider';
import { ThemeSwitch } from './ui/theme-switch';

const FONTS = { '400': 'Geist_400Regular', '500': 'Geist_500Medium', '600': 'Geist_600SemiBold', '700': 'Geist_700Bold' };

export function Txt({ weight = '400', className, style, ...props }: TextProps & { weight?: keyof typeof FONTS }) {
  // "simple" avoids Android dropping the last word of a line it measured too narrow.
  return <Text textBreakStrategy="simple" className={cn('text-base text-foreground', className)} style={[{ fontFamily: FONTS[weight] }, style]} {...props} />;
}

export function Screen({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  useFocusEffect(useCallback(() => void (tourScroll.current = scroll.current), []));
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* The content fills the screen, so a child can push itself to the bottom. */}
      <ScrollView ref={scroll} contentContainerClassName="grow px-5 py-4 gap-3.5" keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer && (
        <View className="flex-row gap-2.5 px-5 pt-2" style={{ paddingBottom: insets.bottom + 12 }}>
          {footer}
        </View>
      )}
    </View>
  );
}

/** The sun or moon button at the top of a screen. */
export function ThemeToggle() {
  const { settings } = useSavedData();
  const isDark = settings.theme === 'dark';
  return (
    <ThemeSwitch
      isDark={isDark}
      size={22}
      className="min-h-11 min-w-11 active:opacity-60"
      hitSlop={4}
      onToggle={(event) => switchTheme(isDark ? 'light' : 'dark', event?.nativeEvent?.pageX, event?.nativeEvent?.pageY)}
    />
  );
}

/** The eye that hides or shows every balance, income figure and card number. */
export function EyeButton({ size = 18 }: { size?: number }) {
  const colors = useThemeColors();
  const shown = useAmountsShown();
  const Glyph = shown ? EyeOff : Eye;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={shown ? 'Hide amounts' : 'Show amounts'} hitSlop={14} className="active:opacity-60" onPress={() => setAmountsShown(!shown)}>
      <Glyph color={colors.mutedForeground} size={size} />
    </Pressable>
  );
}

/** `plain` leaves out the theme button, as the design does on its smaller forms. */
export function ScreenTitle({ title, leading, children, plain }: { title: string; leading?: ReactNode; children?: React.ReactNode; plain?: boolean }) {
  return (
    <View className="min-h-11 flex-row items-center justify-between gap-3">
      {leading}
      <Txt weight="700" className="flex-1 text-[22px]" numberOfLines={1} adjustsFontSizeToFit={!!leading} minimumFontScale={0.7} accessibilityRole="header">
        {title}
      </Txt>
      {children ?? (!plain && <ThemeToggle />)}
    </View>
  );
}

const CARD = 'gap-2 p-4';
const PLAIN = 'rounded-[14px] border border-border bg-card';

type CardShape = {
  /** Cards that hold a graph or chart have the squircle corners. */
  chart?: boolean;
};

export function Card({ className, chart, children, ...props }: React.ComponentProps<typeof View> & CardShape) {
  return (
    <View className={cn(CARD, !chart && PLAIN, className)} {...props}>
      {chart && <Squircle fill="card" stroke="border" />}
      {children}
    </View>
  );
}

/** A card that opens something when tapped. */
export function PressableCard({ className, chart, children, ...props }: Omit<React.ComponentProps<typeof Pressable>, 'children'> & CardShape & { children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" className={cn(CARD, !chart && PLAIN, 'active:opacity-80', className)} {...props}>
      {chart && <Squircle fill="card" stroke="border" />}
      {children}
    </Pressable>
  );
}

/** The small grey heading above a group of controls. */
export function Label({ children }: { children: React.ReactNode }) {
  return <Txt className="text-[13px] text-muted-foreground">{children}</Txt>;
}

/** A labelled text input. `label` is also what screen readers announce. */
export function Field({ label, suffix, ...props }: React.ComponentProps<typeof Input> & { label: string; suffix?: string }) {
  return (
    <View className="gap-1.5">
      <Label>{suffix ? `${label} (${suffix})` : label}</Label>
      <Input accessibilityLabel={label} {...props} />
    </View>
  );
}

/** A row or grid of pill buttons where the chosen ones are filled in. */
export function Choice({ label, icon, selected, onPress }: { label: string; icon?: ReactNode; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn('min-h-12 flex-1 items-center justify-center rounded-xl border px-2', selected ? 'border-primary bg-primary' : 'border-border bg-muted', icon ? 'gap-1 py-2' : '')}>
      {icon}
      <Txt weight="600" className={cn('text-sm', selected && 'text-primary-foreground')}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Round icon with a caption, used to pick categories and goals. */
export function Bubble({ label, icon, selected, onPress, hideLabel, className }: {
  label: string;
  icon: string;
  selected: boolean;
  onPress: () => void;
  hideLabel?: boolean;
  className?: string;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      className={cn('w-1/3 items-center gap-2 py-1.5', className)}>
      <View className={cn('h-16 w-16 items-center justify-center rounded-full border', selected ? 'border-primary bg-primary' : 'border-border bg-muted')}>
        <Icon name={icon} color={selected ? colors.primaryForeground : colors.foreground} size={26} />
        {selected && (
          <View className="absolute -right-1 -top-1 h-6 w-6 items-center justify-center rounded-full border border-primary bg-background">
            <Check size={14} color={colors.foreground} />
          </View>
        )}
      </View>
      {!hideLabel && (
        <Txt weight={selected ? '600' : '500'} className={cn('text-[13px]', !selected && 'text-muted-foreground')}>
          {label}
        </Txt>
      )}
    </Pressable>
  );
}

/** The profile picture, or the first letter of the name, or a placeholder. */
export function ProfilePicture({ name, photoUri, size = 96 }: { name: string; photoUri?: string; size?: number }) {
  const colors = useThemeColors();
  const initial = name.trim().charAt(0).toUpperCase();
  const box = { width: size, height: size };
  return (
    <View className="items-center justify-center self-center overflow-hidden rounded-full bg-muted" style={box}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={box} accessibilityLabel="Profile picture" />
      ) : initial ? (
        <Txt weight="700" style={{ fontSize: size * 0.32, lineHeight: size * 0.42 }}>
          {initial}
        </Txt>
      ) : (
        <User size={size * 0.38} color={colors.mutedForeground} />
      )}
    </View>
  );
}

/** Currency rows with a search box. */
export function CurrencyList({ selected, onSelect }: { selected: string; onSelect: (code: string) => void }) {
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const wanted = query.trim().toLowerCase();
  const matches = CURRENCIES.filter((c) => `${c.code} ${c.name}`.toLowerCase().includes(wanted));
  return (
    <View className="gap-2">
      <SearchBar className="flex-1" value={query} onChangeText={setQuery} placeholder="Search name or code" accessibilityLabel="Search currency" />
      {matches.map((currency) => (
        <Pressable
          key={currency.code}
          onPress={() => onSelect(currency.code)}
          accessibilityRole="button"
          accessibilityState={{ selected: currency.code === selected }}
          className={cn('min-h-14 flex-row items-center gap-3 rounded-[14px] border bg-muted px-3 py-2', currency.code === selected ? 'border-primary' : 'border-border')}>
          <View className="h-10 w-10 items-center justify-center rounded-full border border-border bg-background">
            <Txt weight="700" className="text-xs">
              {currency.symbol}
            </Txt>
          </View>
          <View className="flex-1">
            <Txt weight="600">{currency.name}</Txt>
            <Txt className="text-xs text-muted-foreground">{currency.code}</Txt>
          </View>
          {currency.code === selected && <Check size={20} color={colors.foreground} />}
        </Pressable>
      ))}
      {!matches.length && <Txt className="text-muted-foreground">No currency matches your search.</Txt>}
    </View>
  );
}

/** Deletes on the second tap, so one stray tap loses nothing. */
export function DeleteButton({ label, onDelete }: { label: string; onDelete: () => void }) {
  const colors = useThemeColors();
  const [confirming, setConfirming] = useState(false);
  return (
    <Button
      variant="outline"
      className="min-h-[52px] min-w-[52px]"
      accessibilityLabel={confirming ? `Tap again to delete this ${label}` : `Delete ${label}`}
      icon={<Trash2 size={18} color={colors.foreground} />}
      onPress={() => (confirming ? onDelete() : setConfirming(true))}>
      {confirming ? 'Sure?' : undefined}
    </Button>
  );
}

/** One income or expense line. The note is the title; without one, the category name is. Swiping it left deletes it. */
export function TransactionRow({ transaction, category, currency, showDate }: {
  transaction: Transaction;
  category?: Category;
  currency: string;
  showDate?: boolean;
}) {
  const colors = useThemeColors();
  const account = useSavedData().accounts.find((a) => a.id === transaction.accountId);
  const categoryName = category?.name ?? 'Uncategorised';
  const privateMoney = usePrivateMoney(currency);
  const sign = transaction.kind === 'income' ? '+' : '-';
  // As wide as the row, so the swiped row can leave the screen. Screens have 20 of padding a side.
  const rowWidth = useWindowDimensions().width - 40;

  function remove() {
    deleteTransaction(transaction.id);
    showToast({ state: 'success', title: 'Transaction deleted', description: transaction.note || categoryName });
  }

  return (
    <ReanimatedSwipeable
      testID={`swipe-${transaction.id}`}
      friction={1}
      rightThreshold={rowWidth * 0.4}
      // A little sideways travel first, so scrolling the list does not drag rows.
      dragOffsetFromRight={-20}
      overshootRight={false}
      onSwipeableOpen={remove}
      renderRightActions={() => (
        <View className="items-end justify-center rounded-xl bg-destructive pr-4" style={{ width: rowWidth }}>
          <Trash2 size={20} color="#ffffff" />
        </View>
      )}>
      <View
        testID={`transaction-${transaction.note || categoryName}`}
        accessible
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={(event) => event.nativeEvent.actionName === 'delete' && remove()}
        className="min-h-14 flex-row items-center gap-3 bg-background">
        <View className="h-10 w-10 items-center justify-center rounded-full border border-border bg-muted">
          <Icon name={category?.icon ?? 'ellipsis'} color={colors.foreground} size={18} />
        </View>
        <View className="flex-1">
          <Txt weight="600">{transaction.note || categoryName}</Txt>
          <Txt className="text-xs text-muted-foreground">
            {[categoryName, showDate && transaction.date, account && accountLabel(account)].filter(Boolean).join(' · ')}
          </Txt>
        </View>
        <Txt weight="600">{`${sign} ${transaction.kind === 'income' ? privateMoney(transaction.amountCents) : formatMoney(transaction.amountCents, currency)}`}</Txt>
      </View>
    </ReanimatedSwipeable>
  );
}

export function ProgressBar({ percent, tall, color }: { percent: number; tall?: boolean; color?: string }) {
  return (
    <View className={cn('overflow-hidden rounded-full bg-border', tall ? 'h-2.5' : 'h-2')}>
      <View className={'h-full rounded-full bg-green'} style={[{ width: `${Math.min(percent, 100)}%` }, color ? { backgroundColor: color } : null]} />
    </View>
  );
}
