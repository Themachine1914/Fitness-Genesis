import { ComprasView } from "@/components/compras-view";
import { Shell } from "@/components/shell";
import { SubNav, COMIDA_LINKS } from "@/components/sub-nav";

export default function ComprasPage() {
  return (
    <Shell area="comida">
      <SubNav items={COMIDA_LINKS} />
      <ComprasView />
    </Shell>
  );
}
