// Sign-in state: the session token the sign_in action returns, and who it belongs to.
// Kept in localStorage so a reload stays signed in (sessions last 12 hours on the server).
import { useSyncExternalStore } from "react";
import type { createVantage } from "@vantage-ui/client";
import type { Schema } from "./vantage.gen";

export type Role = "admin" | "manager" | "technician" | "driver";
export interface User {
  name: string;
  email: string;
  role: Role;
  /** The person's contact id ("" when the sign-in has none): "My vehicles". */
  contact?: string;
  /** chunk 12: limited to a vehicle group (the role rule narrows everything; no group picker). */
  limited?: boolean;
}

const TOKEN = "fleeto.token";
const USER = "fleeto.user";
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedUser: User | null = null;

export const readToken = (): string | undefined => localStorage.getItem(TOKEN) ?? undefined;

function readUser(): User | null {
  const raw = localStorage.getItem(USER);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedUser = raw ? (JSON.parse(raw) as User) : null;
    } catch {
      cachedUser = null;
    }
  }
  return cachedUser;
}

function emit() {
  listeners.forEach((l) => l());
}

export function useUser(): User | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    readUser,
  );
}

export function clearSession() {
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(USER);
  emit();
}

type Db = ReturnType<typeof createVantage<Schema>>;

export async function signIn(db: Db, email: string, password: string): Promise<string | null> {
  const run = db.run.sign_in.start({ email, password });
  const outcome = await run.done;
  if (!outcome.ok) return outcome.error?.message ?? "Sign-in failed";
  const r = outcome.value as { token?: string; name?: string; email?: string; role?: Role; contact?: string; limited?: boolean } | null;
  if (!r?.token) return "Sign-in failed";
  localStorage.setItem(TOKEN, r.token);
  localStorage.setItem(
    USER,
    JSON.stringify({ name: r.name ?? email, email: r.email ?? email, role: r.role ?? "driver", contact: r.contact ?? "", limited: r.limited === true }),
  );
  const conn = await db.reconnect();
  await setMediaCookie();
  emit();
  return conn.halted ? (conn.error ?? "Sign-in refused") : null;
}

/** chunk 09: the session cookie media routes read (photos, signatures); same origin, HttpOnly. */
export async function setMediaCookie(): Promise<void> {
  const token = readToken();
  if (!token) return;
  try {
    await fetch("/v1/session/cookie", { method: "POST", headers: { Authorization: `Bearer ${token}` }, credentials: "include" });
  } catch {
    // images then show as missing; nothing else depends on it
  }
}

export async function signOut(db: Db) {
  try {
    await db.run.sign_out.start({}).done;
    await fetch("/v1/session/cookie", { method: "DELETE", credentials: "include" }).catch(() => undefined);
  } finally {
    clearSession();
    await db.reconnect();
  }
}

export const isAdmin = (u: User | null) => u?.role === "admin";
export const canPull = (u: User | null) => u?.role === "admin" || u?.role === "manager";
// chunk 02/03: what the screens offer (the server's role rules are the boundary).
export const canManage = (u: User | null) => u?.role === "admin" || u?.role === "manager";
export const canAddVendor = (u: User | null) => canManage(u) || u?.role === "technician";
// chunks 04/05
export const canLogFuel = (u: User | null) => canManage(u) || u?.role === "driver";
export const canSeeExpenses = canManage;
export const canResolve = (u: User | null) => canManage(u) || u?.role === "technician";
// chunks 06/07: technicians do the work (work orders, service entries, snoozing reminders);
// drivers see none of it; the office manages reminders, programs and tasks.
export const canService = canResolve;
// chunks 12/13: fleet totals and reports are for the office
export const canSeeReports = canManage;
