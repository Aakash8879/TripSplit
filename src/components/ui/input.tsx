import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-base pointer-fine:text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-none focus-visible:border-sign focus-visible:ring-2 focus-visible:ring-sign/25 disabled:cursor-not-allowed disabled:bg-muted/60 disabled:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-[80px] w-full rounded-lg border border-input bg-card px-3 py-2 text-base pointer-fine:text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-none focus-visible:border-sign focus-visible:ring-2 focus-visible:ring-sign/25 disabled:cursor-not-allowed disabled:bg-muted/60",
        className,
      )}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => {
  return (
    <select
      ref={ref}
      className={cn(
        "flex h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-base pointer-fine:text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:border-sign focus-visible:ring-2 focus-visible:ring-sign/25 disabled:cursor-not-allowed disabled:bg-muted/60",
        className,
      )}
      {...props}
    />
  );
});
Select.displayName = "Select";
