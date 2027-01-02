import { PlanView } from "@/components/plan-view";
import { Shell } from "@/components/shell";
import { SubNav, PLAN_LINKS } from "@/components/sub-nav";

export default function PlanPage() {
  return (
    <Shell area="ejercicio">
      <SubNav items={PLAN_LINKS} />
      <PlanView />
    </Shell>
  );
}
