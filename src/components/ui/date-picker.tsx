import React, { useState } from "react";
import { View, Pressable, Modal } from "react-native";
import Animated, { Easing, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/utils";
import { useThemeColors } from "@/components/ui/theme-provider";
import { Txt } from "@/components/parts";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Calendar as CalendarIcon } from "lucide-react-native";

export interface DatePickerProps {
  className?: string;
  value?: Date;
  onChange?: (date: Date) => void;
  placeholder?: string;
  min?: Date;
  max?: Date;
  formatDate?: (date: Date) => string;
  /** For a day that repeats: the sheet offers only weekdays or days of the month, with no month or year. */
  repeats?: "weekly" | "monthly";
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function RepeatDays({ repeats, selected, onSelect }: { repeats: "weekly" | "monthly"; selected?: Date; onSelect: (date: Date) => void }) {
  const weekly = repeats === "weekly";
  const now = new Date();
  const days = weekly ? WEEKDAYS.map((_, i) => i) : Array.from({ length: 31 }, (_, i) => i + 1);
  // A weekday becomes its next date. A day of the month is kept in January, which has all 31 and is never later than this month.
  const toDate = (day: number) => (weekly ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((day - now.getDay() + 7) % 7)) : new Date(now.getFullYear(), 0, day));
  return (
    <View className="flex-row flex-wrap gap-y-0.5 py-2">
      {days.map((day) => {
        const chosen = !!selected && (weekly ? selected.getDay() : selected.getDate()) === day;
        return (
          <View key={day} className="w-[14.28%] items-center">
            <Pressable
              onPress={() => onSelect(toDate(day))}
              className={cn("h-11 w-full max-w-12 items-center justify-center rounded-full", chosen && "bg-primary")}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              accessibilityLabel={weekly ? WEEKDAYS[day] : `Day ${day}`}>
              <Txt className={cn("text-sm", chosen ? "text-primary-foreground font-semibold" : "text-foreground")}>{weekly ? WEEKDAYS[day].slice(0, 2) : day}</Txt>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

/** The design's date sheet: it rises from the bottom of the screen, without bouncing. */
function PickerShell({ open, onClose, onSet, children }: { open: boolean; onClose: () => void; onSet?: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <Pressable className="flex-1 justify-end bg-black/55" accessibilityLabel="Close date picker" onPress={onClose}>
        <Animated.View entering={SlideInDown.duration(240).easing(Easing.out(Easing.cubic))}>
          {/* Takes the touch, so a tap on the sheet itself does not close it. */}
          <Pressable accessible={false} onPress={() => {}} className="gap-2 rounded-t-3xl border-t border-border bg-background px-5 pt-3" style={{ paddingBottom: insets.bottom + 24 }}>
            <View className="h-1 w-10 self-center rounded-full bg-border" />
            {children}
            <View className="mt-2 flex-row gap-2">
              <Button variant="outline" className={cn("min-h-[52px]", onSet ? "w-28" : "flex-1")} onPress={onClose}>
                Cancel
              </Button>
              {onSet && (
                <Button className="min-h-[52px] flex-1" onPress={onSet}>
                  Set date
                </Button>
              )}
            </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

function TriggerButton({ label, hasValue, className, onPress }: { label: string; hasValue: boolean; className?: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <Pressable className={cn("flex-row items-center rounded-xl border border-input bg-muted px-3.5 min-h-12", className)} onPress={onPress} accessible={true} accessibilityRole="button">
      <Txt className={cn("flex-1 text-base", hasValue ? "text-foreground" : "text-muted-foreground")}>{label}</Txt>
      <CalendarIcon size={16} color={colors.mutedForeground} />
    </Pressable>
  );
}

export function DatePicker({ className, value, onChange, placeholder = "Select date...", min, max, formatDate, repeats }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  // The day tapped in the sheet. It only counts once "Set date" is pressed.
  const [draft, setDraft] = useState(value);
  const display = value ? (formatDate ?? ((d: Date) => d.toLocaleDateString()))(value) : placeholder;

  function show() {
    setDraft(value);
    setOpen(true);
  }

  function set() {
    if (draft) onChange?.(draft);
    setOpen(false);
  }

  return (
    <>
      <TriggerButton label={display} hasValue={!!value} className={className} onPress={show} />
      <PickerShell open={open} onClose={() => setOpen(false)} onSet={set}>
        {repeats ? (
          <RepeatDays repeats={repeats} selected={draft} onSelect={setDraft} />
        ) : (
          <Calendar selected={draft} onSelect={setDraft} min={min} max={max} />
        )}
      </PickerShell>
    </>
  );
}

export interface DateRangePickerProps {
  className?: string;
  startDate?: Date;
  endDate?: Date;
  onRangeChange?: (start: Date, end: Date | undefined) => void;
  placeholder?: string;
  min?: Date;
  max?: Date;
}

export function DateRangePicker({ className, startDate, endDate, onRangeChange, placeholder = "Select range...", min, max }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const display = startDate ? `${startDate.toLocaleDateString()}${endDate ? ` - ${endDate.toLocaleDateString()}` : ""}` : placeholder;

  return (
    <>
      <TriggerButton label={display} hasValue={!!startDate} className={className} onPress={() => setOpen(true)} />
      <PickerShell open={open} onClose={() => setOpen(false)}>
        <Calendar rangeStart={startDate} rangeEnd={endDate} onRangeChange={onRangeChange} min={min} max={max} />
      </PickerShell>
    </>
  );
}
