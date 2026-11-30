import { Suspense } from "react";
import { MealFlow } from "@/components/meal-flow";
import { Shell } from "@/components/shell";

export default function ComidaPage() {
  return (
    <Shell>
      <Suspense fallback={<p className="text-stone-400">Cargando…</p>}>
        <MealFlow />
      </Suspense>
    </Shell>
  );
}
