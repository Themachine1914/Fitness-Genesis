import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 active:scale-[0.99]",
  {
    variants: {
      variant: {
        default: "bg-amber-400 text-stone-950 hover:bg-amber-300",
        secondary: "bg-white/8 text-stone-100 hover:bg-white/12 border border-white/10",
        ghost: "text-stone-300 hover:bg-white/6",
        danger: "bg-rose-500/90 text-stone-950 hover:bg-rose-500",
        outline: "border border-amber-400/40 text-amber-200 hover:bg-amber-400/10",
      },
      size: {
        default: "h-12 px-5",
        sm: "h-9 px-3 text-sm rounded-xl",
        lg: "h-14 px-6 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: Props) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
