import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Buttons look like keys on the scale: a solid face and a lip underneath
 * that presses down (`.key` in globals.css). Ink is the main action,
 * the white dial face is the second one, needle red only for deleting.
 */
export const buttonVariants = cva(
  "key inline-flex select-none items-center justify-center gap-2 rounded-2xl text-[15px] font-bold wide disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        default: "bg-[var(--area)] text-[var(--dial)] hover:brightness-110",
        secondary: "key-light border-[1.5px] border-[var(--ink)] bg-[var(--dial)] text-[var(--ink)] hover:bg-white",
        outline: "key-light border-[1.5px] border-[var(--ink)] bg-[var(--dial)] text-[var(--ink)] hover:bg-white",
        ghost: "key-flat font-semibold text-[var(--ink)] underline decoration-[var(--rim-strong)] underline-offset-4 hover:decoration-[var(--ink)]",
        danger: "bg-[var(--needle)] text-white [--lip:#7e1710] hover:bg-[#b3231a]",
      },
      size: {
        default: "h-12 px-5",
        sm: "h-10 px-4 text-sm rounded-xl",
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

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & VariantProps<typeof buttonVariants> & { href: string };

/** A link that looks like a button, for "go do this" moves between screens. */
export function LinkButton({ className, variant = "secondary", size = "sm", href, ...props }: LinkProps) {
  return <Link href={href} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
