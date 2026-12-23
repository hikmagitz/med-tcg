"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Reply, Request } from "@/server/handler";
import type { DuelView } from "@/server/match";
import { backend } from "./account";

export type Online =
  | { at: "loading" } | { at: "idle" }
  | { at: "waiting"; code: string | null }
  | { at: "duel"; view: DuelView; /** The deadline by this device's clock. */ due: number };

const CHECK_WAITING = 4000;
const CHECK_DUEL = 8000;

async function call(body: Request): Promise<Reply> {
  const { data, error } = await (await backend()).functions.invoke("duel", { body });
  if (!error) return data as Reply;
  const told = error.context instanceof Response ? ((await error.context.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
  throw new Error(told ?? "The game server cannot be reached. Check your connection.");
}

/** Keeps one player's online duel up to date: pushed changes first, with a regular check in case one is missed. */
export function useOnline(user: string) {
  const [online, setOnline] = useState<Online>({ at: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const working = useRef(false);

  const show = useCallback((view: DuelView) => setOnline((old) => {
    if (old.at === "duel" && old.view.duel === view.duel && old.view.version >= view.version) return old;
    // A finished duel can still arrive after the player has moved on.
    if (old.at !== "duel" && view.state.winner !== null) return old;
    return { at: "duel", view, due: Date.now() + view.deadline - view.now };
  }), []);
  const take = useCallback((r: Reply) => {
    if ("view" in r) show(r.view);
    else setOnline((old) => (old.at === "duel" ? old : "waiting" in r ? { at: "waiting", code: r.waiting.code } : { at: "idle" }));
  }, [show]);

  const send = useCallback(async (body: Request): Promise<boolean> => {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setError("");
    try { take(await call(body)); return true; }
    catch (e) { setError((e as Error).message); return false; }
    finally { working.current = false; setBusy(false); }
  }, [take]);

  /** Asks the server quietly; the next check covers a failure. */
  const look = useCallback(async () => {
    if (working.current) return;
    try { take(await call({ do: "current" })); setError(""); }
    catch (e) { setOnline((old) => (old.at === "loading" ? { at: "idle" } : old)); setError((e as Error).message); }
  }, [take]);

  useEffect(() => {
    void look();
    let stop = () => {};
    let gone = false;
    void backend().then(async (db) => {
      await db.realtime.setAuth();
      if (gone) return;
      const channel = db.channel(`duels-${user}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "duel_views", filter: `player=eq.${user}` }, (p) => { if ("view" in p.new) show(p.new.view as DuelView); })
        .subscribe();
      stop = () => void db.removeChannel(channel);
    });
    return () => { gone = true; stop(); };
  }, [user, look, show]);

  const duel = online.at === "duel" ? online.view.duel : null;
  const over = online.at === "duel" && online.view.state.winner !== null;
  const due = online.at === "duel" ? online.due : 0;
  useEffect(() => {
    if (online.at !== "waiting") return;
    const t = setInterval(() => void look(), CHECK_WAITING);
    return () => clearInterval(t);
  }, [online.at, look]);
  useEffect(() => {
    if (!duel || over) return;
    // Reading the view is a plain table read. Only the server can act on a deadline, so it is asked just after one.
    const t = setInterval(async () => {
      const { data } = await (await backend()).from("duel_views").select("view").eq("duel", duel).maybeSingle();
      if (data) show(data.view as DuelView);
    }, CHECK_DUEL);
    const ask = () => { void look(); late = setTimeout(ask, 5000); };
    let late = setTimeout(ask, Math.max(0, due - Date.now()) + 800);
    return () => { clearInterval(t); clearTimeout(late); };
  }, [duel, over, due, look, show]);

  const close = useCallback(() => setOnline({ at: "idle" }), []);
  return { online, busy, error, send, close };
}
