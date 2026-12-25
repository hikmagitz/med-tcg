import { CARDS } from "./cards";
import type { Card, Rarity, SubjectId } from "./types";

export const PACK_SIZE = 5;
export const PACK_PRICE = 100;
export const CRAFT_PRICE: Record<Rarity, number> = { common: 40, uncommon: 80, rare: 160, epic: 350, legendary: 800 };
/** Credits paid when a pack holds a card you already have enough copies of. */
export const SPARE_VALUE: Record<Rarity, number> = { common: 5, uncommon: 10, rare: 25, epic: 80, legendary: 250 };

/** The player's own calendar day, such as "2026-12-25". Later days sort after earlier ones. */
export function dayOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export type PackOffer = "daily" | "free" | "credits";
/** How the next pack is paid for: today's free pack first, then other free packs, then credits. Null means it cannot be. */
export function packOffer(s: { dailyPack: string; freePacks: number; credits: number }, today: string): PackOffer | null {
  if (today > s.dailyPack) return "daily";
  if (s.freePacks > 0) return "free";
  return s.credits >= PACK_PRICE ? "credits" : null;
}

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
