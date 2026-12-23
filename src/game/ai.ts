import { card } from "./cards";
import { attackOf, attackTargets, canPlay, other, step, targetsFor } from "./engine";
import type { GameState, Move, Player, Side, Unit } from "./types";

export type Level = "student" | "resident" | "professor";

function unitValue(state: GameState, u: Unit, side: Side): number {
  const atk = attackOf(state, u, side);
  let v = 1 + atk * 1.1 + u.hp * 0.8;
  if (u.kw.includes("guard")) v += 0.6;
  if (u.kw.includes("shield")) v += 1.2;
  if (u.kw.includes("toxic")) v += 2;
  if (u.kw.includes("drain")) v += atk * 0.4;
  if (u.kw.includes("regen")) v += 0.8;
  if (u.kw.includes("resistant")) v += 0.6;
  if (u.stunned) v -= atk * 0.7;
  return v;
}

function side_(state: GameState, side: Side): number {
  const p: Player = state.players[side];
  const board = p.board.reduce((s, u) => s + unitValue(state, u, side), 0);
  const ills = p.conditions.reduce((s, c) => s + c.turns * (c.dmg * 0.8 + c.tire * 1.3 + c.weak * Math.max(1, p.board.length) * 0.7), 0);
  const danger = p.hp < 12 ? (12 - p.hp) * 0.7 : 0;
  return board + p.hp * 0.55 - danger + p.hand.length * 1.3 + p.maxEnergy * 1.2 + p.energy * 0.05 - ills;
}

export function evaluate(state: GameState, me: Side): number {
  if (state.winner !== null) return state.winner === me ? 1e6 : -1e6;
  return side_(state, me) - side_(state, other(me));
}

export function legalMoves(state: GameState): Move[] {
  const side = state.turn;
  const p = state.players[side];
  const moves: Move[] = [];
  const seen = new Set<string>();
  for (const h of p.hand) {
    if (seen.has(h.card) || !canPlay(state, side, h.uid)) continue;
    seen.add(h.card);
    const targets = targetsFor(state, side, card(h.card));
    if (targets?.length) for (const target of targets) moves.push({ type: "play", uid: h.uid, target });
    else moves.push({ type: "play", uid: h.uid });
  }
  for (const u of p.board) for (const target of attackTargets(state, side, u.uid)) moves.push({ type: "attack", uid: u.uid, target });
  return moves;
}

/** Picks the best single move by looking one step ahead; ends the turn when nothing helps. */
export function chooseMove(state: GameState, level: Level, rand: () => number = Math.random): Move {
  const me = state.turn;
  const noise = { student: 11, resident: 2, professor: 0 }[level];
  const base = evaluate(state, me);
  let best: Move = { type: "end" };
  let bestScore = base + 0.01;
  for (const move of legalMoves(state)) {
    const next = step(state, move);
    let score = evaluate(next, me);
    // Attacking the opponent directly is worth more once the board is under control.
    if (move.type === "attack" && typeof move.target === "string") score += 0.4;
    if (score < 1e5) score += (rand() - 0.5) * noise;
    if (score > bestScore) { bestScore = score; best = move; }
  }
  return best;
}
