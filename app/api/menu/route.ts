import { json, requireUser } from "@/lib/http";
import { MENU_GROUPS, menuItems, menuNotes } from "@/lib/menu";

export async function GET() {
  const denied = await requireUser();
  if (denied) return denied;
  return json({
    notes: menuNotes(),
    groups: MENU_GROUPS,
    items: menuItems(),
  });
}
