import { test } from "node:test";
import assert from "node:assert/strict";
import { arrivedText, syncAge, SYNC_SHORTCUT_URL } from "./sync";

const now = Date.parse("2027-01-02T12:00:00Z");
const ago = (min: number) => new Date(now - min * 60000).toISOString();

test("sync age: late only after the hour has clearly passed", () => {
  assert.deepEqual(syncAge(ago(0), now), { text: "Datos del teléfono: ahora mismo", late: false });
  assert.deepEqual(syncAge(ago(59), now), { text: "Datos del teléfono: hace 59 min", late: false });
  assert.deepEqual(syncAge(ago(75), now), { text: "Datos del teléfono: hace 1 h", late: false });
  assert.deepEqual(syncAge(ago(76), now), { text: "Datos del teléfono: hace 1 h", late: true });
  assert.equal(syncAge(ago(60 * 24), now).text, "Datos del teléfono: hace 1 día");
  assert.equal(syncAge(null, now).late, true);
  assert.equal(syncAge(ago(-5), now).text, "Datos del teléfono: ahora mismo", "phone clock ahead of ours");
});

test("arrival message and shortcut link", () => {
  assert.equal(arrivedText({ samples: 0, workouts: 0 }), "Llegó el envío, sin nada nuevo.");
  assert.equal(arrivedText({ samples: 0, workouts: 1 }), "Listo, llegó 1 entrenamiento.");
  assert.equal(arrivedText({ samples: 12, workouts: 2 }), "Listo, llegaron 12 lecturas y 2 entrenamientos.");
  assert.equal(SYNC_SHORTCUT_URL, "shortcuts://run-shortcut?name=Sincronizar%20salud");
});
