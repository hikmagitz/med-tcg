"use client";
import { CARDS, RARITIES, SUBJECTS } from "@/game/cards";
import type { Card } from "@/game/types";

export interface Filter { text: string; subject: string; type: string; rarity: string; owned: string }
export const NO_FILTER: Filter = { text: "", subject: "", type: "", rarity: "", owned: "" };

export function filterCards(f: Filter, own: Record<string, number>): Card[] {
  const words = f.text.toLowerCase().split(/\s+/).filter(Boolean);
  return CARDS.filter((c) => {
    if (f.subject && c.subject !== f.subject) return false;
    if (f.type && c.type !== f.type) return false;
    if (f.rarity && c.rarity !== f.rarity) return false;
    if (f.owned === "yes" && !own[c.id]) return false;
    if (f.owned === "no" && own[c.id]) return false;
    if (!words.length) return true;
    const hay = `${c.name} ${c.group} ${c.fact}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export function Filters({ value, onChange, showSubject = true, showOwned = true }: { value: Filter; onChange: (f: Filter) => void; showSubject?: boolean; showOwned?: boolean }) {
  const set = (k: keyof Filter) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="filters">
      <label>Search<input type="search" value={value.text} onChange={set("text")} placeholder="Name, topic or clue" /></label>
      {showSubject && <label>Subject<select value={value.subject} onChange={set("subject")}><option value="">All subjects</option>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      <label>Kind<select value={value.type} onChange={set("type")}><option value="">All kinds</option><option value="unit">Units</option><option value="action">Actions</option><option value="condition">Conditions</option></select></label>
      <label>Rarity<select value={value.rarity} onChange={set("rarity")}><option value="">Any rarity</option>{RARITIES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}</select></label>
      {showOwned && <label>Collection<select value={value.owned} onChange={set("owned")}><option value="">All cards</option><option value="yes">Found</option><option value="no">Missing</option></select></label>}
    </div>
  );
}
