"use client";

import { useEffect, useState } from "react";
import type { AppUser } from "@/lib/users";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

type Data = { me?: AppUser; users?: AppUser[] };

async function call<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const d = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(d.error || `Error ${res.status}`);
  return d;
}

/** Your account, your phone token, and (for the admin) everyone's accounts. */
export function AccountsCard() {
  const [data, setData] = useState<Data | null>(null);
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call<Data>("/api/users").then(setData).catch(() => setData({}));
  }, []);

  if (!data?.me) return null;
  const me = data.me;

  async function newToken() {
    setBusy(true);
    setMsg("");
    try {
      setToken((await call<{ token: string }>("/api/users/token", {})).token);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    setBusy(true);
    setMsg("");
    try {
      const d = await call<{ id: string; users: AppUser[] }>("/api/users", { name, password });
      setData({ ...data, users: d.users });
      setMsg(`Cuenta creada. Entra con el usuario "${d.id}" y la contraseña que pusiste.`);
      setName("");
      setPassword("");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel space-y-4 p-5">
      <div>
        <h2 className="font-serif text-xl">Tu cuenta</h2>
        <p className="text-sm text-[var(--muted)]">
          Entraste como {me.name} (usuario {me.id}).
        </p>
      </div>

      {me.id !== "genesis" ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Conectar tu teléfono</p>
          <p className="text-sm text-[var(--muted)]">
            La app del teléfono manda tus datos de salud con este token. Si creas uno nuevo, el anterior deja de funcionar.
          </p>
          {token ? (
            <div className="well space-y-2 p-3">
              <p className="break-all font-mono text-sm">{token}</p>
              <p className="text-[13px] text-[var(--muted)]">Cópialo ahora; no se vuelve a enseñar.</p>
              <Button size="sm" variant="secondary" onClick={() => navigator.clipboard?.writeText(token)}>
                Copiar
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="secondary" onClick={newToken} disabled={busy}>
              {me.hasToken ? "Crear token nuevo" : "Crear token"}
            </Button>
          )}
        </div>
      ) : null}

      {data.users ? (
        <div className="space-y-3 border-t border-dashed border-[var(--rim)] pt-4">
          <p className="text-sm font-semibold">Cuentas</p>
          <ul className="space-y-1 text-[15px]">
            {data.users.map((u) => (
              <li key={u.id} className="flex justify-between gap-3">
                <span>{u.name}</span>
                <span className="text-[13px] text-[var(--muted)]">
                  {u.id}
                  {u.isAdmin ? ", administrador" : u.hasToken ? ", teléfono conectado" : ", sin teléfono"}
                </span>
              </li>
            ))}
          </ul>
          <div className="grid gap-3">
            <div>
              <Label htmlFor="acc-name">Nombre de la persona</Label>
              <Input id="acc-name" className="mt-1" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="acc-pass">Contraseña para empezar</Label>
              <Input
                id="acc-pass"
                className="mt-1"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p className="mt-1 text-[13px] text-[var(--muted)]">Al menos 8 caracteres. Se la das a la persona.</p>
            </div>
            <Button onClick={create} disabled={busy || name.trim().length < 2 || password.length < 8}>
              Crear cuenta
            </Button>
          </div>
        </div>
      ) : null}
      {msg ? <p className="text-sm">{msg}</p> : null}
    </section>
  );
}
