import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FormButtons, FormError, useSave } from '@/components/form';
import { Icon } from '@/components/icons';
import { Bubble, Field, Screen, ScreenTitle, Txt } from '@/components/parts';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useThemeColors } from '@/components/ui/theme-provider';
import { addCategory, deleteCategory, updateCategory, useSavedData, type Kind } from '@/lib/store';
import { showToast } from '@/lib/toast';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];
const ICON_CHOICES: Record<Kind, string[]> = {
  expense: [
    'coffee', 'utensils', 'shopping-cart', 'shopping-bag', 'shirt', 'car', 'bus', 'plane', 'fuel', 'house', 'zap',
    'wifi', 'smartphone', 'heart-pulse', 'dumbbell', 'book-open', 'graduation-cap', 'gamepad', 'film', 'music',
    'paw-print', 'baby', 'gift', 'piggy-bank', 'briefcase',
  ],
  income: [
    'briefcase', 'laptop', 'gift', 'trending-up', 'rotate-ccw', 'banknote', 'wallet', 'coins', 'hand-coins',
    'piggy-bank', 'landmark', 'percent', 'building', 'house', 'store', 'award', 'trophy', 'handshake', 'car',
    'camera', 'pen-tool', 'music', 'graduation-cap', 'users', 'ellipsis',
  ],
};

export default function CategoryScreen() {
  const params = useLocalSearchParams<{ type?: Kind; id?: string }>();
  const colors = useThemeColors();
  const { categories } = useSavedData();
  // Kept from the first render, so the screen does not change under the user while it closes after a delete.
  const [editing] = useState(() => categories.find((c) => c.id === params.id));
  const [kind, setKind] = useState<Kind>(editing?.kind ?? (params.type === 'income' ? 'income' : 'expense'));
  const [name, setName] = useState(editing?.name ?? '');
  const [icon, setIcon] = useState(editing?.icon ?? ICON_CHOICES[kind][0]);
  const { error, save } = useSave();

  function changeKind(next: Kind) {
    setKind(next);
    setIcon(ICON_CHOICES[next][0]);
  }

  function submit() {
    save(() => {
      const category = editing ? updateCategory(editing.id, { name, icon }) : addCategory({ kind, name, icon });
      showToast({ state: 'success', title: editing ? 'Category saved' : 'Category added', description: category.name });
    });
  }

  function remove() {
    save(() => {
      deleteCategory(editing!.id);
      showToast({ state: 'success', title: 'Category deleted', description: editing!.name });
    });
  }

  return (
    <Screen footer={<FormButtons saveLabel="Save category" onSave={submit} deleteLabel="category" onDelete={editing && remove} />}>
      <ScreenTitle title={editing ? 'Edit category' : 'New category'} />
      {/* An existing category keeps its type, so its transactions stay on the right side. */}
      {!editing && <SegmentedControl<Kind> options={KINDS} value={kind} onValueChange={changeKind} />}
      <View className="items-center gap-2 py-2">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-muted">
          <Icon name={icon} color={colors.foreground} size={32} />
        </View>
        <Txt weight="600">{name.trim() || 'Category name'}</Txt>
      </View>
      <Field label="Name" placeholder={kind === 'income' ? 'e.g. Bonus' : 'e.g. Coffee'} maxLength={16} value={name} onChangeText={setName} />
      <FormError message={error} />
      <Txt weight="500">Choose an icon</Txt>
      <View className="flex-row flex-wrap">
        {ICON_CHOICES[kind].map((choice) => (
          <Bubble key={choice} label={choice} icon={choice} hideLabel selected={icon === choice} onPress={() => setIcon(choice)} />
        ))}
      </View>
    </Screen>
  );
}
