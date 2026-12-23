import { CARDS } from "./cards";
import type { Card, SubjectId } from "./types";

export interface Question { answer: Card; options: Card[] }

function sample<T>(list: T[], n: number, rand: () => number): T[] {
  const copy = [...list];
  const out: T[] = [];
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
  return out;
}

/** Shows a fact and four names. Wrong names come from the same topic, so the choice is a real one. */
export function makeQuestion(subjects: SubjectId[], rand: () => number = Math.random, avoid: string[] = [], about?: string): Question {
  const pool = CARDS.filter((c) => subjects.includes(c.subject) && !avoid.includes(c.id));
  const answer = CARDS.find((c) => c.id === about) ?? pool[Math.floor(rand() * pool.length)];
  const near = CARDS.filter((c) => c.group === answer.group && c.subject === answer.subject && c.id !== answer.id);
  const wrong = sample(near, 3, rand);
  if (wrong.length < 3) {
    wrong.push(...sample(CARDS.filter((c) => c.subject === answer.subject && c.group !== answer.group), 3 - wrong.length, rand));
  }
  return { answer, options: sample([answer, ...wrong], 4, rand) };
}
