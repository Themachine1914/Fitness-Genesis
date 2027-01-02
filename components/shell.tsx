import type { ReactNode } from "react";
import { AREA_CLASS, type Area } from "./area";
import { BottomNav } from "./nav";

export function Shell({ area, children }: { area?: Area; children: ReactNode }) {
  return (
    <div className={`mx-auto min-h-dvh w-full max-w-lg px-4 pb-28 pt-6 ${area ? AREA_CLASS[area] : ""}`}>
      {children}
      <BottomNav />
    </div>
  );
}
