"use client";
import { useMemo, useState } from "react";
import { CardDialog } from "@/components/CardDialog";
import { CardView } from "@/components/CardView";
import { filterCards, Filters, NO_FILTER } from "@/components/Filters";
import { SUBJECT_DARK } from "@/game/art";
import { card, copyLimit, subjectName, SUBJECTS } from "@/game/cards";
import { autoFill, deckProblems, MAX_SUBJECTS, STARTERS } from "@/game/decks";
import { DECK_SIZE } from "@/game/engine";
import type { Card, SubjectId } from "@/game/types";
import { deckSubjects, type SavedDeck, update, useReady, useSave } from "@/lib/store";

function DeckTile({ deck, own, onClick, action }: { deck: SavedDeck; own: (id: string) => number; onClick: () => void; action: string }) {
  const subjects = deckSubjects(deck.cards);
  const ok = deckProblems(deck.cards, own).length === 0;
  return (
    <button className="deck-tile" onClick={onClick} style={{ "--subject": SUBJECT_DARK[subjects[0] ?? "anat"] } as React.CSSProperties}>
      <b>{deck.name}</b>
      <span>{subjects.map(subjectName).join(" and ") || "No cards yet"}</span>
      <span>{ok ? "Ready to play" : `${deck.cards.length} of ${DECK_SIZE} cards`}</span>
      <em>{action}</em>
    </button>
  );
}

function save(deck: SavedDeck) {
  update((s) => ({ ...s, decks: s.decks.some((d) => d.id === deck.id) ? s.decks.map((d) => (d.id === deck.id ? deck : d)) : [...s.decks, deck] }));
}

function Editor({ id, onBack }: { id: string; onBack: () => void }) {
  const state = useSave();
  const deck = state.decks.find((d) => d.id === id);
  const [chosen, setChosen] = useState<SubjectId[]>(() => (deck ? deckSubjects(deck.cards) : []));
  const [filter, setFilter] = useState(NO_FILTER);
  const [shown, setShown] = useState(30);
  const [open, setOpen] = useState<Card | null>(null);
  const [sure, setSure] = useState(false);
  const pool = useMemo(
    () => filterCards(filter, state.owned).filter((c) => state.owned[c.id] && chosen.includes(c.subject)).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)),
    [filter, state.owned, chosen],
  );
  if (!deck) return null;
  const own = (x: string) => state.owned[x] ?? 0;
  const count = (x: string) => deck.cards.filter((y) => y === x).length;
  const problems = deckProblems(deck.cards, own);
  const list = [...new Set(deck.cards)].map(card).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const curve = [1, 2, 3, 4, 5].map((n) => deck.cards.filter((x) => (n === 5 ? card(x).cost >= 5 : card(x).cost === n)).length);
  const add = (c: Card) => save({ ...deck, cards: [...deck.cards, c.id] });
  const remove = (c: Card) => { const i = deck.cards.indexOf(c.id); save({ ...deck, cards: deck.cards.filter((_, j) => j !== i) }); };

  return (
    <>
      <div className="row between"><h1>Edit deck</h1><button onClick={onBack}>All decks</button></div>
      <fieldset className="choices">
        <legend>Pick one or two subjects</legend>
        {SUBJECTS.map((s) => {
          const on = chosen.includes(s.id);
          return (
            <label key={s.id}>
              <input type="checkbox" checked={on} disabled={!on && chosen.length >= MAX_SUBJECTS} onChange={() => {
                if (on) save({ ...deck, cards: deck.cards.filter((x) => card(x).subject !== s.id) });
                setChosen(on ? chosen.filter((x) => x !== s.id) : [...chosen, s.id]);
              }} /><span>{s.name}</span>
            </label>
          );
        })}
      </fieldset>
      <div className="editor">
        <section className="deck-list" aria-label="Cards in this deck">
          <label>Deck name<input value={deck.name} maxLength={40} onChange={(e) => save({ ...deck, name: e.target.value })} /></label>
          <p className={problems.length ? "warn" : "good"} aria-live="polite">{problems[0] ?? "This deck is ready to play."}</p>
          <div className="curve" role="img" aria-label={`Cards by cost: ${curve.map((n, i) => `${n} at ${i + 1}${i === 4 ? " or more" : ""}`).join(", ")}`}>
            {curve.map((n, i) => <span key={i}><i style={{ height: `${n * 5}px` }} />{i + 1}{i === 4 ? "+" : ""}</span>)}
          </div>
          <div className="row">
            <button disabled={!chosen.length} onClick={() => save({ ...deck, cards: autoFill(chosen, own) })}>Build it for me</button>
            <button disabled={!deck.cards.length} onClick={() => save({ ...deck, cards: [] })}>Empty</button>
          </div>
          <ul>
            {list.map((c) => (
              <li key={c.id}><span className="cost">{c.cost}</span><button className="link" onClick={() => setOpen(c)}>{c.name}</button><span>{count(c.id) > 1 ? "x2" : ""}</span><button aria-label={`Remove ${c.name}`} onClick={() => remove(c)}>Remove</button></li>
            ))}
          </ul>
          <button className="danger" onClick={() => { if (!sure) return setSure(true); update((s) => ({ ...s, decks: s.decks.filter((d) => d.id !== id) })); onBack(); }}>{sure ? "Delete this deck for good" : "Delete deck"}</button>
        </section>
        <section aria-label="Your cards">
          {chosen.length === 0 ? <p>Pick a subject to see your cards.</p> : (
            <>
              <Filters value={filter} onChange={(f) => { setFilter(f); setShown(30); }} showSubject={false} showOwned={false} />
              <p className="count">{pool.length} of your cards fit. Select a card to add it.</p>
              <div className="grid small">
                {pool.slice(0, shown).map((c) => {
                  const n = count(c.id), max = Math.min(copyLimit(c), own(c.id));
                  const blocked = n >= max || deck.cards.length >= DECK_SIZE;
                  return (
                    <div key={c.id} className="pick">
                      <button className="card-button" disabled={blocked} onClick={() => add(c)} aria-label={`Add ${c.name}`}><CardView card={c} dim={blocked} /></button>
                      <span>{n} of {max} in deck</span>
                    </div>
                  );
                })}
              </div>
              {shown < pool.length && <div className="more"><button onClick={() => setShown(shown + 30)}>Show more</button></div>}
            </>
          )}
        </section>
      </div>
      {open && <CardDialog card={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export default function Decks() {
  const state = useSave();
  const ready = useReady();
  const [editing, setEditing] = useState<string | null>(null);
  const own = (id: string) => state.owned[id] ?? 0;
  const start = (from?: SavedDeck) => {
    const deck = { id: `deck-${Date.now().toString(36)}`, name: from ? `${from.name} copy` : `My deck ${state.decks.length + 1}`, cards: from ? [...from.cards] : [] };
    save(deck);
    setEditing(deck.id);
  };
  if (editing) return <Editor key={editing} id={editing} onBack={() => setEditing(null)} />;
  return (
    <>
      <div className="row between"><h1>Decks</h1><button className="primary" disabled={!ready} onClick={() => start()}>New deck</button></div>
      <h2>Your decks</h2>
      {state.decks.length === 0 ? <p className="count">None yet. Start a new one, or copy a starter deck and change it.</p> : (
        <div className="deck-tiles">{state.decks.map((d) => <DeckTile key={d.id} deck={d} own={own} action="Edit" onClick={() => setEditing(d.id)} />)}</div>
      )}
      <h2>Starter decks</h2>
      <div className="deck-tiles">{STARTERS.map((d) => <DeckTile key={d.id} deck={d} own={own} action="Copy and edit" onClick={() => start(d)} />)}</div>
    </>
  );
}
