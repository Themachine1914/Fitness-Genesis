import { ShortcutGuide } from "@/components/shortcut-guide";
import { Shell } from "@/components/shell";
import { SubNav, SALUD_LINKS } from "@/components/sub-nav";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function AtajoPage() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:4371";
  const proto = h.get("x-forwarded-proto") || "http";
  const origin = `${proto}://${host}`;
  return (
    <Shell>
      <SubNav items={SALUD_LINKS} />
      <section className="mb-8 rounded-3xl bg-[var(--dial)] p-4 shadow-[inset_0_0_0_2px_var(--ink)]">
        <h1 className="font-serif text-2xl">Health Auto Export</h1>
        <p className="mt-1 text-sm text-stone-500">Es lo que manda tus datos de Salud cada hora. Así va configurado en el iPhone:</p>
        <dl className="mt-3 space-y-2 text-[15px]">
          <div>
            <dt className="text-stone-500">Dirección (URL)</dt>
            <dd className="break-all font-semibold">{origin}/api/health/import</dd>
          </div>
          <div>
            <dt className="text-stone-500">Encabezado</dt>
            <dd className="font-semibold">Authorization: Bearer y tu token de ingesta</dd>
          </div>
          <div>
            <dt className="text-stone-500">Formato</dt>
            <dd className="font-semibold">JSON versión 2, resumido por hora, desde la última sincronización</dd>
          </div>
          <div>
            <dt className="text-stone-500">Automatizaciones</dt>
            <dd className="font-semibold">Una para métricas y otra para entrenamientos, a la misma dirección</dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-stone-500">Solo manda con el iPhone desbloqueado. El atajo de abajo queda como respaldo.</p>
      </section>
      <ShortcutGuide origin={origin} />
    </Shell>
  );
}
