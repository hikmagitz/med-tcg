"use client";
import { useSyncExternalStore } from "react";
import { hasCard, card, copyLimit } from "@/game/cards";
import { STARTERS } from "@/game/decks";
import { dayOf, PACK_PRICE, packOffer, SPARE_VALUE } from "@/game/packs";
import type { Card } from "@/game/types";

export interface SavedDeck { id: string; name: string; cards: string[] }
export interface Save {
  version: 1;
  credits: number;
  freePacks: number;
  /** The day the last daily pack was opened, or "" before the first one. */
  dailyPack: string;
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

const GUEST_KEY = "grand-rounds-save";
/** Signed-in players have their own copy on the device, so guest progress is never overwritten. */
let key = GUEST_KEY;
let onChange: (() => void) | null = null;

function fresh(): Save {
  const owned: Record<string, number> = {};
  for (const s of STARTERS) for (const id of new Set(s.cards)) owned[id] = Math.max(owned[id] ?? 0, s.cards.filter((x) => x === id).length);
  return { version: 1, credits: 200, freePacks: 3, dailyPack: "", owned, decks: [], lastDeck: STARTERS[0].id, wins: 0, losses: 0, answered: 0, correct: 0, missed: [] };
}

const initial = fresh();
let current: Save | null = null;
const listeners = new Set<() => void>();

function load(): Save {
  if (current) return current;
  current = stored(key) ?? fresh();
  return current;
}

function stored(from: string): Save | null {
  try {
    return readSave(JSON.parse(localStorage.getItem(from) ?? "null"));
  } catch {
    // A blocked or damaged store means starting fresh for this visit.
    return null;
  }
}

/** Checks a save from this device or from the account. Null means that it cannot be used. */
export function readSave(value: unknown): Save | null {
  const saved = value as Partial<Save> | null;
  if (saved?.version !== 1) return null;
  const base = fresh();
  const owned = { ...base.owned };
  for (const [id, n] of Object.entries(saved.owned ?? {})) if (hasCard(id)) owned[id] = Math.max(owned[id] ?? 0, Number(n) || 0);
  return {
    ...base, ...saved, version: 1, owned,
    decks: (saved.decks ?? []).map((d) => ({ ...d, cards: d.cards.filter(hasCard) })),
    missed: (saved.missed ?? []).filter(hasCard),
  };
}

function keep() {
  try { localStorage.setItem(key, JSON.stringify(current)); } catch { /* Progress lasts for this visit only. */ }
  listeners.forEach((l) => l());
}

export function update(change: (s: Save) => Save) {
  current = change(load());
  keep();
  onChange?.();
}

export const currentSave = (): Save => load();
const accountKey = (user: string) => `${GUEST_KEY}-${user}`;
/** What this device last held for an account, if anything. */
export const accountSave = (user: string) => stored(accountKey(user));

/** Shows an account's progress and reports each later change, or goes back to guest progress. */
export function showAccountSave(user: string, save: Save, changed: () => void) {
  key = accountKey(user);
  current = save;
  onChange = changed;
  keep();
}
export function showGuestSave() {
  key = GUEST_KEY;
  current = null;
  onChange = null;
  listeners.forEach((l) => l());
}
export function forgetAccountSave(user: string) {
  try { localStorage.removeItem(accountKey(user)); } catch { /* Nothing was stored. */ }
}

export function useSave(): Save {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, load, () => initial);
}

/** True once the browser's own save is showing, false in the prerendered page. */
export function useReady(): boolean {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

/** Today's date, which moves on at midnight even while the page stays open. */
export function useToday(): string {
  return useSyncExternalStore((l) => {
    const timer = setInterval(l, 15_000);
    document.addEventListener("visibilitychange", l);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", l); };
  }, () => dayOf(new Date()), () => "");
}

/** Takes the price of one pack from a save. */
export function payForPack(s: Save, today: string): Save {
  const offer = packOffer(s, today);
  if (offer === "daily") return { ...s, dailyPack: today };
  if (offer === "free") return { ...s, freePacks: s.freePacks - 1 };
  return offer ? { ...s, credits: s.credits - PACK_PRICE } : s;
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
