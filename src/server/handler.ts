/** Everything the "duel" Edge Function does. `db` is a client that bypasses row security, so every query names the player. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { deckProblems } from "../game/decks";
import type { Move, Side } from "../game/types";
import { act, moveFrom, RuleError, settle, startMatch, viewFor, type DuelAction, type DuelView, type Match } from "./match";

export type Request =
  | DuelAction
  | { do: "current" } | { do: "cancel" } | { do: "delete-account" }
  | { do: "queue" | "invite"; deck: string[] }
  | { do: "join"; code: string; deck: string[] };
export type Reply = { view: DuelView } | { waiting: { code: string | null } } | { idle: true };

interface Row { id: string; code: string | null; status: string; p0: string; p1: string | null; deck0: string[]; match: Match | null; version: number; created_at: string }

/** A waiting player checks in every few seconds; after this long they are gone. */
const WAITING_MS = 15_000;
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const seed = () => crypto.getRandomValues(new Int32Array(1))[0];
const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => LETTERS[n % LETTERS.length]).join("");

function fail(error: { message: string } | null) { if (error) throw new Error(error.message); }
function readDeck(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 60 || !value.every((x) => typeof x === "string")) throw new RuleError("That deck cannot be read.");
  const problems = deckProblems(value);
  if (problems.length) throw new RuleError(problems[0]);
  return value;
}
function readMove(value: unknown): Move {
  const m = (value ?? {}) as Record<string, unknown>;
  const targetOk = m.target === undefined || typeof m.target === "number" || m.target === "hero0" || m.target === "hero1";
  if (m.type === "end") return { type: "end" };
  if ((m.type === "play" || m.type === "attack") && typeof m.uid === "number" && targetOk) return { type: m.type, uid: m.uid, target: m.target } as Move;
  throw new RuleError("That move cannot be read.");
}

export async function handle(db: SupabaseClient, me: string, req: Request): Promise<Reply> {
  const duels = () => db.from("duels");

  async function open(): Promise<Row | null> {
    const { data, error } = await duels().select("*").or(`p0.eq.${me},p1.eq.${me}`).neq("status", "done").order("status").limit(1);
    fail(error);
    return (data?.[0] as Row | undefined) ?? null;
  }
  async function nameOf(id: string): Promise<string> {
    const { data, error } = await db.from("profiles").select("name").eq("id", id).single();
    fail(error);
    return data!.name;
  }
  async function commit(row: Row, match: Match, guest: string | null): Promise<boolean> {
    const now = Date.now(), v = row.version + 1;
    const { data, error } = await db.rpc("commit_duel", {
      p_id: row.id, p_version: row.version, p_from: row.status, p_guest: guest, p_match: match,
      p_view0: viewFor(match, 0, row.id, v, now), p_view1: viewFor(match, 1, row.id, v, now), p_winner: match.game.winner,
    });
    fail(error);
    return data === true;
  }
  async function start(row: Row, deck: string[]): Promise<Reply | null> {
    const match = startMatch([row.deck0, deck], [await nameOf(row.p0), await nameOf(me)], seed(), Date.now());
    return (await commit(row, match, me)) ? { view: viewFor(match, 1, row.id, row.version + 1, Date.now()) } : null;
  }
  async function dropWaiting(): Promise<boolean> {
    const { data, error } = await duels().delete().eq("p0", me).eq("status", "waiting").select("id");
    fail(error);
    return !!data?.length;
  }
  async function host(deck: string[], code: string | null): Promise<Reply> {
    const { error } = await duels().insert({ p0: me, deck0: deck, code });
    if (error?.code === "23505") return current();
    fail(error);
    return { waiting: { code } };
  }
  async function rivals(before?: string): Promise<Row[]> {
    let q = duels().select("*").eq("status", "waiting").is("code", null).neq("p0", me).gt("seen_at", new Date(Date.now() - WAITING_MS).toISOString());
    if (before) q = q.lt("created_at", before);
    const { data, error } = await q.order("created_at").limit(5);
    fail(error);
    return (data ?? []) as Row[];
  }

  /** The player's open duel, with any missed deadline applied. */
  async function current(): Promise<Reply> {
    const row = await open();
    if (!row) return { idle: true };
    if (row.status === "waiting") {
      if (row.code === null) {
        // Two players can start waiting at the same moment. The later one joins the earlier.
        const [first] = await rivals(row.created_at);
        if (first && (await dropWaiting())) return (await start(first, row.deck0)) ?? host(row.deck0, null);
      }
      fail((await duels().update({ seen_at: new Date().toISOString() }).eq("id", row.id)).error);
      return { waiting: { code: row.code } };
    }
    return play(row, (m) => m);
  }

  async function play(first: Row, change: (m: Match, side: Side, now: number) => Match): Promise<Reply> {
    let row = first;
    for (let attempt = 0; attempt < 4; attempt++) {
      const side: Side = row.p0 === me ? 0 : 1;
      const now = Date.now();
      const settled = settle(row.match!, now);
      const late = settled !== row.match;
      // A deadline that passed is stored first; the player's own action is then judged on the new state.
      const next = late ? settled : change(settled, side, now);
      if (next === row.match) return { view: viewFor(next, side, row.id, row.version, now) };
      const stored = await commit(row, next, null);
      if (stored && (!late || next.game.winner !== null)) return { view: viewFor(next, side, row.id, row.version + 1, now) };
      const { data, error } = await duels().select("*").eq("id", row.id).single();
      fail(error);
      row = data as Row;
      if (row.status === "done") return { view: viewFor(row.match!, side, row.id, row.version, Date.now()) };
    }
    throw new RuleError("The duel is busy. Try again.");
  }

  switch (req.do) {
    case "current": return current();
    case "cancel": await dropWaiting(); return current();
    case "delete-account": fail((await db.auth.admin.deleteUser(me)).error); return { idle: true };
    case "queue": case "invite": case "join": {
      const deck = readDeck(req.deck);
      const code = req.do === "join" ? String(req.code).toUpperCase().replace(/[^A-Z0-9]/g, "") : null;
      let target: Row | null = null;
      if (code !== null) {
        const { data, error } = await duels().select("*").eq("code", code).eq("status", "waiting").maybeSingle();
        fail(error);
        target = data as Row | null;
        if (!target) throw new RuleError("No open invitation has that code. Ask your friend for a new one.");
        if (target.p0 === me) throw new RuleError("That is your own code. Send it to a friend.");
      }
      const mine = await open();
      if (mine?.status === "playing") return current();
      await dropWaiting();
      if (target) {
        const begun = await start(target, deck);
        if (!begun) throw new RuleError("Someone else has just joined that duel.");
        return begun;
      }
      if (req.do === "invite") return host(deck, newCode());
      for (const row of await rivals()) { const begun = await start(row, deck); if (begun) return begun; }
      return host(deck, null);
    }
    case "keep": case "swap": case "ask": case "leave": case "answer": case "move": {
      const row = await open();
      if (row?.status !== "playing") throw new RuleError("This duel is over.");
      return play(row, (m, side, now) => {
        const a: DuelAction = req.do === "move" ? { do: "move", move: moveFrom(side, readMove(req.move)) }
          : req.do === "answer" ? { do: "answer", pick: String(req.pick) } : { do: req.do };
        return act(m, side, a, now, Math.random);
      });
    }
    default: throw new RuleError("Unknown request.");
  }
}
export { RuleError };
