"use client";
import { useState } from "react";
import { Quiz } from "@/components/Quiz";
import { card, SUBJECTS } from "@/game/cards";
import { makeQuestion, type Question } from "@/game/quiz";
import type { SubjectId } from "@/game/types";
import { recordAnswer, useReady, useSave } from "@/lib/store";

const REWARD = 5;

export default function Study() {
  const save = useSave();
  const ready = useReady();
  const [picked, setPicked] = useState<SubjectId[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [round, setRound] = useState({ asked: 0, right: 0, recent: [] as string[] });
  const subjects = picked.length ? picked : SUBJECTS.map((s) => s.id);

  function next(recent = round.recent) {
    // One question in three returns to a clue that was missed before.
    const due = save.missed.filter((id) => subjects.includes(card(id).subject) && !recent.includes(id));
    const q = makeQuestion(subjects, Math.random, recent);
    setQuestion(due.length && Math.random() < 0.34 ? makeQuestion([card(due[0]).subject], Math.random, [], due[0]) : q);
  }

  if (!question) {
    return (
      <>
        <h1>Study</h1>
        <p className="lede">Read a clue and pick the card it describes. Each right answer earns {REWARD} credits, and clues you miss come back later.</p>
        <fieldset className="choices">
          <legend>Subjects (leave empty for all)</legend>
          {SUBJECTS.map((s) => (
            <label key={s.id}><input type="checkbox" checked={picked.includes(s.id)} onChange={() => setPicked(picked.includes(s.id) ? picked.filter((x) => x !== s.id) : [...picked, s.id])} /><span>{s.name}</span></label>
          ))}
        </fieldset>
        <button className="primary" disabled={!ready} onClick={() => { setRound({ asked: 0, right: 0, recent: [] }); next([]); }}>Start</button>
        {ready && save.missed.length > 0 && <p className="count">{save.missed.length} missed {save.missed.length === 1 ? "clue is" : "clues are"} waiting for another try.</p>}
      </>
    );
  }
  return (
    <>
      <div className="row between"><p className="count">{round.right} right of {round.asked}</p><button onClick={() => setQuestion(null)}>Finish</button></div>
      <Quiz
        key={round.recent.length + question.answer.id} question={question} reward={`You earned ${REWARD} credits.`} doneLabel="Next clue"
        onAnswer={(right) => {
          recordAnswer(question.answer.id, right, REWARD);
          setRound({ asked: round.asked + 1, right: round.right + (right ? 1 : 0), recent: round.recent });
        }}
        onDone={() => { const recent = [...round.recent, question.answer.id].slice(-40); setRound({ ...round, recent }); next(recent); }}
      />
    </>
  );
}
