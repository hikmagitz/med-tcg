import { describe, expect, it } from "vitest";
import { chooseMove } from "../src/game/ai";
import { STARTERS } from "../src/game/decks";
import type { Side } from "../src/game/types";
import { act, moveFrom, OPENING_MS, settle, startMatch, TURN_MS, viewFor, type Match } from "../src/server/match";

const start = (seed = 4) => startMatch([STARTERS[0].cards, STARTERS[1].cards], ["Ada", "Ben"], seed, 0);
const begun = (seed = 4) => { let m = start(seed); for (const s of [0, 1] as Side[]) m = act(m, s, { do: "keep" }, 10, Math.random); return m; };
const off = (m: Match): Side => (m.game.turn === 0 ? 1 : 0);

describe("online duels", () => {
  it("hides the other hand, both decks and the seed", () => {
    const m = start();
    for (const side of [0, 1] as Side[]) {
      const v = viewFor(m, side, "d", 1, 0);
      expect(v.state.players[0].hand).toEqual(m.game.players[side].hand);
      expect(v.state.players[1].hand.every((h) => h.card === "")).toBe(true);
      expect(v.state.players.flatMap((p) => p.deck).every((c) => c === "")).toBe(true);
      expect(v.state.seed).toBe(0);
    }
  });
  it("lets each side go first, depending on the seed", () => expect([start(4).game.turn, start(5).game.turn]).toEqual([0, 1]));
  it("allows one hand swap and waits for both players", () => {
    let m = act(start(), 0, { do: "swap" }, 0, Math.random);
    expect(() => act(m, 0, { do: "swap" }, 0, Math.random)).toThrow();
    m = act(m, 0, { do: "keep" }, 0, Math.random);
    expect(m.opening).not.toBeNull();
    expect(act(m, 1, { do: "keep" }, 0, Math.random).opening).toBeNull();
  });
  it("refuses moves out of turn", () => { const m = begun(); expect(() => act(m, off(m), { do: "move", move: { type: "end" } }, 20, Math.random)).toThrow("not your turn"); });
  it("gives one question a turn, and ATP only for the right answer", () => {
    const m = begun(), s = m.game.turn, q = act(m, s, { do: "ask" }, 20, Math.random);
    expect(() => act(q, s, { do: "ask" }, 20, Math.random)).toThrow();
    expect(viewFor(q, off(q), "d", 1, 0).question).toBeNull();
    const energy = m.game.players[s].energy;
    expect(act(q, s, { do: "answer", pick: q.question!.answer }, 20, Math.random).game.players[s].energy).toBe(energy + 1);
    const wrong = act(q, s, { do: "answer", pick: q.question!.options.find((o) => o !== q.question!.answer)! }, 20, Math.random);
    expect(wrong.game.players[s].energy).toBe(energy);
    expect(() => act(wrong, s, { do: "answer", pick: q.question!.answer }, 20, Math.random)).toThrow();
  });
  it("passes a late turn, then ends the duel after two in a row", () => {
    const m = begun(), s = m.game.turn;
    expect(settle(m, m.deadline - 1)).toBe(m);
    const one = settle(m, m.deadline + 1);
    expect(one.game.turn).toBe(off(m));
    const back = act(one, off(m), { do: "move", move: { type: "end" } }, one.deadline - 5, Math.random);
    expect(settle(back, back.deadline + 1).game.winner).toBe(off(m));
    expect(act(back, s, { do: "move", move: { type: "end" } }, 0, Math.random).misses[s]).toBe(0);
  });
  it("starts without a player who never chose a hand, and ends an abandoned duel", () => {
    expect(settle(start(), OPENING_MS + 1).opening).toBeNull();
    const m = begun();
    expect(settle(m, m.deadline + 10 * TURN_MS)).toMatchObject({ ended: "time", game: { winner: off(m) } });
  });
  it("plays whole duels through each player's own view", () => {
    for (let seed = 1; seed <= 6; seed++) {
      let m = begun(seed);
      for (let i = 0; i < 3000 && m.game.winner === null; i++) {
        const s = m.game.turn, v = viewFor(m, s, "d", 1, 0);
        expect(v.state.turn).toBe(0);
        // The computer player reads side 1, so it is shown the mirrored table.
        const mirrored = { ...v.state, turn: 1 as Side, players: [v.state.players[1], v.state.players[0]] as typeof v.state.players };
        m = act(m, s, { do: "move", move: moveFrom(s, moveFrom(1, chooseMove(mirrored, "student"))) }, 0, Math.random);
      }
      expect(m.game.winner).not.toBeNull();
      expect([0, 1].map((s) => viewFor(m, s as Side, "d", 1, 0).state.winner).sort()).toEqual([0, 1]);
    }
  });
});
