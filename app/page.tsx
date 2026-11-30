import { DashboardView } from "@/components/dashboard-view";
import { Shell } from "@/components/shell";
import { LogoutButton } from "@/components/logout-button";

export default function HomePage() {
  return (
    <Shell>
      <div className="mb-4 flex justify-end">
        <LogoutButton />
      </div>
      <DashboardView />
    </Shell>
  );
}
