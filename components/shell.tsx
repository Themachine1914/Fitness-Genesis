import type { ReactNode } from "react";
import { BottomNav } from "./nav";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-28 pt-6">
      {children}
      <BottomNav />
    </div>
  );
}
