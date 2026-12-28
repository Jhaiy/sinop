import React from "react";
import { Pressable, ActivityIndicator } from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Txt } from "@/components/parts";
import { useThemeColors } from "@/components/ui/theme-provider";

const buttonVariants = cva(
  "flex-row items-center justify-center rounded-xl min-h-12 min-w-12",
  {
    variants: {
      variant: {
        default: "bg-primary",
        // The grey save button of the add, goal and category forms.
        soft: "bg-accent",
        secondary: "bg-secondary",
        outline: "border border-input bg-transparent",
        ghost: "bg-transparent",
        destructive: "bg-destructive",
        link: "bg-transparent",
      },
      size: {
        sm: "px-3 py-1.5 gap-1.5",
        md: "px-4 py-2.5 gap-2",
        lg: "px-6 py-3.5 gap-2.5",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "md" },
  }
);

const buttonTextVariants = cva("text-center", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      soft: "text-accent-foreground",
      secondary: "text-secondary-foreground",
      outline: "text-foreground",
      ghost: "text-foreground",
      destructive: "text-destructive-foreground",
      link: "text-primary underline",
    },
    size: { sm: "text-sm", md: "text-base", lg: "text-lg", icon: "text-sm" },
  },
  defaultVariants: { variant: "default", size: "md" },
});

export interface ButtonProps
  extends React.ComponentPropsWithoutRef<typeof Pressable>,
    VariantProps<typeof buttonVariants> {
  className?: string;
  textClassName?: string;
  children?: string;
  icon?: React.ReactNode;
  iconAfter?: React.ReactNode;
  loading?: boolean;
  /** A grey background, for the outline variant. */
  fill?: "muted";
  dashed?: boolean;
}

export function Button({ variant, size, className, textClassName, children, icon, iconAfter, loading, disabled, fill, dashed, ...props }: ButtonProps) {
  const isDisabled = disabled || loading;
  const colors = useThemeColors();
  const onFilledBg = variant === "default" || variant === "destructive";
  const spinnerColor = onFilledBg ? colors.primaryForeground : colors.foreground;

  return (
    <Pressable
      className={cn(buttonVariants({ variant, size }), fill && "bg-muted", dashed && "border-dashed", isDisabled && "opacity-50", "active:opacity-80", className)}
      accessibilityRole="button"
      accessible={true}
      disabled={isDisabled}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor} />
      ) : icon ?? null}
      {children ? (
        <Txt weight="600" className={cn(buttonTextVariants({ variant, size }), textClassName)}>{children}</Txt>
      ) : null}
      {!loading && iconAfter ? iconAfter : null}
    </Pressable>
  );
}
