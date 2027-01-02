import { DailyForm } from "@/components/daily-form";
import { Shell } from "@/components/shell";
import { SubNav, SALUD_LINKS } from "@/components/sub-nav";

export default function RegistroPage() {
  return (
    <Shell area="salud">
      <SubNav items={SALUD_LINKS} />
      <DailyForm />
    </Shell>
  );
}
