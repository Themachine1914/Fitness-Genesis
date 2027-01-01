import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual as tse } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import postgres from "postgres";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

/** Genesis's account: logs in with APP_PASSWORD and sends Health data with INGEST_TOKEN. */
export const OWNER_ID = "genesis";

export type AppUser = {
  id: string;
  name: string;
  isAdmin: boolean;
  hasPassword: boolean;
  hasToken: boolean;
  createdAt: string | null;
};

type Row = {
  id: string;
  name: string;
  password_hash: string | null;
  ingest_token_hash: string | null;
  is_admin: boolean;
  created_at: string | Date | null;
};

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function checkPassword(password: string, stored: string | null | undefined) {
  if (!stored?.startsWith("scrypt$")) return false;
  const [, saltB64, keyB64] = stored.split("$");
  const expected = Buffer.from(keyB64, "base64url");
  const key = await scrypt(password, Buffer.from(saltB64, "base64url"), expected.length);
  return key.length === expected.length && tse(key, expected);
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken() {
  return `bt_${randomBytes(24).toString("base64url")}`;
}

/** "José Pérez" → "jose-perez" */
export function slugifyUserId(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
}

function toUser(r: Row): AppUser {
  return {
    id: r.id,
    name: r.name,
    isAdmin: Boolean(r.is_admin) || r.id === OWNER_ID,
    hasPassword: Boolean(r.password_hash) || r.id === OWNER_ID,
    hasToken: Boolean(r.ingest_token_hash) || r.id === OWNER_ID,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
  };
}

type UserStore = {
  get(id: string): Promise<Row | undefined>;
  list(): Promise<Row[]>;
  insert(row: Row): Promise<void>;
  setPassword(id: string, hash: string): Promise<void>;
  setTokenHash(id: string, hash: string): Promise<void>;
  byTokenHash(hash: string): Promise<Row | undefined>;
};

const ownerRow = (): Row => ({
  id: OWNER_ID,
  name: "Genesis",
  password_hash: null,
  ingest_token_hash: null,
  is_admin: true,
  created_at: null,
});

function isMissingRelation(err: unknown) {
  return Boolean(err && typeof err === "object" && "code" in err && (err as { code: unknown }).code === "42P01");
}

const g = globalThis as unknown as { bitacoraUsersSql?: ReturnType<typeof postgres> };
function sql() {
  if (!g.bitacoraUsersSql) {
    g.bitacoraUsersSql = postgres(process.env.DATABASE_URL!, {
      max: 1,
      ssl: process.env.DATABASE_SSL === "disable" ? false : "require",
      prepare: false,
    });
  }
  return g.bitacoraUsersSql;
}

const pgUsers: UserStore = {
  async get(id) {
    try {
      const rows = await sql()`select * from app_users where id = ${id} limit 1`;
      return (rows[0] as Row | undefined) ?? (id === OWNER_ID ? ownerRow() : undefined);
    } catch (err) {
      // Before migration 011 there is only Genesis.
      if (isMissingRelation(err)) return id === OWNER_ID ? ownerRow() : undefined;
      throw err;
    }
  },
  async list() {
    try {
      return (await sql()`select * from app_users order by created_at`) as unknown as Row[];
    } catch (err) {
      if (isMissingRelation(err)) return [ownerRow()];
      throw err;
    }
  },
  async insert(row) {
    await sql()`
      insert into app_users (id, name, password_hash, ingest_token_hash, is_admin)
      values (${row.id}, ${row.name}, ${row.password_hash}, ${row.ingest_token_hash}, ${row.is_admin})
    `;
  },
  async setPassword(id, hash) {
    await sql()`update app_users set password_hash = ${hash} where id = ${id}`;
  },
  async setTokenHash(id, hash) {
    await sql()`update app_users set ingest_token_hash = ${hash} where id = ${id}`;
  },
  async byTokenHash(hash) {
    try {
      const rows = await sql()`select * from app_users where ingest_token_hash = ${hash} limit 1`;
      return rows[0] as Row | undefined;
    } catch (err) {
      if (isMissingRelation(err)) return undefined;
      throw err;
    }
  },
};

function usersFile() {
  return path.join(process.env.DATA_DIR || path.join(process.cwd(), ".data"), "users.json");
}
async function readUsers(): Promise<Row[]> {
  try {
    return JSON.parse(await readFile(/* turbopackIgnore: true */ usersFile(), "utf8")) as Row[];
  } catch {
    return [ownerRow()];
  }
}
async function writeUsers(rows: Row[]) {
  await mkdir(/* turbopackIgnore: true */ path.dirname(usersFile()), { recursive: true });
  await writeFile(/* turbopackIgnore: true */ usersFile(), JSON.stringify(rows, null, 2));
}
const jsonUsers: UserStore = {
  async get(id) {
    return (await readUsers()).find((r) => r.id === id) ?? (id === OWNER_ID ? ownerRow() : undefined);
  },
  async list() {
    return readUsers();
  },
  async insert(row) {
    const rows = await readUsers();
    if (rows.some((r) => r.id === row.id)) throw Object.assign(new Error("duplicate"), { code: "23505" });
    await writeUsers([...rows, { ...row, created_at: new Date().toISOString() }]);
  },
  async setPassword(id, hash) {
    await writeUsers((await readUsers()).map((r) => (r.id === id ? { ...r, password_hash: hash } : r)));
  },
  async setTokenHash(id, hash) {
    await writeUsers((await readUsers()).map((r) => (r.id === id ? { ...r, ingest_token_hash: hash } : r)));
  },
  async byTokenHash(hash) {
    return (await readUsers()).find((r) => r.ingest_token_hash === hash);
  },
};

/**
 * Second accounts need migration 012 (keys per person). Before it, two people on the same
 * date would collide, so creating an account is blocked until the keys include user_id.
 */
async function perUserKeysReady(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return true;
  const rows = await sql()`
    select 1
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.conrelid = 'public.daily_logs'::regclass and c.contype = 'p' and a.attname = 'user_id'
     limit 1`;
  return rows.length > 0;
}

function users(): UserStore {
  return process.env.DATABASE_URL ? pgUsers : jsonUsers;
}

export async function getUser(id: string): Promise<AppUser | undefined> {
  const row = await users().get(id);
  return row ? toUser(row) : undefined;
}

export async function listUsers(): Promise<AppUser[]> {
  const rows = await users().list();
  const all = rows.some((r) => r.id === OWNER_ID) ? rows : [ownerRow(), ...rows];
  return all.map(toUser);
}

/** Checks a non-owner login. The owner's password is APP_PASSWORD (see lib/auth). */
export async function verifyUserPassword(id: string, password: string) {
  if (id === OWNER_ID) return false;
  const row = await users().get(id);
  return Boolean(row && (await checkPassword(password, row.password_hash)));
}

export async function userIdForToken(token: string) {
  if (!token) return undefined;
  return (await users().byTokenHash(hashToken(token)))?.id;
}

export async function createUser(name: string, password: string) {
  const id = slugifyUserId(name);
  if (id.length < 2) throw new UserError("Pon un nombre de al menos dos letras.");
  if (id === OWNER_ID || (await users().get(id))) throw new UserError("Ya hay una cuenta con ese nombre.");
  if (password.length < 8) throw new UserError("La contraseña necesita al menos 8 caracteres.");
  if (!(await perUserKeysReady())) {
    throw new UserError("Falta correr la migración 012 en Supabase antes de crear otra cuenta.");
  }
  await users().insert({
    id,
    name: name.trim().slice(0, 60),
    password_hash: await hashPassword(password),
    ingest_token_hash: null,
    is_admin: false,
    created_at: null,
  });
  return id;
}

export async function setUserPassword(id: string, password: string) {
  if (id === OWNER_ID) throw new UserError("Tu contraseña es la de Vercel (APP_PASSWORD).");
  if (password.length < 8) throw new UserError("La contraseña necesita al menos 8 caracteres.");
  await users().setPassword(id, await hashPassword(password));
}

/** New token for the phone (Android app). Only its hash is stored; the token is shown once. */
export async function rotateToken(id: string) {
  const token = newToken();
  await users().setTokenHash(id, hashToken(token));
  return token;
}

export class UserError extends Error {}
