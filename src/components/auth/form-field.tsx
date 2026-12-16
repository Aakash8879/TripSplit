"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormFieldProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "id"
> {
  /** Used as the field name; the DOM id is made unique from it */
  id: string;
  label: string;
  error?: string;
  hint?: React.ReactNode;
  /** Shown on the right of the label, e.g. a "Forgot password?" link */
  labelAction?: React.ReactNode;
}

export function FormField({
  id: name,
  label,
  error,
  hint,
  labelAction,
  type = "text",
  className,
  ...props
}: FormFieldProps) {
  const [visible, setVisible] = React.useState(false);
  // Next.js keeps hidden pages in the document, so a plain id could clash
  const id = `${React.useId()}-${name}`;
  const isPassword = type === "password";
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id} className="text-sm">
          {label}
        </Label>
        {labelAction}
      </div>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={isPassword && visible ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          // 16px text stops iOS Safari from zooming in on focus
          className={cn(
            "h-11 text-base pointer-fine:text-sm",
            isPassword && "pr-11",
            error &&
              "border-negative focus-visible:border-negative focus-visible:ring-negative/20",
            className,
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign/40"
          >
            {visible ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {message && (
        <p
          id={messageId}
          className={cn(
            "text-xs",
            error ? "text-negative" : "text-muted-foreground",
          )}
        >
          {message}
        </p>
      )}
    </div>
  );
}

export function FormError({ children }: { children: React.ReactNode }) {
  // The live region must exist before its text changes to be announced
  return (
    <div role="alert" className="empty:hidden">
      {children && (
        <p className="rounded-lg border border-negative/25 bg-negative/8 px-3.5 py-2.5 text-sm text-negative">
          {children}
        </p>
      )}
    </div>
  );
}

/** Moves focus to the first field with an error so keyboard users land on it. */
export function focusFirstError(
  form: HTMLFormElement,
  errors: Record<string, string>,
) {
  for (const element of Array.from(form.elements)) {
    if (element instanceof HTMLInputElement && errors[element.name]) {
      element.focus();
      return;
    }
  }
}
