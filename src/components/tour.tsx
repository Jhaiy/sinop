// The walkthrough shown the first time each page is opened, drawn by @wrack/react-native-tour-guide.
import { TourGuideOverlay, useTourGuide, type TourButtonProps } from '@wrack/react-native-tour-guide';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform, useWindowDimensions, View, type ScrollView } from 'react-native';

import { SHOW_TOURS } from '@/lib/overrides';
import { getSettings, saveSettings, useSavedData } from '@/lib/store';
import { Button } from './ui/button';
import { useThemeColors } from './ui/theme-provider';

export { TourTarget } from '@wrack/react-native-tour-guide';

/** The scroll view of the page in front, so a step can bring its target into view. */
export const tourScroll: { current: ScrollView | null } = { current: null };

/** `target` is the id of a TourTarget on that page. `fixed` ones sit outside the scrolling part. */
type Step = { target: string; title: string; text: string; fixed?: boolean };

const TOURS: Record<string, Step[]> = {
  '/': [
    { target: 'home.balance', title: 'Your balance', text: 'What you have now. Tap it to manage your cards and e-wallets, or tap the eye to hide amounts.' },
    { target: 'home.stats', title: 'This month', text: 'Money in and out against last month. Pick another month at the top of the page.' },
    { target: 'home.goals', title: 'Goal progress', text: 'Tap a goal to focus on it, then use the trash button to delete it. Manage opens all your goals.' },
    { target: 'home.recent', title: 'Recent transactions', text: 'Swipe one to the left to delete it. There is no undo. See all opens your full history.' },
    { target: 'home.add', title: 'Add anything', text: 'Log an expense or income, add money to a goal, or start a new goal or budget.', fixed: true },
  ],
  '/milestones': [
    { target: 'milestones.tabs', title: 'Milestones and history', text: 'Feed shows your wins. Income and Expenses list every transaction: search them, or swipe one left to delete it.' },
  ],
  '/budgets': [
    { target: 'plans.tabs', title: 'Budgets and goals', text: 'Switch between spending limits and savings goals.' },
    { target: 'plans.left', title: 'Left to spend', text: 'What remains this month. Tap to correct it.' },
    { target: 'plans.new', title: 'Manage budgets', text: 'Add a budget here. Tap an existing one to change its limit or warning, or delete it with the trash button.' },
  ],
  '/goals': [
    { target: 'goals.total', title: 'Your savings goals', text: 'The total saved across all of them.' },
    { target: 'goals.new', title: 'Manage goals', text: 'Add a goal here. On a goal, Add money saves towards it, and the pencil lets you change or delete it.' },
  ],
  '/profile': [
    { target: 'profile.accounts', title: 'Accounts', text: 'Add, change or delete your cards and e-wallets.' },
    { target: 'profile.categories', title: 'Categories and automations', text: 'Make your own categories, and have regular income added for you under Automations.' },
    { target: 'profile.export', title: 'Keep your data safe', text: Platform.OS === 'web' ? 'Export a copy of your data to keep it safe.' : 'Export a copy, or pick a backup folder so your data survives reinstalling.' },
  ],
  '/add': [
    { target: 'add.type', title: 'What are you adding?', text: 'An expense, income, or money towards a goal.' },
    { target: 'add.amount', title: 'Enter the amount', text: 'Then pick a category and date, and save. A wrong entry can be swiped away from your history.' },
  ],
  '/goal': [
    { target: 'goal.target', title: 'Set a target', text: 'Name the goal and set an amount. When editing, the trash button at the bottom deletes it.' },
  ],
  '/budget': [
    { target: 'budget.limit', title: 'Set a limit', text: 'Pick a category and a monthly limit. When editing, the trash button at the bottom deletes it.' },
  ],
  '/category': [
    { target: 'category.name', title: 'Your own category', text: 'Name it and choose an icon. When editing, the trash button deletes it; its transactions stay.' },
  ],
  '/categories': [
    { target: 'categories.kind', title: 'Categories', text: 'Switch between expense and income types. Tap one to rename or delete it.' },
    { target: 'categories.new', title: 'Add a category', text: 'Make one that fits how you spend or earn.', fixed: true },
  ],
  '/currency': [{ target: 'currency.preview', title: 'Currency', text: 'Changes the symbol only. Amounts are not converted.' }],
  '/amount': [{ target: 'amount.value', title: 'Correct the figure', text: 'Type the real amount. Your past transactions stay as they are.' }],
  '/accounts': [
    { target: 'accounts.total', title: 'Your accounts', text: 'Each card and e-wallet keeps its own balance. Tap a card to flip it; use Edit or the pencil to change it.' },
    { target: 'accounts.new', title: 'Add an account', text: 'Add a bank card or e-wallet. Deleting one later keeps its transactions.', fixed: true },
  ],
  '/account': [
    { target: 'account.type', title: 'Card or e-wallet', text: 'Choose one, then name it and enter what it holds. When editing, the trash button deletes it.' },
  ],
  '/automations': [
    { target: 'automations.intro', title: 'Automatic income', text: 'The switch pauses one. Tap it to change or delete it.' },
    { target: 'automations.new', title: 'Add an automation', text: 'Set up pay that arrives regularly.', fixed: true },
  ],
  '/automation': [
    { target: 'automation.amount', title: 'Set the pay', text: 'Enter the amount and when it arrives. When editing, the trash button deletes it.' },
  ],
};

/** Long enough for a screen to slide in and its cards to arrive. */
const SETTLE_MS = 450;

/** Next or Done, with "Skip step" beside it until the last step. */
function StepButtons({ label, onPress, isLast }: TourButtonProps) {
  return (
    <View className="flex-row gap-2">
      {!isLast && (
        <Button variant="outline" size="sm" onPress={onPress}>
          Skip step
        </Button>
      )}
      <Button size="sm" onPress={onPress}>
        {label}
      </Button>
    </View>
  );
}

function markSeen(pages: string[]) {
  saveSettings({ seenTours: [...new Set([...(getSettings().seenTours ?? []), ...pages])] });
}

/** Sits above the navigator and starts the current page's walkthrough, if it has not been seen. */
export function Tour() {
  const pathname = usePathname();
  const { tab } = useGlobalSearchParams<{ tab?: string }>();
  const { onboarded, seenTours = [] } = useSavedData().settings;
  const { startTour, endTour } = useTourGuide();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const page = pathname === '/budgets' && tab === 'goals' ? '/goals' : pathname;
  const due = SHOW_TOURS && onboarded && !!TOURS[page] && !seenTours.includes(page);

  useEffect(() => {
    if (!due) return;
    const steps = TOURS[page].map(({ target, title, text, fixed }) => ({
      id: target,
      targetId: target,
      title,
      description: text,
      spotlightPadding: 6,
      spotlightBorderRadius: 16,
      scrollToTarget: fixed ? undefined : { scrollRef: tourScroll },
    }));
    const timer = setTimeout(() => {
      console.log(`[tour] started ${page}`);
      startTour(steps, {
        tourId: page,
        // Drawn in the app rather than in a popup, so the Android back button still goes back.
        overlayMode: 'inline',
        enableBackButton: false,
        skipButtonText: 'Skip tutorial',
        animationDuration: 350,
        tooltipWidth: Math.min(320, width - 40),
        components: { NextButton: StepButtons },
        tooltipStyles: {
          backgroundColor: colors.card,
          titleColor: colors.foreground,
          descriptionColor: colors.mutedForeground,
          skipButtonColor: colors.mutedForeground,
        },
        spotlightStyles: { overlayOpacity: 0.65 },
        // Done marks this page; "Skip tutorial" turns off every page.
        onTourEnd: (completed) => markSeen(completed ? [page] : Object.keys(TOURS)),
      });
    }, SETTLE_MS);
    // Leaving the page closes its walkthrough without marking it seen.
    return () => {
      clearTimeout(timer);
      endTour();
    };
  }, [due, page, width, colors, startTour, endTour]);

  return <TourGuideOverlay />;
}
