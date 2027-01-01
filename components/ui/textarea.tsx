import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full rounded-2xl border-[1.5px] border-[var(--rim-strong)] bg-[var(--dial)] px-4 py-3 text-base text-[var(--ink)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--ink)]",
        className,
      )}
      {...props}
    />
  );
}
