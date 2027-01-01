import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-12 w-full rounded-2xl border-[1.5px] border-[var(--rim-strong)] bg-[var(--dial)] px-4 text-base text-[var(--ink)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--ink)]",
        className,
      )}
      {...props}
    />
  );
}
