import { MenuView } from "@/components/menu-view";
import { Shell } from "@/components/shell";
import { SubNav, COMIDA_LINKS } from "@/components/sub-nav";

export default function MenuPage() {
  return (
    <Shell area="comida">
      <SubNav items={COMIDA_LINKS} />
      <MenuView />
    </Shell>
  );
}
