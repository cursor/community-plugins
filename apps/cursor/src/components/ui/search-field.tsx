"use client";

import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onFocus?: () => void;
  onClear?: () => void;
  className?: string;
  inputClassName?: string;
};

export function SearchField({
  value,
  onChange,
  placeholder,
  onKeyDown,
  onFocus,
  onClear,
  className,
  inputClassName,
}: SearchFieldProps) {
  return (
    <div
      className={cn(
        "flex h-11 w-full items-center overflow-hidden rounded-full border border-border bg-card px-4 text-foreground",
        className,
      )}
    >
      <Search className="pointer-events-none size-3.5 shrink-0 text-text-quaternary" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        placeholder={placeholder}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent px-3 text-sm tracking-[0.005em] text-foreground placeholder:text-text-quaternary focus:outline-none",
          inputClassName,
        )}
      />
      {onClear && value ? (
        <button
          type="button"
          onClick={onClear}
          className="inline-flex size-7 items-center justify-center rounded-full text-text-quaternary transition-colors hover:bg-accent hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
