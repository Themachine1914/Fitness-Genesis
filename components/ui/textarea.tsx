import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-base text-stone-50 placeholder:text-stone-500 outline-none focus:border-amber-400/60",
        className,
      )}
      {...props}
    />
  );
}
