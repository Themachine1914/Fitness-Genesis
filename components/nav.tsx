"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Apple, Camera, Home, NotebookPen, ShoppingCart, Utensils } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Hoy", icon: Home },
  { href: "/menu", label: "Menú", icon: Utensils },
  { href: "/compras", label: "Compras", icon: ShoppingCart },
  { href: "/comida", label: "Foto", icon: Camera },
  { href: "/registro", label: "Registro", icon: NotebookPen },
  { href: "/atajo", label: "Atajo", icon: Apple },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/8 bg-[#16110d]/92 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-lg grid-cols-6">
        {items.map((item) => {
          const active = path === item.href;
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium",
                  active ? "text-amber-300" : "text-stone-500",
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
