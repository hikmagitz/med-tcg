"use client";
import { useMemo, useState } from "react";
import { CardDialog } from "@/components/CardDialog";
import { CardView } from "@/components/CardView";
import { filterCards, Filters, NO_FILTER } from "@/components/Filters";
import type { Card } from "@/game/types";
import { useSave } from "@/lib/store";

const PAGE = 40;

export default function Cards() {
  const save = useSave();
  const [filter, setFilter] = useState(NO_FILTER);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<Card | null>(null);
  const list = useMemo(() => filterCards(filter, save.owned), [filter, save.owned]);
  return (
    <>
      <h1>Cards</h1>
      <Filters value={filter} onChange={(f) => { setFilter(f); setShown(PAGE); }} />
      <p className="count" aria-live="polite">{list.length.toLocaleString("en")} {list.length === 1 ? "card" : "cards"}. Faded cards are not in your collection yet.</p>
      {list.length === 0 && <p>No card matches. <button onClick={() => setFilter(NO_FILTER)}>Clear the filters</button></p>}
      <div className="grid">
        {list.slice(0, shown).map((c) => (
          <button key={c.id} className="card-button" onClick={() => setOpen(c)} aria-label={`${c.name}, ${save.owned[c.id] ? "found" : "missing"}`}>
            <CardView card={c} dim={!save.owned[c.id]} />
          </button>
        ))}
      </div>
      {shown < list.length && <div className="more"><button onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, list.length - shown)} more</button></div>}
      {open && <CardDialog card={open} onClose={() => setOpen(null)} />}
    </>
  );
}
