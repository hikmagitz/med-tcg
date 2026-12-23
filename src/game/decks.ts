import { CARDS, card, copyLimit, hasCard, SUBJECTS } from "./cards";
import { DECK_SIZE } from "./engine";
import type { Card, SubjectId } from "./types";

export const MAX_SUBJECTS = 2;

/** How many cards of each cost a balanced deck holds (index 0 is cost 1). */
const CURVE = [6, 8, 7, 5, 4];

function pick(pool: Card[], own: (id: string) => number): string[] {
  const deck: string[] = [];
  const count = (id: string) => deck.filter((x) => x === id).length;
  const mix = { unit: 0, action: 0, condition: 0 };
  const cap = { unit: 22, action: 7, condition: 3 };
  const take = (cost: (n: number) => boolean, want: number, strict: boolean) => {
    let left = want;
    for (let copy = 1; copy <= 2 && left > 0; copy++) {
      for (const c of pool) {
        if (left <= 0) break;
        if (!cost(c.cost) || count(c.id) >= Math.min(copy, copyLimit(c), own(c.id))) continue;
        if (strict && mix[c.type] >= cap[c.type]) continue;
        deck.push(c.id); mix[c.type] += 1; left -= 1;
      }
    }
  };
  CURVE.forEach((n, i) => take(i === 4 ? (c) => c >= 5 : (c) => c === i + 1, n, true));
  take(() => true, DECK_SIZE - deck.length, true);
  take(() => true, DECK_SIZE - deck.length, false);
  return deck;
}

const scramble = (id: string) => [...id].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 7);

/** Chosen by simulation so that the eight starter decks win about equally often (see tests/engine.test.ts). */
export const STARTER_MIX: Record<SubjectId, number> = { anat: 0, hist: 0, bioc: 1, gene: 3, phys: 2, micr: 2, neur: 3, clin: 4 };

export function starterCards(subject: SubjectId, mix: number): string[] {
  const own = CARDS.filter((c) => c.subject === subject);
  const pool = own.filter((c) => c.rarity !== "epic" && c.rarity !== "legendary")
    .sort((a, b) => scramble(mix + a.id) - scramble(mix + b.id));
  return pick([...own.filter((c) => c.rarity === "legendary").slice(0, 1), ...pool], () => 1);
}

/** Eight ready-made decks, one for each subject. New players own all of these cards. */
export const STARTERS: { id: string; name: string; subject: SubjectId; cards: string[] }[] = SUBJECTS.map((s) => ({
  id: `starter-${s.id}`, name: `${s.name} starter`, subject: s.id, cards: starterCards(s.id, STARTER_MIX[s.id]),
}));

const strength = (c: Card) => ({ common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 })[c.rarity];

export function autoFill(subjects: SubjectId[], own: (id: string) => number): string[] {
  const pool = CARDS.filter((c) => subjects.includes(c.subject) && own(c.id) > 0)
    .sort((a, b) => strength(b) - strength(a) || scramble(a.id) - scramble(b.id));
  return pick(pool, own);
}

export function deckProblems(cards: string[], own?: (id: string) => number): string[] {
  const problems: string[] = [];
  const known = cards.filter(hasCard);
  if (known.length !== DECK_SIZE) problems.push(`A deck needs ${DECK_SIZE} cards; this one has ${known.length}.`);
  const subjects = new Set(known.map((id) => card(id).subject));
  if (subjects.size > MAX_SUBJECTS) problems.push(`Use cards from at most ${MAX_SUBJECTS} subjects.`);
  for (const id of new Set(known)) {
    const n = known.filter((x) => x === id).length;
    if (n > copyLimit(card(id))) problems.push(`Too many copies of ${card(id).name}.`);
    else if (own && n > own(id)) problems.push(`You own only ${own(id)} of ${card(id).name}.`);
  }
  return problems;
}
