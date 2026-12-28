// The bank cards and e-wallets: their faces, the 3D card that tilts and flips, and the swipe picker.
import { router } from 'expo-router';
import { Wifi } from 'lucide-react-native';
import { useId, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { accountBalance } from '@/lib/finance';
import { useAmountsShown, usePrivateMoney } from '@/lib/privacy';
import { useSavedData, type Account } from '@/lib/store';
import { EyeButton, Txt } from './parts';
import { useThemeColors } from './ui/theme-provider';

export const CARD_SHADES = [
  { name: 'Black', swatch: '#18181b', from: '#2f2f35', to: '#111113', ink: '#ffffff' },
  { name: 'Green', swatch: '#166534', from: '#1c7a41', to: '#0f4a27', ink: '#ffffff' },
  { name: 'Silver', swatch: '#d4d4d8', from: '#f4f4f5', to: '#c9c9ce', ink: '#18181b' },
  { name: 'Navy', swatch: '#1e3a6e', from: '#1e3a6e', to: '#0b1739', ink: '#ffffff' },
  { name: 'Blue', swatch: '#2563eb', from: '#2563eb', to: '#1e40af', ink: '#ffffff' },
  { name: 'Sky blue', swatch: '#0ea5e9', from: '#38bdf8', to: '#0369a1', ink: '#ffffff' },
  { name: 'Red', swatch: '#dc2626', from: '#dc2626', to: '#8f1414', ink: '#ffffff' },
  { name: 'Maroon', swatch: '#8a1c3b', from: '#8a1c3b', to: '#4a0d1f', ink: '#ffffff' },
  { name: 'Orange', swatch: '#f97316', from: '#f97316', to: '#c2410c', ink: '#ffffff' },
  { name: 'Purple', swatch: '#7c3aed', from: '#7c3aed', to: '#4c1d95', ink: '#ffffff' },
  { name: 'Gold', swatch: '#d4af37', from: '#ecd48a', to: '#b8923a', ink: '#231a05' },
  { name: 'Rose gold', swatch: '#e0a899', from: '#f3cbc0', to: '#c98b7d', ink: '#2b1310' },
];

/** A real bank card is 85.6 x 54 mm. */
const cardHeight = (width: number) => Math.round(width / (85.6 / 53.98));
const RADIUS = 14;
const MONO = 'monospace';

type CardDetails = Pick<Account, 'name' | 'last4' | 'holder' | 'network' | 'shade'>;

/** The card's colour, drawn as the squircle itself. */
function Paint({ shade, width }: { shade: number; width: number }) {
  // Gradient ids are shared by the whole screen on the web, so each card needs its own.
  const id = useId();
  const { from, to } = CARD_SHADES[shade] ?? CARD_SHADES[0];
  const height = cardHeight(width);
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect x={1} y={1} width={width - 2} height={height - 2} rx={RADIUS} fill={`url(#${id})`} stroke="rgba(255,255,255,0.2)" />
    </Svg>
  );
}

function Chip() {
  return (
    <Svg width={40} height={30}>
      <Rect x={0.5} y={0.5} width={39} height={29} rx={6} fill="#dcc47a" stroke="#8a6f2c" />
      <Path d="M13 0V30M27 0V30M0 10H13M0 20H13M27 10H40M27 20H40" stroke="#8a6f2c" />
    </Svg>
  );
}

function Small({ color, children }: { color: string; children: string }) {
  return (
    <Txt className="text-[8px] uppercase tracking-widest opacity-75" style={{ color }}>
      {children}
    </Txt>
  );
}

function Holder({ card, ink }: { card: CardDetails; ink: string }) {
  return (
    <View className="flex-row items-end justify-between gap-2">
      <View className="flex-1">
        <Small color={ink}>Card holder</Small>
        <Txt className="text-xs uppercase tracking-wider" style={{ color: ink }} numberOfLines={1}>
          {card.holder || 'Your name'}
        </Txt>
      </View>
      <Txt weight="700" className="pr-1 text-[17px] italic" style={{ color: ink }}>
        {card.network}
      </Txt>
    </View>
  );
}

const masked = (last4: string, hidden?: boolean) => `•••• •••• •••• ${hidden ? '••••' : last4 || '0000'}`;

export function CardFront({ card, width, hidden }: { card: CardDetails; width: number; hidden?: boolean }) {
  const { ink } = CARD_SHADES[card.shade] ?? CARD_SHADES[0];
  return (
    <View style={{ width, height: cardHeight(width) }} className="justify-between px-[18px] py-4">
      <Paint shade={card.shade} width={width} />
      <View className="flex-row items-center justify-between gap-2">
        <Txt weight="700" className="flex-1 text-[15px]" style={{ color: ink }} numberOfLines={1}>
          {card.name || 'Card name'}
        </Txt>
        <View style={{ transform: [{ rotate: '90deg' }] }}>
          <Wifi color={ink} size={20} />
        </View>
      </View>
      <Chip />
      <Txt className="text-lg tracking-wider" style={{ color: ink, fontFamily: MONO }} numberOfLines={1}>
        {masked(card.last4, hidden)}
      </Txt>
      <Holder card={card} ink={ink} />
    </View>
  );
}

function CardBack({ card, width, hidden }: { card: CardDetails; width: number; hidden?: boolean }) {
  const { ink } = CARD_SHADES[card.shade] ?? CARD_SHADES[0];
  return (
    <View style={{ width, height: cardHeight(width) }} className="justify-between py-4">
      <Paint shade={card.shade} width={width} />
      <View className="mx-px h-[38px] bg-[#050505]" />
      <View className="px-[18px]">
        <Small color={ink}>Card ending in</Small>
        <Txt className="text-lg tracking-wider" style={{ color: ink, fontFamily: MONO }} numberOfLines={1}>
          {masked(card.last4, hidden)}
        </Txt>
      </View>
      <View className="px-[18px]">
        <Holder card={card} ink={ink} />
      </View>
    </View>
  );
}

const TILT = 14;
const FLIP = { duration: 700, easing: Easing.out(Easing.cubic) };
const clamp = (value: number) => {
  'worklet';
  return Math.max(-TILT, Math.min(value, TILT));
};

/** Tap to flip. Drag sideways to tilt it in the hand; flick to spin it over. */
export function FlipCard({ card, width, label, hidden }: { card: CardDetails; width: number; label: string; hidden?: boolean }) {
  const [flipped, setFlipped] = useState(false);
  const turn = useSharedValue(0);
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);
  const lift = useSharedValue(0);
  const height = cardHeight(width);

  function flip(direction = 1) {
    turn.set(withTiming(turn.get() + direction * 180, FLIP));
    setFlipped((value) => !value);
  }

  // Only sideways drags are taken, so the page still scrolls when a finger starts on a card.
  const drag = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-10, 10])
    .runOnJS(true)
    .onStart(() => lift.set(withSpring(1)))
    .onUpdate((event) => {
      tiltY.set(clamp((event.translationX / (width / 2)) * TILT));
      tiltX.set(clamp((-event.translationY / (height / 2)) * TILT));
    })
    .onEnd((event) => {
      if (Math.abs(event.velocityX) > 600) flip(Math.sign(event.velocityX));
    })
    .onFinalize(() => {
      tiltX.set(withSpring(0));
      tiltY.set(withSpring(0));
      lift.set(withSpring(0));
    });

  const held = useAnimatedStyle(() => {
    // Highest half way through a flip, so the card swings out of the page and back.
    const swing = Math.abs(Math.sin((turn.get() * Math.PI) / 180));
    return {
      transform: [
        { perspective: 1000 },
        { translateY: -lift.get() * 8 - swing * 14 },
        { scale: 1 + lift.get() * 0.03 + swing * 0.06 },
        { rotateX: `${tiltX.get() + swing * 6}deg` },
        { rotateY: `${tiltY.get()}deg` },
      ],
    };
  });
  const front = useAnimatedStyle(() => ({
    opacity: Math.cos((turn.get() * Math.PI) / 180) >= 0 ? 1 : 0,
    transform: [{ perspective: 1000 }, { rotateY: `${turn.get()}deg` }],
  }));
  const back = useAnimatedStyle(() => ({
    opacity: Math.cos((turn.get() * Math.PI) / 180) >= 0 ? 0 : 1,
    transform: [{ perspective: 1000 }, { rotateY: `${turn.get() + 180}deg` }],
  }));
  // A band of light that slides across as the card tilts.
  const glare = useAnimatedStyle(() => ({
    opacity: 0.08 + Math.abs(tiltY.get()) / 100,
    transform: [{ translateX: width / 2 + (tiltY.get() / TILT) * width * 0.6 }, { rotate: '20deg' }],
  }));

  return (
    <GestureDetector gesture={drag}>
      <Animated.View style={[{ width, height, borderRadius: RADIUS, boxShadow: '0px 8px 18px rgba(0,0,0,0.28)' }, held]}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: flipped }} onPress={() => flip()}>
          <Animated.View style={[{ backfaceVisibility: 'hidden' }, front]}>
            <CardFront card={card} width={width} hidden={hidden} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { backfaceVisibility: 'hidden' }, back]}>
            <CardBack card={card} width={width} hidden={hidden} />
          </Animated.View>
        </Pressable>
        <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: RADIUS, pointerEvents: 'none' }]}>
          <Animated.View style={[{ position: 'absolute', top: -40, bottom: -40, width: 46, backgroundColor: '#ffffff' }, glare]} />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const GAP = 20;
const PAGE_PADDING = 20;

/** One account in the picker: a card in its colour, or a plain tile for an e-wallet. */
function AccountTile({ account, width }: { account: Account; width: number }) {
  const { settings, transactions, goalEntries } = useSavedData();
  const colors = useThemeColors();
  const money = usePrivateMoney(settings.currency);
  const shown = useAmountsShown();
  const isCard = account.type === 'card';
  const ink = isCard ? (CARD_SHADES[account.shade] ?? CARD_SHADES[0]).ink : colors.foreground;
  const height = cardHeight(width);
  return (
    <View style={{ width, height: cardHeight(width) }} className="justify-between px-[18px] py-4">
      {isCard ? (
        <Paint shade={account.shade} width={width} />
      ) : (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Rect x={1} y={1} width={width - 2} height={height - 2} rx={RADIUS} fill={colors.muted} stroke={colors.border} />
        </Svg>
      )}
      <Txt weight="700" className="text-[15px]" style={{ color: ink }} numberOfLines={1}>
        {account.name}
      </Txt>
      <View>
        <Txt className="text-xs opacity-75" style={{ color: ink }}>
          Balance
        </Txt>
        <Txt weight="700" className="text-[28px]" style={{ color: ink }} numberOfLines={1} adjustsFontSizeToFit>
          {money(accountBalance(account, transactions, goalEntries))}
        </Txt>
      </View>
      <View className="flex-row justify-between">
        <Txt className="text-[13px] tracking-wider" style={{ color: ink }}>
          {isCard ? `•••• ${shown ? account.last4 || '0000' : '••••'}` : 'E-wallet'}
        </Txt>
        {isCard && (
          <Txt weight="700" className="pr-1 text-[13px] italic" style={{ color: ink }}>
            {account.network}
          </Txt>
        )}
      </View>
    </View>
  );
}

/**
 * Swipe or tap to choose which account money moves through. `selected` is the chosen id;
 * until one is chosen the first account is used, so callers should read `pickedAccount`.
 */
export function AccountPicker({ label, selected, onSelect }: { label: string; selected?: string; onSelect: (id: string) => void }) {
  const { accounts } = useSavedData();
  const width = useWindowDimensions().width - PAGE_PADDING * 2;
  const list = useRef<ScrollView>(null);
  const current = pickedAccount(accounts, selected);
  const index = accounts.findIndex((a) => a.id === current?.id);
  const step = width + GAP;

  function choose(i: number) {
    onSelect(accounts[i].id);
    list.current?.scrollTo({ x: i * step, animated: true });
  }

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between gap-2">
        {/* The eye stays by the label, well away from the link, so neither is pressed by mistake. */}
        <View className="flex-1 flex-row items-center gap-3">
          <Txt className="shrink text-[13px] text-muted-foreground">{accounts.length > 1 ? `${label} · swipe to switch` : label}</Txt>
          {accounts.length > 0 && <EyeButton />}
        </View>
        <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/account')}>
          <Txt weight="600" className="text-[13px] underline">
            + New account
          </Txt>
        </Pressable>
      </View>
      {accounts.length > 0 && (
        <>
          <ScrollView
            ref={list}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={step}
            decelerationRate="fast"
            contentOffset={{ x: Math.max(index, 0) * step, y: 0 }}
            style={{ marginHorizontal: -PAGE_PADDING }}
            contentContainerStyle={{ paddingHorizontal: PAGE_PADDING, gap: GAP }}
            onMomentumScrollEnd={(event) => {
              const i = Math.round(event.nativeEvent.contentOffset.x / step);
              if (accounts[i]) onSelect(accounts[i].id);
            }}>
            {accounts.map((account, i) => (
              <Pressable
                key={account.id}
                accessibilityRole="button"
                accessibilityLabel={`Choose ${account.name}`}
                accessibilityState={{ selected: i === index }}
                style={{ opacity: i === index ? 1 : 0.45 }}
                onPress={() => choose(i)}>
                <AccountTile account={account} width={width} />
              </Pressable>
            ))}
          </ScrollView>
          {accounts.length > 1 && (
            <View className="flex-row justify-center gap-1.5">
              {accounts.map((account, i) => (
                <View key={account.id} className={`h-[7px] rounded-full ${i === index ? 'w-5 bg-foreground' : 'w-[7px] bg-border'}`} />
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

/** The chosen account, or the first one. */
export function pickedAccount(accounts: Account[], selected?: string): Account | undefined {
  return accounts.find((a) => a.id === selected) ?? accounts[0];
}
