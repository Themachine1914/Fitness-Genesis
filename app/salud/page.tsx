import { SaludView } from "@/components/salud-view";
import { Shell } from "@/components/shell";
import { SubNav, SALUD_LINKS } from "@/components/sub-nav";

export default function SaludPage() {
  return (
    <Shell area="salud">
      <SubNav items={SALUD_LINKS} />
      <SaludView />
    </Shell>
  );
}
