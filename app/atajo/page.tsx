import { ShortcutGuide } from "@/components/shortcut-guide";
import { Shell } from "@/components/shell";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function AtajoPage() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:4371";
  const proto = h.get("x-forwarded-proto") || "http";
  const origin = `${proto}://${host}`;
  return (
    <Shell>
      <ShortcutGuide origin={origin} />
    </Shell>
  );
}
