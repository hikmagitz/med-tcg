"use client";
import { useState } from "react";
import { Duel } from "@/components/Duel";
import { SUBJECT_DARK } from "@/game/art";
import { subjectName, SUBJECTS } from "@/game/cards";
import type { Level } from "@/game/ai";
import { deckProblems, STARTERS } from "@/game/decks";
import type { SubjectId } from "@/game/types";
import { allDecks, deckSubjects, update, useReady, useSave } from "@/lib/store";

const LEVELS: { id: Level; name: string; text: string; reward: number }[] = [
  { id: "student", name: "Student", text: "Makes mistakes. 40 credits for a win.", reward: 40 },
  { id: "resident", name: "Resident", text: "Plays well. 70 credits for a win.", reward: 70 },
  { id: "professor", name: "Professor", text: "Seldom slips, and answers questions too. 110 credits for a win.", reward: 110 },
];

export default function Play() {
  const save = useSave();
  const ready = useReady();
  const [level, setLevel] = useState<Level>("student");
  const [foe, setFoe] = useState<SubjectId | "random">("random");
  const [match, setMatch] = useState<{ foe: SubjectId; key: number } | null>(null);
  const own = (id: string) => save.owned[id] ?? 0;
  const decks = allDecks(save);
  const playable = decks.filter((d) => deckProblems(d.cards, own).length === 0);
  const deck = playable.find((d) => d.id === save.lastDeck) ?? playable[0];
  const lv = LEVELS.find((l) => l.id === level)!;

  const begin = () => setMatch({ foe: foe === "random" ? SUBJECTS[Math.floor(Math.random() * SUBJECTS.length)].id : foe, key: Date.now() });

  if (match) {
    return (
      <Duel
        key={match.key} mine={deck.cards} foeName={`${lv.name} of ${subjectName(match.foe)}`} theirs={STARTERS.find((s) => s.subject === match.foe)!.cards}
        level={level} reward={lv.reward} seed={match.key} onLeave={() => setMatch(null)} onAgain={begin}
      />
    );
  }
  return (
    <>
      <h1>Play a duel</h1>
      <div className="setup">
        <fieldset>
          <legend>Your deck</legend>
          <div className="deck-tiles">
            {decks.map((d) => {
              const ok = playable.includes(d), subjects = deckSubjects(d.cards);
              return (
                <label key={d.id} className="deck-tile" style={{ "--subject": SUBJECT_DARK[subjects[0] ?? "anat"] } as React.CSSProperties}>
                  <input type="radio" name="deck" disabled={!ok} checked={deck?.id === d.id} onChange={() => update((s) => ({ ...s, lastDeck: d.id }))} />
                  <b>{d.name}</b><span>{ok ? subjects.map(subjectName).join(" and ") : "Not finished yet"}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div>
          <fieldset className="levels">
            <legend>Opponent</legend>
            {LEVELS.map((l) => (
              <label key={l.id}><input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} /><b>{l.name}</b><span>{l.text}</span></label>
            ))}
          </fieldset>
          <label className="field">Their subject
            <select value={foe} onChange={(e) => setFoe(e.target.value as SubjectId | "random")}>
              <option value="random">Surprise me</option>
              {SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <button className="primary big" disabled={!ready || !deck} onClick={begin}>Start the duel</button>
        </div>
      </div>
    </>
  );
}
