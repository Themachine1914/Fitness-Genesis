import { Suspense } from "react";
import { MealFlow } from "@/components/meal-flow";
import { Shell } from "@/components/shell";
import { SubNav, COMIDA_LINKS } from "@/components/sub-nav";

export default function ComidaPage() {
  return (
    <Shell area="comida">
      <SubNav items={COMIDA_LINKS} />
      <Suspense fallback={<p className="text-stone-400">Cargando…</p>}>
        <MealFlow />
      </Suspense>
    </Shell>
  );
}
