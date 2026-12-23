"use client";

import * as React from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ThemePreference } from "@/lib/theme";
import { useTheme } from "@/components/layout/use-theme";

const OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: "system", label: "Auto", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/** Three-way switch: follow the device, always light, or always dark. */
export function ThemePicker({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme();
  const name = React.useId();

  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="sr-only">Appearance</legend>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {OPTIONS.map((option) => {
          const checked = preference === option.value;
          return (
            <label
              key={option.value}
              className={cn(
                "relative flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-bold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring pointer-fine:h-9",
                checked
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => setPreference(option.value)}
                className="sr-only"
              />
              <option.icon className="h-4 w-4" aria-hidden="true" />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
