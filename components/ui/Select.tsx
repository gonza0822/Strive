import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hideLabel?: boolean;
  error?: string;
}

/** Native select with the same label and error treatment as text fields. */
export function Select({
  className,
  label,
  hideLabel,
  error,
  id,
  children,
  disabled,
  ...props
}: SelectProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, "-");
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className={hideLabel ? "sr-only" : "text-sm font-medium text-ink"}>
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={inputId}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={cn(
            "w-full cursor-pointer appearance-none rounded-md border border-border bg-surface py-2.5 pr-10 pl-4 text-sm text-ink",
            "transition-colors duration-200",
            "focus:outline-none focus:ring-2",
            error
              ? "border-danger focus:border-danger focus:ring-danger/25"
              : "focus:border-cta focus:ring-cta/25",
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <svg
          viewBox="0 0 20 20"
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2",
            disabled ? "text-muted" : "text-primary",
          )}
        >
          <path
            d="M5.5 7.5 10 12l4.5-4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
