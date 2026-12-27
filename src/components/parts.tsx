// Small building blocks shared by the screens.
import { cn } from '@/lib/utils';
import { Check, User } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, type TextProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CURRENCIES, formatMoney } from '@/lib/finance';
import { saveSettings, useSavedData, type Category, type Transaction } from '@/lib/store';
import { Icon } from './icons';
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
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView contentContainerClassName="p-4 gap-3" keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer && (
        <View className="flex-row gap-3 px-4 pt-2" style={{ paddingBottom: insets.bottom + 12 }}>
          {footer}
        </View>
      )}
    </View>
  );
}

export function ThemeToggle() {
  const { settings } = useSavedData();
  const isDark = settings.theme === 'dark';
  return <ThemeSwitch isDark={isDark} onToggle={() => saveSettings({ theme: isDark ? 'light' : 'dark' })} />;
}

export function ScreenTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <View className="min-h-12 flex-row items-center justify-between gap-3">
      <Txt weight="700" className="flex-1 text-2xl" accessibilityRole="header">
        {title}
      </Txt>
      {children ?? <ThemeToggle />}
    </View>
  );
}

const CARD = 'gap-2 rounded-2xl border border-border bg-card p-4';

export function Card({ className, ...props }: React.ComponentProps<typeof View>) {
  return <View className={cn(CARD, className)} {...props} />;
}

/** A card that opens something when tapped. */
export function PressableCard({ className, ...props }: React.ComponentProps<typeof Pressable>) {
  return <Pressable accessibilityRole="button" className={cn(CARD, 'active:opacity-80', className)} {...props} />;
}

/** A labelled text input. `label` is also what screen readers announce. */
export function Field({ label, suffix, ...props }: React.ComponentProps<typeof Input> & { label: string; suffix?: string }) {
  return (
    <View className="gap-1.5">
      <Txt weight="500" className="text-sm">
        {suffix ? `${label} (${suffix})` : label}
      </Txt>
      <Input accessibilityLabel={label} {...props} />
    </View>
  );
}

/** A row or grid of pill buttons where the chosen ones are filled in. */
export function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn('min-h-12 flex-1 items-center justify-center rounded-xl border px-2', selected ? 'border-primary bg-primary' : 'border-border bg-muted')}>
      <Txt weight="600" className={cn('text-sm', selected && 'text-primary-foreground')}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Round icon with a caption, used to pick categories and goals. */
export function Bubble({ label, icon, selected, onPress, hideLabel }: {
  label: string;
  icon: string;
  selected: boolean;
  onPress: () => void;
  hideLabel?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      className="w-1/4 items-center gap-1.5 py-1">
      <View className={cn('h-16 w-16 items-center justify-center rounded-full border', selected ? 'border-primary bg-primary' : 'border-border bg-muted')}>
        <Icon name={icon} color={selected ? colors.primaryForeground : colors.foreground} />
        {selected && (
          <View className="absolute -right-1 -top-1 h-6 w-6 items-center justify-center rounded-full border border-primary bg-background">
            <Check size={14} color={colors.foreground} />
          </View>
        )}
      </View>
      {!hideLabel && (
        <Txt weight={selected ? '600' : '500'} className={cn('text-xs', !selected && 'text-muted-foreground')}>
          {label}
        </Txt>
      )}
    </Pressable>
  );
}

/** The profile picture, or the first letter of the name, or a placeholder. */
export function ProfilePicture({ name, photoUri }: { name: string; photoUri?: string }) {
  const colors = useThemeColors();
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <View className="h-24 w-24 items-center justify-center self-center overflow-hidden rounded-full bg-muted">
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={{ width: 96, height: 96 }} accessibilityLabel="Profile picture" />
      ) : initial ? (
        <Txt weight="700" className="text-3xl">
          {initial}
        </Txt>
      ) : (
        <User size={36} color={colors.mutedForeground} />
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
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search name or code" accessibilityLabel="Search currency" />
      {matches.map((currency) => (
        <Pressable
          key={currency.code}
          onPress={() => onSelect(currency.code)}
          accessibilityRole="button"
          accessibilityState={{ selected: currency.code === selected }}
          className={cn('min-h-16 flex-row items-center gap-3 rounded-2xl border bg-muted px-3', currency.code === selected ? 'border-primary' : 'border-border')}>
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

/** One income or expense line. The note is the title; without one, the category name is. */
export function TransactionRow({ transaction, category, currency, showDate }: {
  transaction: Transaction;
  category?: Category;
  currency: string;
  showDate?: boolean;
}) {
  const colors = useThemeColors();
  const categoryName = category?.name ?? 'Uncategorised';
  const sign = transaction.kind === 'income' ? '+' : '-';
  return (
    <View className="min-h-14 flex-row items-center gap-3">
      <View className="h-10 w-10 items-center justify-center rounded-full bg-muted">
        <Icon name={category?.icon ?? 'ellipsis'} color={colors.foreground} size={18} />
      </View>
      <View className="flex-1">
        <Txt weight="600">{transaction.note || categoryName}</Txt>
        <Txt className="text-xs text-muted-foreground">
          {showDate ? `${categoryName} · ${transaction.date}` : categoryName}
        </Txt>
      </View>
      <Txt weight="600">{`${sign} ${formatMoney(transaction.amountCents, currency)}`}</Txt>
    </View>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  return (
    <View className="h-2 overflow-hidden rounded-full bg-border">
      <View className="h-full rounded-full bg-primary" style={{ width: `${Math.min(percent, 100)}%` }} />
    </View>
  );
}
