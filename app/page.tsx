import { DashboardView } from "@/components/dashboard-view";
import { Shell } from "@/components/shell";

export default function HomePage() {
  return (
    <Shell>
      <DashboardView mode="hoy" />
    </Shell>
  );
}
