// What the add, category, goal and currency forms have in common.
import { router } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';

import { cn } from '@/lib/utils';
import { Txt } from './parts';
import { Button } from './ui/button';
import { useThemeColors } from './ui/theme-provider';

/** Back to where the form was opened from, or Home when it was opened directly. */
export function leaveForm() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Runs a save. It leaves the form when it works and shows the reason when it does not. */
export function useSave() {
  const [error, setError] = useState('');
  function save(write: () => void) {
    try {
      write();
      leaveForm();
    } catch (problem) {
      console.error('[form] save failed:', (problem as Error).message);
      setError((problem as Error).message);
    }
  }
  return { error, save };
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <Txt weight="600" className="text-destructive" accessibilityRole="alert">
      {message}
    </Txt>
  );
}

/** Deletes on the second tap, so one stray tap loses nothing. */
function DeleteButton({ label, onDelete }: { label: string; onDelete: () => void }) {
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

export function FormButtons({ saveLabel, onSave, deleteLabel, onDelete, soft }: {
  saveLabel: string;
  onSave: () => void;
  deleteLabel?: string;
  onDelete?: () => void;
  /** The add, goal and category forms draw a grey save button on a filled Cancel. */
  soft?: boolean;
}) {
  return (
    <>
      {onDelete && <DeleteButton label={deleteLabel!} onDelete={onDelete} />}
      <Button variant="outline" className={cn('min-h-[52px] flex-1', soft && 'bg-muted')} onPress={leaveForm}>
        Cancel
      </Button>
      <Button variant={soft ? 'soft' : 'default'} className="min-h-[52px] flex-[2]" onPress={onSave}>
        {saveLabel}
      </Button>
    </>
  );
}
