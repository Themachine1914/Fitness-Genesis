import { SaludView } from "@/components/salud-view";
import { Shell } from "@/components/shell";
import { SubNav, SALUD_LINKS } from "@/components/sub-nav";

export default function SaludPage() {
  return (
    <Shell>
      <SubNav items={SALUD_LINKS} />
      <SaludView />
    </Shell>
  );
}
