import { DashboardView } from "@/components/dashboard-view";
import { LogoutButton } from "@/components/logout-button";
import { Shell } from "@/components/shell";

export default function ProgresoPage() {
  return (
    <Shell>
      <DashboardView mode="progreso" />
      <div className="mt-6 flex justify-center">
        <LogoutButton />
      </div>
    </Shell>
  );
}
