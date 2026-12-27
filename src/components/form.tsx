// What the add, category, goal and currency forms have in common.
import { router } from 'expo-router';
import { useState } from 'react';

import { Txt } from './parts';
import { Button } from './ui/button';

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

export function FormButtons({ saveLabel, onSave }: { saveLabel: string; onSave: () => void }) {
  return (
    <>
      <Button variant="outline" className="flex-1" onPress={leaveForm}>
        Cancel
      </Button>
      <Button className="flex-[2]" onPress={onSave}>
        {saveLabel}
      </Button>
    </>
  );
}
