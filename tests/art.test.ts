import { expect, it } from "vitest";
import { ART_NAMES, drawCard } from "../src/game/art";
import { CARDS } from "../src/game/cards";

it("draws a different, valid picture for every card", () => {
  const seen = new Set<string>();
  for (const c of CARDS) {
    expect(ART_NAMES, c.name).toContain(c.art);
    const svg = drawCard(c);
    expect(svg, c.name).not.toMatch(/NaN|undefined/);
    expect(drawCard(c)).toBe(svg);
    seen.add(svg);
  }
  expect(seen.size).toBe(1000);
});
