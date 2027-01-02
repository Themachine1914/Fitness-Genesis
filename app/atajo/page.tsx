import { ShortcutGuide } from "@/components/shortcut-guide";
import { Shell } from "@/components/shell";
import { SubNav, SALUD_LINKS } from "@/components/sub-nav";
import { SYNC_SHORTCUT } from "@/lib/sync";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function AtajoPage() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:4371";
  const proto = h.get("x-forwarded-proto") || "http";
  const origin = `${proto}://${host}`;
  return (
    <Shell area="salud">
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
      <section id="sincronizar" className="panel mb-8 scroll-mt-6 p-5">
        <h2 className="font-serif text-2xl">El botón Sincronizar</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Se prepara una sola vez, en la app Atajos del iPhone. Después, el botón de Hoy y de Salud manda los datos sin esperar la hora.
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px]">
          <li>Crea un atajo nuevo y ponle este nombre exacto: <strong>{SYNC_SHORTCUT}</strong>.</li>
          <li>
            Busca <strong>Auto Export</strong> y agrega la acción <strong>Run Custom Automation</strong> (puede salir como Run Automation).
          </li>
          <li>En Automation Name, escoge tu automatización de métricas.</li>
          <li>Agrega la misma acción otra vez y escoge la de entrenamientos.</li>
          <li>Corre el atajo una vez con el iPhone desbloqueado y acepta los permisos que pida.</li>
        </ol>
        <p className="mt-4 text-sm text-[var(--muted)]">
          Las dos automatizaciones tienen que estar encendidas en Health Auto Export. Al terminar, vuelve a FacilFitness: ahí te dice qué llegó.
        </p>
      </section>
      <ShortcutGuide origin={origin} />
    </Shell>
  );
}
