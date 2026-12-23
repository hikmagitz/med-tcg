import data from "../data/cards.json";
import type { Card, Effect, Keyword, Rarity, SubjectId } from "./types";

export const CARDS = data.cards as unknown as Card[];
export const SUBJECTS = data.subjects as { id: SubjectId; name: string }[];

const byId = new Map(CARDS.map((c) => [c.id, c]));
export function card(id: string): Card {
  const found = byId.get(id);
  if (!found) throw new Error(`Unknown card ${id}`);
  return found;
}
export const hasCard = (id: string) => byId.has(id);
export const subjectName = (id: SubjectId) => SUBJECTS.find((s) => s.id === id)!.name;

export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];
/** Copies of one card allowed in a deck. */
export const copyLimit = (c: Card) => (c.rarity === "legendary" ? 1 : 2);

export const KEYWORD_TEXT: Record<Keyword, string> = {
  guard: "Enemies must attack this first.",
  rapid: "Can attack on the turn it is played.",
  shield: "Ignores the first damage it takes.",
  toxic: "Destroys any unit it damages.",
  drain: "Damage it deals also heals you.",
  regen: "Heals fully at the start of your turn.",
  resistant: "Enemy cards cannot target it.",
};
export const keywordName = (k: Keyword) => (k === "regen" ? "Regenerate" : k[0].toUpperCase() + k.slice(1));

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function effectText(e: Effect): string {
  switch (e.do) {
    case "damage": return `Deal ${e.n} damage to an enemy.`;
    case "hit": return `Deal ${e.n} damage to your opponent.`;
    case "sweep": return `Deal ${e.n} damage to all enemy units.`;
    case "heal": return `Restore ${e.n} vitality.`;
    case "draw": return `Draw ${plural(e.n!, "card")}.`;
    case "energy": return `Gain ${e.n} ATP this turn.`;
    case "grow": return `Raise your maximum ATP by ${e.n}.`;
    case "buff": return `Give a friendly unit +${e.atk}/+${e.hp}.`;
    case "grant": return `It also gains ${keywordName(e.kw!)}.`;
    case "rally": return `Give your units +${e.atk}/+${e.hp}.`;
    case "destroy": return e.max! >= 99 ? "Destroy an enemy unit." : `Destroy an enemy unit with ${e.max} attack or less.`;
    case "stun": return "Stun an enemy unit.";
    case "stunAll": return "Stun all enemy units.";
    case "cleanse": return "Cure all your conditions.";
    case "weaken": return `Give an enemy unit -${e.atk}/-${e.hp}.`;
  }
}

export function rulesText(c: Card): string {
  const parts: string[] = [];
  if (c.kw?.length) parts.push(c.kw.map(keywordName).join(", ") + ".");
  const play = c.fx?.filter((e) => e.on === "play") ?? [];
  const death = c.fx?.filter((e) => e.on === "death") ?? [];
  if (play.length) parts.push((c.type === "unit" ? "On play: " : "") + play.map(effectText).join(" "));
  if (death.length) parts.push("When destroyed: " + death.map(effectText).join(" "));
  if (c.cond) {
    const { dmg, tire, weak, turns } = c.cond;
    const what = [
      dmg && `takes ${dmg} damage`,
      tire && `has ${tire} less ATP`,
      weak && `has units with -${weak} attack`,
    ].filter(Boolean);
    parts.push(`Your opponent ${what.join(" and ")} for ${plural(turns, "turn")}.`);
  }
  return parts.join(" ");
}
