"use client";
import { useSyncExternalStore } from "react";
import { hasCard, card, copyLimit } from "@/game/cards";
import { STARTERS } from "@/game/decks";
import { SPARE_VALUE } from "@/game/packs";
import type { Card } from "@/game/types";

export interface SavedDeck { id: string; name: string; cards: string[] }
export interface Save {
  version: 1;
  credits: number;
  freePacks: number;
  owned: Record<string, number>;
  decks: SavedDeck[];
  lastDeck: string;
  wins: number;
  losses: number;
  answered: number;
  correct: number;
  /** Cards whose question was answered wrongly; study mode brings them back. */
  missed: string[];
}

const KEY = "grand-rounds-save";

function fresh(): Save {
  const owned: Record<string, number> = {};
  for (const s of STARTERS) for (const id of new Set(s.cards)) owned[id] = Math.max(owned[id] ?? 0, s.cards.filter((x) => x === id).length);
  return { version: 1, credits: 200, freePacks: 3, owned, decks: [], lastDeck: STARTERS[0].id, wins: 0, losses: 0, answered: 0, correct: 0, missed: [] };
}

const initial = fresh();
let current: Save | null = null;
const listeners = new Set<() => void>();

function load(): Save {
  if (current) return current;
  try {
    const raw = localStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<Save>) : null;
    if (saved?.version === 1) {
      const base = fresh();
      const owned = { ...base.owned };
      for (const [id, n] of Object.entries(saved.owned ?? {})) if (hasCard(id)) owned[id] = Math.max(owned[id] ?? 0, Number(n) || 0);
      current = {
        ...base, ...saved, version: 1, owned,
        decks: (saved.decks ?? []).map((d) => ({ ...d, cards: d.cards.filter(hasCard) })),
        missed: (saved.missed ?? []).filter(hasCard),
      };
      return current;
    }
  } catch {
    // A blocked or damaged store means starting fresh for this visit.
  }
  current = fresh();
  return current;
}

export function update(change: (s: Save) => Save) {
  current = change(load());
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* Progress lasts for this visit only. */ }
  listeners.forEach((l) => l());
}

export function useSave(): Save {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, load, () => initial);
}

/** True once the browser's own save is showing, false in the prerendered page. */
export function useReady(): boolean {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

/** Adds pack cards; copies beyond the deck limit become credits. Returns the credits gained. */
export function collect(cards: Card[]): number {
  let refund = 0;
  update((s) => {
    const owned = { ...s.owned };
    for (const c of cards) {
      if ((owned[c.id] ?? 0) >= copyLimit(c)) refund += SPARE_VALUE[c.rarity];
      else owned[c.id] = (owned[c.id] ?? 0) + 1;
    }
    return { ...s, owned, credits: s.credits + refund };
  });
  return refund;
}

export function recordAnswer(id: string, right: boolean, credits: number) {
  update((s) => ({
    ...s, answered: s.answered + 1, correct: s.correct + (right ? 1 : 0), credits: s.credits + (right ? credits : 0),
    missed: right ? s.missed.filter((x) => x !== id) : [...s.missed.filter((x) => x !== id), id].slice(-200),
  }));
}

export function allDecks(s: Save): SavedDeck[] {
  return [...s.decks, ...STARTERS];
}
export const deckSubjects = (cards: string[]) => [...new Set(cards.map((id) => card(id).subject))];
