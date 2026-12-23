"use client";
import { useState } from "react";
import type { Question } from "@/game/quiz";
import { CardView } from "./CardView";

export function Quiz({ question, onAnswer, onDone, reward, doneLabel }: {
  question: Question; onAnswer: (right: boolean, pick: string) => void; onDone: () => void; reward: string; doneLabel: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const right = picked === question.answer.id;
  return (
    <div className="quiz">
      <p className="quiz-clue">{question.answer.fact}</p>
      <div className="quiz-options">
        {question.options.map((o) => (
          <button
            key={o.id} disabled={picked !== null}
            className={picked === null ? "" : o.id === question.answer.id ? "right" : o.id === picked ? "wrong" : "off"}
            onClick={() => { setPicked(o.id); onAnswer(o.id === question.answer.id, o.id); }}
          >{o.name}</button>
        ))}
      </div>
      <div aria-live="polite">
        {picked && (
          <div className="quiz-result">
            <CardView card={question.answer} />
            <div>
              <h3>{right ? `Correct. ${reward}` : `The answer is ${question.answer.name}.`}</h3>
              <p>{question.answer.group}. Topic found in: {question.answer.source}.</p>
              <button className="primary" onClick={onDone} autoFocus>{doneLabel}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
