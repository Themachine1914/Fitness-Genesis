import { DashboardView } from "@/components/dashboard-view";
import { AccountsCard } from "@/components/accounts-card";
import { LogoutButton } from "@/components/logout-button";
import { Shell } from "@/components/shell";
import { SubNav, PLAN_LINKS } from "@/components/sub-nav";

export default function ProgresoPage() {
  return (
    <Shell area="ejercicio">
      <SubNav items={PLAN_LINKS} />
      <DashboardView />
      <div className="mt-6">
        <AccountsCard />
      </div>
      <div className="mt-6 flex justify-center">
        <LogoutButton />
      </div>
    </Shell>
  );
}
