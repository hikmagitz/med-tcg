import { describe, expect, it } from "vitest";
import { CARDS, rulesText, SUBJECTS } from "../src/game/cards";
import { deckProblems, STARTERS, autoFill } from "../src/game/decks";
import { openPack, PACK_SIZE } from "../src/game/packs";
import { makeQuestion } from "../src/game/quiz";

describe("card library", () => {
  it("has exactly 1,000 different cards", () => {
    expect(CARDS).toHaveLength(1000);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(1000);
    expect(new Set(CARDS.map((c) => c.name.toLowerCase())).size).toBe(1000);
    expect(new Set(CARDS.map((c) => c.fact.toLowerCase())).size).toBe(1000);
  });
  it("gives every card a fact, a source, rules and sane numbers", () => {
    for (const c of CARDS) {
      expect(c.fact.length, c.name).toBeGreaterThan(15);
      expect(c.source, c.name).toBeTruthy();
      expect(c.cost).toBeGreaterThan(0);
      expect(rulesText(c)).not.toMatch(/undefined|NaN/);
      if (c.type === "unit") { expect(c.hp, c.name).toBeGreaterThan(0); expect(c.atk, c.name).toBeGreaterThanOrEqual(0); }
      if (c.type === "action") expect(c.fx!.length, c.name).toBeGreaterThan(0);
      if (c.type === "condition") expect(c.cond!.turns, c.name).toBeGreaterThan(0);
    }
  });
  it("never prints a card's own name in its clue", () => {
    for (const c of CARDS) expect(c.fact.toLowerCase().includes(c.name.toLowerCase()), c.name).toBe(false);
  });
});

describe("decks, packs and questions", () => {
  it("ships eight legal starter decks", () => {
    expect(STARTERS).toHaveLength(8);
    for (const s of STARTERS) expect(deckProblems(s.cards), s.name).toEqual([]);
  });
  it("auto-fills a legal deck for every pair of subjects", () => {
    for (const a of SUBJECTS) for (const b of SUBJECTS) expect(deckProblems(autoFill([a.id, b.id], () => 2), () => 2)).toEqual([]);
  });
  it("opens packs with five different cards, one rare or better", () => {
    for (let i = 0; i < 300; i++) {
      const pack = openPack(i % 2 ? SUBJECTS[i % 8].id : "all");
      expect(new Set(pack.map((c) => c.id)).size).toBe(PACK_SIZE);
      expect(["rare", "epic", "legendary"]).toContain(pack[4].rarity);
    }
  });
  it("asks questions with four different options including the answer", () => {
    for (let i = 0; i < 500; i++) {
      const q = makeQuestion([SUBJECTS[i % 8].id]);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(4);
      expect(q.options).toContain(q.answer);
    }
  });
});
