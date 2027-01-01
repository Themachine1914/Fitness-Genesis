import { json, requireUser } from "@/lib/http";
import { MENU_GROUPS, menuItems, menuNotes } from "@/lib/menu";

export async function GET() {
  const who = await requireUser();
  if (who instanceof Response) return who;
  return json({
    notes: menuNotes(),
    groups: MENU_GROUPS,
    items: menuItems(),
  });
}
