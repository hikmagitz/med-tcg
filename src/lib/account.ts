"use client";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useSyncExternalStore } from "react";
import { BACKEND_KEY, BACKEND_URL } from "./backend";
import { accountSave, currentSave, forgetAccountSave, readSave, showAccountSave, showGuestSave } from "./store";

export interface Account {
  status: "loading" | "guest" | "in";
  user: string;
  email: string;
  name: string;
  wins: number;
  losses: number;
  /** True after opening a password reset link, until a new password is set. */
  recovering: boolean;
  /** False while progress on this device has not reached the account. */
  synced: boolean;
}

const LOADING: Account = { status: "loading", user: "", email: "", name: "", wins: 0, losses: 0, recovering: false, synced: true };
const GUEST: Account = { ...LOADING, status: "guest" };
let account = LOADING;
const listeners = new Set<() => void>();
function set(next: Partial<Account>) {
  account = { ...account, ...next };
  listeners.forEach((l) => l());
}

/** Read at once, because the sign-in library clears the address. */
export const returnError = (() => {
  if (typeof location === "undefined") return "";
  const got = new URLSearchParams(location.hash.slice(1) || location.search);
  if (got.get("error_code") === "otp_expired") return 'That email link has expired or was already used. Try to sign in, or ask for a new link with "I forgot my password".';
  return got.has("error") ? "The sign-in was not finished. Please try again." : "";
})();

let client: Promise<SupabaseClient> | null = null;
/** Loaded on first use, so the page itself does not wait for it. */
export const backend = () => (client ??= import("@supabase/supabase-js").then(({ createClient }) => createClient(BACKEND_URL, BACKEND_KEY)));

const unsentKey = (user: string) => `grand-rounds-unsent-${user}`;
const unsent = {
  get: (user: string) => { try { return localStorage.getItem(unsentKey(user)) !== null; } catch { return false; } },
  set: (user: string, on: boolean) => { try { if (on) localStorage.setItem(unsentKey(user), "1"); else localStorage.removeItem(unsentKey(user)); } catch { /* Only this visit knows. */ } },
};

let timer: ReturnType<typeof setTimeout> | undefined;
function changed() {
  unsent.set(account.user, true);
  if (account.synced) set({ synced: false });
  clearTimeout(timer);
  timer = setTimeout(() => void send(), 1200);
}
async function send(): Promise<boolean> {
  clearTimeout(timer);
  const user = account.user;
  if (!user) return true;
  const save = currentSave();
  const db = await backend();
  const { error } = await db.from("saves").upsert({ user_id: user, data: save, updated_at: new Date().toISOString() }).then((r) => r, (e: unknown) => ({ error: e }));
  if (account.user !== user) return !error;
  if (error) { timer = setTimeout(() => void send(), 15_000); return false; }
  if (currentSave() === save) { unsent.set(user, false); set({ synced: true }); }
  return true;
}

/** Another device may have played on. Its progress replaces this copy unless this one has changes of its own. */
async function refresh() {
  const user = account.user;
  if (!user || !account.synced) return;
  const before = currentSave();
  const { data } = await (await backend()).from("saves").select("data").eq("user_id", user).maybeSingle();
  const there = readSave(data?.data ?? null);
  if (there && account.user === user && account.synced && currentSave() === before && JSON.stringify(there) !== JSON.stringify(before)) showAccountSave(user, there, changed);
}

let opening = "";
async function open(session: Session) {
  const user = session.user.id;
  if (account.user === user || opening === user) return;
  opening = user;
  try {
    const db = await backend();
    const [profile, saved] = await Promise.all([
      db.from("profiles").select("name, wins, losses").eq("id", user).maybeSingle(),
      db.from("saves").select("data").eq("user_id", user).maybeSingle(),
    ]);
    if (opening !== user) return;
    const here = accountSave(user);
    const there = readSave(saved.data?.data ?? null);
    // Without an answer from the server, or with changes it has not seen, this device's copy counts.
    // A new account starts with the guest progress already on this device.
    const mine = saved.error || unsent.get(user) ? here ?? there : there ?? here;
    const save = mine ?? currentSave();
    set({ status: "in", user, email: session.user.email ?? "", name: profile.data?.name ?? "Player", wins: profile.data?.wins ?? 0, losses: profile.data?.losses ?? 0, synced: true });
    showAccountSave(user, save, changed);
    if (!saved.error && (save !== there)) void send();
  } finally {
    opening = "";
  }
}
function close() {
  clearTimeout(timer);
  opening = "";
  if (account.user) showGuestSave();
  set({ ...GUEST });
}

let begun = false;
async function begin() {
  if (begun) return;
  begun = true;
  try {
    const db = await backend();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void refresh();
      else if (!account.synced) void send();
    });
    db.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") set({ recovering: true });
      // Supabase asks that its own calls are not made inside this callback.
      setTimeout(() => { if (session) void open(session); else close(); }, 0);
    });
  } catch {
    client = null;
    begun = false;
    set({ status: "guest" });
  }
}

export function useAccount(): Account {
  useEffect(() => { void begin(); }, []);
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => account, () => LOADING);
}

export async function refreshRecord() {
  const db = await backend();
  const { data } = await db.from("profiles").select("wins, losses").eq("id", account.user).maybeSingle();
  if (data) set(data);
}

const WORDS: Record<string, string> = {
  invalid_credentials: "That email and password do not match an account.",
  email_not_confirmed: "Confirm your email first. Open the link that we sent you.",
  weak_password: "Use a password with at least 8 characters.",
  over_email_send_rate_limit: "Too many emails were sent. Wait a few minutes, then try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
  email_address_invalid: "That email address cannot be used. Check it for a typing mistake.",
  email_address_not_authorized: "Accounts are not open yet. Please try again later.",
  same_password: "Choose a password that differs from your old one.",
};
function check(error: { code?: string; message: string } | null) {
  if (error && /^Error sending/.test(error.message)) throw new Error("We could not send the email just now. Please try again later.");
  if (error) throw new Error(WORDS[error.code ?? ""] ?? error.message);
}
const home = () => `${location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/account/`;

/** Returns true when the player still has to confirm their email. */
export async function signUp(name: string, email: string, password: string): Promise<boolean> {
  const { data, error } = await (await backend()).auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: home() } });
  check(error);
  return data.session === null;
}
/** Asks which ways to sign in are switched on, so the page never offers one that would fail. */
export async function googleReady(): Promise<boolean> {
  try {
    const r = await fetch(`${BACKEND_URL}/auth/v1/settings`, { headers: { apikey: BACKEND_KEY } });
    return ((await r.json()) as { external?: { google?: boolean } }).external?.google === true;
  } catch { return false; }
}
/** Leaves for Google, which sends the player back to the account page. */
export async function signInWithGoogle() {
  check((await (await backend()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: home(), queryParams: { prompt: "select_account" } } })).error);
}
export async function rename(name: string) {
  const { error } = await (await backend()).from("profiles").update({ name }).eq("id", account.user);
  if (error) throw new Error("Your name could not be saved. Use 2 to 20 characters and try again.");
  set({ name });
}
export async function signIn(email: string, password: string) {
  check((await (await backend()).auth.signInWithPassword({ email, password })).error);
}
export async function sendReset(email: string) {
  check((await (await backend()).auth.resetPasswordForEmail(email, { redirectTo: home() })).error);
}
export async function setPassword(password: string) {
  check((await (await backend()).auth.updateUser({ password })).error);
  set({ recovering: false });
}
export async function signOut() {
  if (!account.synced && !(await send())) throw new Error("Your latest progress has not been saved yet. Check your connection, then try again.");
  await (await backend()).auth.signOut({ scope: "local" });
}
export async function deleteAccount() {
  const user = account.user;
  const db = await backend();
  const { error } = await db.functions.invoke("duel", { body: { do: "delete-account" } });
  if (error) throw new Error("Your account could not be deleted. Check your connection, then try again.");
  await db.auth.signOut({ scope: "local" });
  forgetAccountSave(user);
  unsent.set(user, false);
}
