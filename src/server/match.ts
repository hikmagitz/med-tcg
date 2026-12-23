/** The rules of an online duel around the game engine: both openings, the clock, questions, and what each player may see. */
import { card } from "../game/cards";
import { grantEnergy, newGame, other, redraw, step } from "../game/engine";
import { makeQuestion } from "../game/quiz";
import type { GameEvent, GameState, Move, Player, Side, SubjectId, Target } from "../game/types";

export const TURN_MS = 90_000;
export const OPENING_MS = 60_000;
/** After this long past a deadline the duel counts as abandoned. */
const ABANDONED_MS = 300_000;
const MAX_MISSES = 2;

type Pair<T> = [T, T];
export interface Asked { answer: string; options: string[] }
export interface Match {
  game: GameState;
  names: Pair<string>;
  subjects: Pair<SubjectId[]>;
  opening: { ready: Pair<boolean>; swapped: Pair<boolean> } | null;
  deadline: number;
  misses: Pair<number>;
  askedRound: number;
  question: Asked | null;
  ended: "left" | "time" | null;
}
/** One player's view: they are always side 0, and the other hand and both decks are blank. */
export interface DuelView {
  duel: string;
  version: number;
  foe: string;
  state: GameState;
  opening: { ready: boolean; swapped: boolean } | null;
  deadline: number;
  now: number;
  asked: boolean;
  question: Asked | null;
  ended: Match["ended"];
}
export type DuelAction =
  | { do: "keep" } | { do: "swap" } | { do: "ask" } | { do: "leave" }
  | { do: "answer"; pick: string }
  | { do: "move"; move: Move };

export class RuleError extends Error {}

const subjectsOf = (deck: string[]) => [...new Set(deck.map((id) => card(id).subject))];

export function startMatch(decks: Pair<string[]>, names: Pair<string>, seed: number, now: number): Match {
  return {
    game: newGame(decks[0], decks[1], seed, (seed & 1) as Side), names, subjects: [subjectsOf(decks[0]), subjectsOf(decks[1])],
    opening: { ready: [false, false], swapped: [false, false] }, deadline: now + OPENING_MS, misses: [0, 0],
    askedRound: 0, question: null, ended: null,
  };
}

function nextTurn(m: Match, now: number) {
  m.question = null;
  m.deadline = now + TURN_MS;
}
function finish(m: Match, winner: Side, why: Match["ended"]) {
  m.game.winner = winner;
  m.ended = why;
}

/** Applies a deadline that has passed. Returns the same object when nothing was due. */
export function settle(prev: Match, now: number): Match {
  if (prev.game.winner !== null || now < prev.deadline) return prev;
  const m = structuredClone(prev);
  m.game.events = [];
  if (now > m.deadline + ABANDONED_MS) {
    const idle = m.opening && m.opening.ready[0] !== m.opening.ready[1] ? (m.opening.ready[0] ? 1 : 0) : m.game.turn;
    finish(m, other(idle), "time");
  } else if (m.opening) {
    m.opening = null;
    nextTurn(m, now);
  } else {
    const side = m.game.turn;
    m.misses[side] += 1;
    if (m.misses[side] >= MAX_MISSES) finish(m, other(side), "time");
    else { m.game = step(m.game, { type: "end" }); nextTurn(m, now); }
  }
  return m;
}

export function act(prev: Match, side: Side, a: DuelAction, now: number, rand: () => number): Match {
  if (prev.game.winner !== null) throw new RuleError("This duel is over.");
  const m = structuredClone(prev);
  m.game.events = [];
  if (a.do === "leave") { finish(m, other(side), "left"); return m; }

  if (a.do === "keep" || a.do === "swap") {
    if (!m.opening || m.opening.ready[side]) throw new RuleError("Your opening hand is already set.");
    if (a.do === "swap") {
      if (m.opening.swapped[side]) throw new RuleError("You can swap your hand once.");
      m.opening.swapped[side] = true;
      m.game = redraw(m.game, side);
      return m;
    }
    m.opening.ready[side] = true;
    if (m.opening.ready[other(side)]) { m.opening = null; nextTurn(m, now); }
    return m;
  }

  if (m.opening) throw new RuleError("The duel has not started yet.");
  if (m.game.turn !== side) throw new RuleError("It is not your turn.");
  m.misses[side] = 0;
  if (a.do === "ask") {
    if (m.askedRound === m.game.round) throw new RuleError("You already had a question this turn.");
    const q = makeQuestion(m.subjects[side], rand);
    m.askedRound = m.game.round;
    m.question = { answer: q.answer.id, options: q.options.map((c) => c.id) };
  } else if (a.do === "answer") {
    if (!m.question) throw new RuleError("There is no question to answer.");
    if (a.pick === m.question.answer) m.game = grantEnergy(m.game, side, 1);
    m.question = null;
  } else {
    try { m.game = step(m.game, a.move); }
    catch (e) { throw new RuleError(e instanceof Error ? e.message : "That move is not allowed."); }
    if (a.move.type === "end") nextTurn(m, now);
  }
  return m;
}

const swapTarget = (t: Target): Target => (t === "hero0" ? "hero1" : t === "hero1" ? "hero0" : t);
/** Moves arrive with the sender as side 0. */
export function moveFrom(side: Side, move: Move): Move {
  if (side === 0 || move.type === "end" || move.target === undefined) return move;
  return { ...move, target: swapTarget(move.target) } as Move;
}

function flipEvent(e: GameEvent): GameEvent {
  if (e.kind === "damage" || e.kind === "heal") return { ...e, target: swapTarget(e.target) };
  if (e.kind === "attack") return { ...e, side: other(e.side), target: swapTarget(e.target) };
  return { ...e, side: other(e.side) };
}

export function viewFor(m: Match, side: Side, duel: string, version: number, now: number): DuelView {
  const g = m.game;
  const hideDeck = (p: Player): Player => ({ ...p, deck: p.deck.map(() => "") });
  const mine = hideDeck(g.players[side]);
  const foe = hideDeck(g.players[other(side)]);
  const seen = (s: Side) => (side === 0 ? s : other(s));
  return {
    duel, version, foe: m.names[other(side)],
    state: {
      ...g, seed: 0, turn: seen(g.turn), winner: g.winner === null ? null : seen(g.winner),
      players: [mine, { ...foe, hand: foe.hand.map((h) => ({ uid: h.uid, card: "" })) }],
      events: side === 0 ? g.events : g.events.map(flipEvent),
    },
    opening: m.opening && { ready: m.opening.ready[side], swapped: m.opening.swapped[side] },
    deadline: m.deadline, now, asked: g.turn === side && m.askedRound === g.round,
    question: g.turn === side ? m.question : null, ended: m.ended,
  };
}
