import { describe, expect, it } from "vitest";
import { chooseMove, legalMoves, type Level } from "../src/game/ai";
import { CARDS } from "../src/game/cards";
import { STARTERS } from "../src/game/decks";
import { attackTargets, BOARD_LIMIT, canPlay, HAND_LIMIT, newGame, other, redraw, START_HP, step, targetsFor } from "../src/game/engine";
import type { Card, GameState, Keyword, Side, Unit } from "../src/game/types";

const deck = STARTERS[0].cards;
function table(): GameState {
  const s = newGame(deck, STARTERS[1].cards, 1);
  for (const p of s.players) { p.hand = []; p.board = []; p.conditions = []; }
  s.players[0].energy = 10; s.players[0].maxEnergy = 10;
  return s;
}
let uid = 1000;
const unit = (atk: number, hp: number, kw: Keyword[] = []): Unit => ({ uid: ++uid, card: CARDS.find((c) => c.type === "unit" && !c.fx!.length)!.id, atk, hp, max: hp, kw, ready: true, stunned: false });
const find = (test: (c: Card) => boolean) => CARDS.find(test)!;
function give(s: GameState, side: Side, c: Card) { const h = { uid: ++uid, card: c.id }; s.players[side].hand.push(h); return h.uid; }

describe("rules", () => {
  it("deals opening hands and one ATP", () => {
    const s = newGame(deck, deck, 5);
    expect(s.players[0].hand).toHaveLength(4);
    expect(s.players[1].hand).toHaveLength(4);
    expect(s.players[0].energy).toBe(1);
    expect(redraw(s, 0).players[0].deck).toHaveLength(26);
  });
  it("is repeatable for the same seed", () => expect(newGame(deck, deck, 9)).toEqual(newGame(deck, deck, 9)));
  it("does not change the state it is given", () => {
    const s = table(); const before = structuredClone(s); step(s, { type: "end" }); expect(s).toEqual(before);
  });
  it("forces attacks onto Guard units", () => {
    const s = table(); const a = unit(3, 3), g = unit(1, 5, ["guard"]), b = unit(1, 1);
    s.players[0].board = [a]; s.players[1].board = [g, b];
    expect(attackTargets(s, 0, a.uid)).toEqual([g.uid]);
    expect(() => step(s, { type: "attack", uid: a.uid, target: "hero1" })).toThrow();
  });
  it("exchanges damage, and Shield absorbs the first hit", () => {
    const s = table(); const a = unit(3, 3), b = unit(2, 4, ["shield"]);
    s.players[0].board = [a]; s.players[1].board = [b];
    const n = step(s, { type: "attack", uid: a.uid, target: b.uid });
    expect(n.players[1].board[0]).toMatchObject({ hp: 4, kw: [] });
    expect(n.players[0].board[0]).toMatchObject({ hp: 1, ready: false });
  });
  it("lets Toxic destroy and Drain heal", () => {
    const s = table(); const a = unit(1, 5, ["toxic", "drain"]), b = unit(1, 9);
    s.players[0].hp = 20; s.players[0].board = [a]; s.players[1].board = [b];
    const n = step(s, { type: "attack", uid: a.uid, target: b.uid });
    expect(n.players[1].board).toHaveLength(0);
    expect(n.players[0].hp).toBe(21);
  });
  it("stops enemy cards from targeting Resistant units", () => {
    const s = table(); s.players[1].board = [unit(2, 2, ["resistant"])];
    expect(targetsFor(s, 0, find((c) => c.type === "action" && c.fx![0].do === "damage"))).toEqual(["hero1"]);
  });
  it("runs conditions for the stated number of turns and lets a cure remove them", () => {
    const c = find((x) => x.type === "condition" && x.cond!.dmg > 0 && x.cond!.turns === 3 && x.cost <= 10);
    let s = table(); const id = give(s, 0, c);
    s = step(s, { type: "play", uid: id });
    expect(s.players[1].conditions).toHaveLength(1);
    for (let i = 0; i < 8; i++) s = step(s, { type: "end" });
    expect(s.players[1].hp).toBe(START_HP - 3 * c.cond!.dmg);
    expect(s.players[1].conditions).toHaveLength(0);

    let t = table(); t.players[0].conditions = [{ ...c.cond!, card: c.id }]; t.players[0].hp = 10;
    t = step(t, { type: "play", uid: give(t, 0, find((x) => x.type === "action" && x.fx!.some((e) => e.do === "cleanse"))) });
    expect(t.players[0].conditions).toHaveLength(0);
  });
  it("makes a stunned unit miss exactly one turn", () => {
    const s = table(); const b = unit(2, 2); b.stunned = true; s.players[1].board = [b];
    let n = step(s, { type: "end" });
    expect(attackTargets(n, 1, b.uid)).toEqual([]);
    n = step(step(n, { type: "end" }), { type: "end" });
    expect(attackTargets(n, 1, b.uid).length).toBeGreaterThan(0);
  });
  it("refuses cards that cost too much or do not fit", () => {
    const s = table(); const id = give(s, 0, find((c) => c.type === "unit" && c.cost === 3));
    s.players[0].energy = 2; expect(canPlay(s, 0, id)).toBe(false);
    s.players[0].energy = 9; expect(canPlay(s, 0, id)).toBe(true);
    s.players[0].board = Array.from({ length: BOARD_LIMIT }, () => unit(1, 1)); expect(canPlay(s, 0, id)).toBe(false);
  });
  it("hurts players who run out of cards", () => {
    const s = table(); s.players[1].deck = [];
    expect(step(s, { type: "end" }).players[1].hp).toBe(START_HP - 1);
  });
});

describe("every card", () => {
  it("can be played and leaves a valid table", () => {
    for (const c of CARDS) {
      const s = table();
      s.players[0].board = [unit(3, 3)]; s.players[1].board = [unit(1, 6), unit(1, 2)];
      const id = give(s, 0, c);
      expect(canPlay(s, 0, id), c.name).toBe(true);
      const targets = targetsFor(s, 0, c);
      const n = step(s, { type: "play", uid: id, target: targets?.[0] });
      expect(n.players[0].hand.some((h) => h.uid === id), c.name).toBe(false);
      check(n);
    }
  });
});

function check(s: GameState) {
  for (const p of s.players) {
    expect(p.board.length).toBeLessThanOrEqual(BOARD_LIMIT);
    expect(p.hand.length).toBeLessThanOrEqual(HAND_LIMIT);
    expect(p.energy).toBeGreaterThanOrEqual(0);
    for (const u of p.board) { expect(u.hp).toBeGreaterThan(0); expect(u.atk).toBeGreaterThanOrEqual(0); expect(u.hp).toBeLessThanOrEqual(u.max); }
  }
}

function play(a: string[], b: string[], seed: number, la: Level, lb: Level) {
  let s = newGame(a, b, seed, (seed % 2) as Side), x = seed * 7 + 1;
  const rand = () => (x = (x * 16807) % 2147483647) / 2147483647;
  let moves = 0;
  while (s.winner === null) {
    if (++moves > 1500) throw new Error("The match never ended");
    const m = chooseMove(s, s.turn === 0 ? la : lb, rand);
    if (m.type !== "end") expect(legalMoves(s)).toContainEqual(m);
    s = step(s, m); check(s);
  }
  return s;
}

describe("full matches", () => {
  it("always finish, and no starter deck is hopeless or unbeatable", () => {
    const wins = STARTERS.map(() => 0), games = STARTERS.map(() => 0); let rounds = 0, total = 0, first = 0;
    STARTERS.forEach((a, i) => STARTERS.forEach((b, j) => {
      if (i >= j) return;
      for (let k = 0; k < 6; k++) {
        const seed = 100 * i + 10 * j + k, s = play(a.cards, b.cards, seed, "resident", "resident");
        wins[s.winner === 0 ? i : j]++; games[i]++; games[j]++; rounds += s.round; total++; if (s.winner === seed % 2) first++;
      }
    }));
    console.log("average turns per player", (rounds / total / 2).toFixed(1), "first player wins", (first / total).toFixed(2));
    console.log(STARTERS.map((s, i) => `${s.subject} ${(wins[i] / games[i]).toFixed(2)}`).join("  "));
    for (let i = 0; i < 8; i++) { expect(wins[i] / games[i]).toBeGreaterThan(0.2); expect(wins[i] / games[i]).toBeLessThan(0.8); }
  }, 60000);
  it("gets harder with the level", () => {
    let prof = 0;
    for (let k = 0; k < 40; k++) if (play(STARTERS[k % 8].cards, STARTERS[k % 8].cards, k + 1, "professor", "student").winner === 0) prof++;
    console.log("professor beats student", prof, "of 40"); expect(prof).toBeGreaterThan(24);
    expect(other(0)).toBe(1);
  }, 60000);
});
