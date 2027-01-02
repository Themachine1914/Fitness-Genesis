/** The Shortcut that runs the Health Auto Export automations. The name must match the one on the iPhone. */
export const SYNC_SHORTCUT = "Sincronizar salud";
export const SYNC_SHORTCUT_URL = `shortcuts://run-shortcut?name=${encodeURIComponent(SYNC_SHORTCUT)}`;

/** Health Auto Export is set to send every hour; a little slack before calling it late. */
const LATE_MIN = 75;

export function syncAge(receivedAt: string | null, now: number): { text: string; late: boolean } {
  const at = receivedAt ? Date.parse(receivedAt) : NaN;
  if (Number.isNaN(at)) return { text: "Tu teléfono todavía no ha mandado datos", late: true };
  const min = Math.max(0, Math.floor((now - at) / 60000));
  const late = min > LATE_MIN;
  if (min < 1) return { text: "Datos del teléfono: ahora mismo", late };
  if (min < 60) return { text: `Datos del teléfono: hace ${min} min`, late };
  const h = Math.floor(min / 60);
  if (h < 24) return { text: `Datos del teléfono: hace ${h} h`, late };
  const d = Math.floor(h / 24);
  return { text: `Datos del teléfono: hace ${d} ${d === 1 ? "día" : "días"}`, late };
}

export function arrivedText({ samples, workouts }: { samples: number; workouts: number }) {
  if (!samples && !workouts) return "Llegó el envío, sin nada nuevo.";
  const parts = [
    samples ? `${samples} ${samples === 1 ? "lectura" : "lecturas"}` : null,
    workouts ? `${workouts} ${workouts === 1 ? "entrenamiento" : "entrenamientos"}` : null,
  ].filter(Boolean);
  return `Listo, ${samples + workouts === 1 ? "llegó" : "llegaron"} ${parts.join(" y ")}.`;
}
