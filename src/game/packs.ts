import { CARDS } from "./cards";
import type { Card, Rarity, SubjectId } from "./types";

export const PACK_SIZE = 5;
export const PACK_PRICE = 100;
export const CRAFT_PRICE: Record<Rarity, number> = { common: 40, uncommon: 80, rare: 160, epic: 350, legendary: 800 };
/** Credits paid when a pack holds a card you already have enough copies of. */
export const SPARE_VALUE: Record<Rarity, number> = { common: 5, uncommon: 10, rare: 25, epic: 80, legendary: 250 };

function roll(rand: () => number, best: boolean): Rarity {
  const r = rand();
  if (best) return r < 0.08 ? "legendary" : r < 0.3 ? "epic" : "rare";
  return r < 0.01 ? "legendary" : r < 0.05 ? "epic" : r < 0.18 ? "rare" : r < 0.5 ? "uncommon" : "common";
}

/** Five different cards; the last one is always rare or better. */
export function openPack(subject: SubjectId | "all", rand: () => number = Math.random): Card[] {
  const pool = subject === "all" ? CARDS : CARDS.filter((c) => c.subject === subject);
  const out: Card[] = [];
  for (let i = 0; i < PACK_SIZE; i++) {
    const rarity = roll(rand, i === PACK_SIZE - 1);
    const fits = pool.filter((c) => c.rarity === rarity && !out.includes(c));
    out.push(fits[Math.floor(rand() * fits.length)]);
  }
  return out;
}
