"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { chooseMove, type Level } from "@/game/ai";
import { SUBJECT_DARK } from "@/game/art";
import { card, KEYWORD_TEXT, keywordName } from "@/game/cards";
import { attackOf, attackTargets, BOARD_LIMIT, canPlay, grantEnergy, hero, newGame, redraw, START_HP, step, targetEffect, targetsFor } from "@/game/engine";
import { makeQuestion, type Question } from "@/game/quiz";
import type { Card, GameEvent, GameState, Move, Side, Target, Unit } from "@/game/types";
import { deckSubjects, recordAnswer, update } from "@/lib/store";
import type { DuelAction, DuelView } from "@/server/match";
import { Art, CardLine, CardView, Fact, softName } from "./CardView";
import { Dialog } from "./Dialog";
import { Quiz } from "./Quiz";

interface Props {
  mine: string[]; theirs: string[]; foeName: string; level: Level; reward: number; seed: number;
  onLeave: () => void; onAgain: () => void;
  /** Set when the opponent is another player. The server then applies every move and this page shows the result. */
  online?: { view: DuelView; due: number; busy: boolean; error: string; send: (a: DuelAction) => Promise<boolean> };
}
type Selected = { kind: "hand" | "unit"; uid: number } | null;
interface Pop { id: number; target: Target; text: string; good: boolean }

const SYMBOL = { guard: "G", rapid: "R", shield: "S", toxic: "T", drain: "D", regen: "+", resistant: "X" };

function UnitToken({ unit, state, side, legal, picked, usable, pops, onClick, onLook }: {
  unit: Unit; state: GameState; side: Side; legal: boolean; picked: boolean; usable: boolean; pops: Pop[]; onClick: () => void; onLook: (c: Card | null) => void;
}) {
  const c = card(unit.card);
  const atk = attackOf(state, unit, side);
  const words = [...unit.kw.map(keywordName), unit.stunned ? "Stunned" : ""].filter(Boolean).join(", ");
  return (
    <button
      className={`unit${legal ? " legal" : ""}${picked ? " picked" : ""}${usable ? " usable" : ""}${unit.kw.includes("guard") ? " guard" : ""}${unit.kw.includes("shield") ? " shielded" : ""}${unit.stunned ? " stunned" : ""}`}
      style={{ "--subject": SUBJECT_DARK[c.subject] } as React.CSSProperties} onClick={onClick}
      onPointerEnter={(e) => e.pointerType === "mouse" && onLook(c)} onPointerLeave={() => onLook(null)}
      aria-label={`${c.name}, ${atk} attack, ${unit.hp} health${words ? `, ${words}` : ""}${legal ? ", can be targeted" : ""}`}
    >
      <Art card={c} />
      <span className="unit-name">{softName(c.name)}</span>
      <span className="marks" title={words}>{unit.kw.map((k) => <i key={k}>{SYMBOL[k]}</i>)}{unit.stunned && <i>zz</i>}</span>
      <span className={`atk${atk > c.atk! ? " up" : atk < c.atk! ? " down" : ""}`}>{atk}</span>
      <span className={`hp${unit.hp < unit.max ? " down" : unit.max > c.hp! ? " up" : ""}`}>{unit.hp}</span>
      {pops.map((p) => <span key={p.id} className={`pop${p.good ? " good" : ""}`}>{p.text}</span>)}
    </button>
  );
}

/** A hand card on small screens: big enough to tap, with its text shown once it is picked. */
function HandToken({ card: c, dim }: { card: Card; dim: boolean }) {
  return (
    <span className={`token small-only${dim ? " dim" : ""}`} style={{ "--subject": SUBJECT_DARK[c.subject] } as React.CSSProperties}>
      <span className="cost">{c.cost}</span>
      <Art card={c} />
      <span className="unit-name">{softName(c.name)}</span>
      {c.type === "unit" ? <><span className="atk">{c.atk}</span><span className="hp">{c.hp}</span></> : <span className="token-kind">{c.type === "action" ? "Action" : "Condition"}</span>}
    </span>
  );
}

function HeroBar({ state, side, name, legal, pops, onClick, onLook, children }: { children?: React.ReactNode; state: GameState; side: Side; name: string; legal: boolean; pops: Pop[]; onClick: () => void; onLook: (c: Card | null) => void }) {
  const p = state.players[side];
  return (
    <div className={`hero-bar side-${side}`}>
      <button className={`vital${legal ? " legal" : ""}`} onClick={onClick} disabled={!legal} aria-label={`${name}, ${p.hp} vitality${legal ? ", can be targeted" : ""}`}>
        <b>{Math.max(0, p.hp)}</b>
        <span className="vital-name">{name}</span>
        <span className="bar"><i style={{ width: `${Math.max(0, (p.hp / START_HP) * 100)}%` }} /></span>
        {pops.map((x) => <span key={x.id} className={`pop${x.good ? " good" : ""}`}>{x.text}</span>)}
      </button>
      <div className="energy" aria-label={`${p.energy} of ${p.maxEnergy} ATP`}>
        <span className="pips" aria-hidden="true">{Array.from({ length: Math.max(p.maxEnergy, p.energy) }, (_, i) => <i key={i} className={i < p.energy ? "on" : ""} />)}</span>
        <b>{p.energy} ATP</b>
      </div>
      <span className="counts">{side === 1 && `${p.hand.length} in hand, `}{p.deck.length} in deck</span>
      <div className="ills">
        {p.conditions.map((c) => (
          <button key={c.card} onClick={() => onLook(card(c.card))} aria-label={`${card(c.card).name}, ${c.turns} turns left`}>{card(c.card).name} <b>{c.turns}</b></button>
        ))}
      </div>
      {children}
    </div>
  );
}

/** Seconds left before the server passes the turn. */
function Clock({ due }: { due: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.ceil((due - now) / 1000));
  return <span className={`clock${left <= 15 ? " warn" : ""}`} role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>;
}

function describe(e: GameEvent): string | null {
  const who = (s: Side) => (s === 0 ? "You" : "Opponent");
  switch (e.kind) {
    case "play": return `${who(e.side)} played ${card(e.card).name}`;
    case "death": return `${card(e.card).name} was destroyed`;
    case "tick": return `${card(e.card).name} affects ${e.side === 0 ? "you" : "your opponent"}`;
    case "note": return `${who(e.side)}: ${e.text}`;
    case "damage": return e.target === "hero0" ? `You lost ${e.n} vitality` : e.target === "hero1" ? `Opponent lost ${e.n} vitality` : null;
    default: return null;
  }
}

export function Duel({ mine, theirs, foeName, level, reward, seed, onLeave, onAgain, online }: Props) {
  const [state, setState] = useState<GameState>(() => online?.view.state ?? newGame(mine, theirs, seed, 0));
  const [localPhase, setPhase] = useState<"opening" | "play">("opening");
  const phase = online ? (online.view.opening ? "opening" : "play") : localPhase;
  const [redrawn, setRedrawn] = useState(false);
  const [selected, setSelected] = useState<Selected>(null);
  const [look, setLook] = useState<Card | null>(null);
  const [shown, setShown] = useState<Card | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [askedRound, setAskedRound] = useState(0);
  const [asked, setAsked] = useState<string[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [menu, setMenu] = useState(false);
  const popId = useRef(0);
  const paid = useRef(false);
  const foeQuiz = useRef(0);

  const version = useRef(online?.view.version ?? 0);

  const myTurn = state.turn === 0 && phase === "play" && state.winner === null && !online?.busy;
  const me = state.players[0], foe = state.players[1];
  const subjects = useMemo(() => deckSubjects(mine), [mine]);

  function commit(next: GameState) {
    setState(next);
    setSelected(null);
    setLook(null);
    const fresh: Pop[] = [];
    for (const e of next.events) {
      if (e.kind === "damage") fresh.push({ id: ++popId.current, target: e.target, text: e.n ? `-${e.n}` : "Blocked", good: false });
      if (e.kind === "heal") fresh.push({ id: ++popId.current, target: e.target, text: `+${e.n}`, good: true });
    }
    if (fresh.length) {
      setPops((old) => [...old, ...fresh]);
      const ids = new Set(fresh.map((x) => x.id));
      setTimeout(() => setPops((old) => old.filter((x) => !ids.has(x.id))), 1300);
    }
    const lines = next.events.map(describe).filter((x): x is string => x !== null);
    if (lines.length) setLog((old) => [...lines.reverse(), ...old].slice(0, 60));
  }
  const act = (move: Move) => { if (online) void online.send({ do: "move", move }); else commit(step(state, move)); };

  const view = online?.view;
  useEffect(() => {
    if (!view || view.version <= version.current) return;
    version.current = view.version;
    const play = view.state.events.find((e) => e.kind === "play" && e.side === 1);
    if (play?.kind === "play") setShown(card(play.card));
    if (view.state.turn === 1) setQuestion(null);
    commit(view.state);
  }, [view]);

  async function ask() {
    if (online) { await online.send({ do: "ask" }); return; }
    const q = makeQuestion(subjects, Math.random, asked);
    setQuestion(q); setAsked((a) => [...a, q.answer.id]); setAskedRound(state.round);
  }
  // Also brings an unanswered question back after the page is reloaded.
  const served = view?.question;
  useEffect(() => {
    if (served) setQuestion((q) => q ?? { answer: card(served.answer), options: served.options.map(card) });
  }, [served?.answer]);

  // The opponent acts one move at a time so that each one can be followed.
  useEffect(() => {
    if (online || phase !== "play" || state.turn !== 1 || state.winner !== null) return;
    const played = state.events.some((e) => e.kind === "play" && e.side === 1);
    const timer = setTimeout(() => {
      if (level === "professor" && foeQuiz.current !== state.round) {
        foeQuiz.current = state.round;
        if (Math.random() < 0.5) {
          setLog((old) => ["Opponent answered a question and gained 1 ATP", ...old]);
          commit(grantEnergy(state, 1, 1));
          return;
        }
      }
      const move = chooseMove(state, level);
      const next = step(state, move);
      const play = next.events.find((e) => e.kind === "play");
      setShown(play && play.kind === "play" ? card(play.card) : null);
      commit(next);
    }, played ? 1900 : 900);
    return () => clearTimeout(timer);
  }, [state, phase, level, online]);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), 1800);
    return () => clearTimeout(timer);
  }, [shown]);

  useEffect(() => {
    if (state.winner === null || paid.current) return;
    paid.current = true;
    const won = state.winner === 0;
    update((s) => ({ ...s, wins: s.wins + (won ? 1 : 0), losses: s.losses + (won ? 0 : 1), credits: s.credits + (won ? reward : 15) }));
  }, [state.winner, reward]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSelected(null); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const heldId = selected?.kind === "hand" ? me.hand.find((h) => h.uid === selected.uid)?.card : undefined;
  const held = heldId ? card(heldId) : null;
  const heldTargets = held ? targetsFor(state, 0, held) : null;
  const playableNow = held !== null && canPlay(state, 0, selected!.uid);
  const needsTarget = playableNow && !!heldTargets?.length;
  const legal: Target[] = !myTurn || !selected ? [] : selected.kind === "unit" ? attackTargets(state, 0, selected.uid) : needsTarget ? heldTargets! : [];

  function tapTarget(t: Target): boolean {
    if (!selected || !legal.includes(t)) return false;
    act(selected.kind === "unit" ? { type: "attack", uid: selected.uid, target: t } : { type: "play", uid: selected.uid, target: t });
    return true;
  }
  function tapUnit(u: Unit, side: Side) {
    if (tapTarget(u.uid)) return;
    if (side === 0 && myTurn && attackTargets(state, 0, u.uid).length) setSelected(selected?.uid === u.uid ? null : { kind: "unit", uid: u.uid });
    else setSelected(null);
    setLook(card(u.card));
  }
  function whyNot(c: Card): string {
    if (!myTurn) return "Wait for your turn.";
    if (c.cost > me.energy) return `Needs ${c.cost} ATP. You have ${me.energy}.`;
    if (c.type === "unit" && me.board.length >= BOARD_LIMIT) return "Your side of the table is full.";
    if (c.type === "condition") return "Your opponent already has 4 conditions.";
    if (targetEffect(c)?.do === "buff") return "You need a unit on the table first.";
    return "There is no enemy unit to target.";
  }

  const unitPicked = selected?.kind === "unit" ? me.board.find((u) => u.uid === selected.uid) : undefined;
  const inspect = held ?? look ?? (unitPicked ? card(unitPicked.card) : null);
  const canAsk = myTurn && (view ? !view.asked : askedRound !== state.round);
  const anyMove = me.hand.some((h) => canPlay(state, 0, h.uid)) || me.board.some((u) => attackTargets(state, 0, u.uid).length);
  const status = state.winner !== null ? "" : phase === "opening" ? "Choose your opening hand." : state.turn === 1 ? `${foeName} is thinking.`
    : needsTarget ? "Choose a highlighted target." : unitPicked ? "Choose what to attack." : anyMove ? "Your turn." : "Nothing left to play. End your turn.";
  const popsFor = (t: Target) => pops.filter((p) => p.target === t);

  return (
    <div className="duel">
      <div className="table">
        <HeroBar state={state} side={1} name={foeName} legal={legal.includes(hero(1))} pops={popsFor("hero1")} onClick={() => tapTarget(hero(1))} onLook={setLook}>
          <button className="menu small-only" onClick={() => setMenu(true)}>Menu</button>
        </HeroBar>
        <div className="board" aria-label="Opponent's units">
          {foe.board.map((u) => <UnitToken key={u.uid} unit={u} state={state} side={1} legal={legal.includes(u.uid)} picked={false} usable={false} pops={popsFor(u.uid)} onClick={() => tapUnit(u, 1)} onLook={setLook} />)}
          {foe.board.length === 0 && <span className="empty">No units</span>}
        </div>
        <div className="midline">
          <p aria-live="polite">{online?.error ? <span className="warn">{online.error}</span> : status}</p>
          {online && phase === "play" && state.winner === null && <Clock due={online.due} />}
          <button className={canAsk ? "ask" : ""} disabled={!canAsk} onClick={() => void ask()}>
            {canAsk ? <><span className="wide-only">Knowledge check, +1 ATP</span><span className="small-only">Question, +1 ATP</span></> : myTurn ? "Question used" : "Question"}
          </button>
          <button className="primary" disabled={!myTurn} onClick={() => act({ type: "end" })}>End turn</button>
        </div>
        <div className="board" aria-label="Your units">
          {me.board.map((u) => <UnitToken key={u.uid} unit={u} state={state} side={0} legal={legal.includes(u.uid)} picked={selected?.uid === u.uid} usable={myTurn && attackTargets(state, 0, u.uid).length > 0} pops={popsFor(u.uid)} onClick={() => tapUnit(u, 0)} onLook={setLook} />)}
          {me.board.length === 0 && <span className="empty">Play a unit to defend yourself</span>}
        </div>
        <HeroBar state={state} side={0} name="You" legal={false} pops={popsFor("hero0")} onClick={() => {}} onLook={setLook} />
        <div className={`hand${me.hand.length > 5 ? " two-rows" : ""}`} aria-label="Your hand">
          {me.hand.map((h) => {
            const c = card(h.card), ok = myTurn && canPlay(state, 0, h.uid), on = selected?.uid === h.uid;
            return (
              <button key={h.uid} className={`hand-card${ok ? " usable" : ""}${on ? " picked" : ""}`} aria-pressed={on}
                onClick={() => setSelected(on ? null : { kind: "hand", uid: h.uid })}
                onDoubleClick={() => { if (ok && !targetsFor(state, 0, c)) act({ type: "play", uid: h.uid }); }}
                onPointerEnter={(e) => e.pointerType === "mouse" && setLook(c)} onPointerLeave={() => setLook(null)}
                aria-label={`${c.name}, costs ${c.cost}${ok ? ", can be played" : ""}`}>
                <span className="wide-only"><CardView card={c} dim={myTurn && !ok} /></span>
                <HandToken card={c} dim={myTurn && !ok} />
              </button>
            );
          })}
        </div>
        {shown && <div className="shown" role="status"><p>Opponent plays</p><CardView card={shown} /></div>}
      </div>

      <aside className={`inspector${inspect ? " active" : ""}`}>
        {inspect ? (
          <>
            <span className="wide-only"><CardView card={inspect} /></span>
            <div className="small-only"><CardLine card={inspect} /></div>
            <div className="inspect-text">
              {held && (playableNow && myTurn
                ? needsTarget ? <p className="good">Choose a highlighted target.</p>
                  : <button className="primary big" onClick={() => act({ type: "play", uid: selected!.uid })}>Play this card</button>
                : <p className="warn">{whyNot(held)}</p>)}
              {held && <button onClick={() => setSelected(null)}>Put back</button>}
              {!held && unitPicked && <p className="good small-only">Choose a highlighted target to attack.</p>}
              {!held && <button className="small-only" onClick={() => { setSelected(null); setLook(null); }}>Close</button>}
              {inspect.kw?.map((k) => <p key={k}><b>{keywordName(k)}.</b> {KEYWORD_TEXT[k]}</p>)}
              <Fact card={inspect} />
            </div>
          </>
        ) : <p className="count">Select or point at a card to read it here.</p>}
        <details className="log"><summary>What happened</summary><ol>{log.map((l, i) => <li key={log.length - i}>{l}</li>)}</ol></details>
        <button className="leave" onClick={() => setLeaving(true)}>Leave the duel</button>
      </aside>

      {phase === "opening" && (
        <Dialog label="Your opening hand" wide>
          <h2>Your opening hand</h2>
          <p>{online ? `${state.turn === 0 ? "You go" : `${foeName} goes`} first.` : `You go first against the ${foeName}.`} Cheap cards are useful early. You can swap this hand once.</p>
          <div className="opening wide-only">{me.hand.map((h) => <CardView key={h.uid} card={card(h.card)} />)}</div>
          <div className="opening-lines small-only">{me.hand.map((h) => <CardLine key={h.uid} card={card(h.card)} />)}</div>
          <div className="row">
            {view?.opening?.ready ? <p>Waiting for {foeName} to choose.</p> : online ? (
              <>
                <button className="primary" disabled={online.busy} onClick={() => void online.send({ do: "keep" })}>Keep this hand</button>
                <button disabled={online.busy || view?.opening?.swapped} onClick={() => void online.send({ do: "swap" })}>{view?.opening?.swapped ? "Already swapped" : "Swap the hand"}</button>
              </>
            ) : (
              <>
                <button className="primary" onClick={() => setPhase("play")}>Keep this hand</button>
                <button disabled={redrawn} onClick={() => { setState(redraw(state, 0)); setRedrawn(true); }}>{redrawn ? "Already swapped" : "Swap the hand"}</button>
              </>
            )}
            {online && <Clock due={online.due} />}
          </div>
          {online?.error && <p className="warn">{online.error}</p>}
        </Dialog>
      )}
      {question && (
        <Dialog label="Knowledge check" wide>
          <h2>Which card fits this clue?</h2>
          <Quiz question={question} reward="You gained 1 ATP." doneLabel="Back to the duel"
            onAnswer={(right, pick) => { if (online) void online.send({ do: "answer", pick }); recordAnswer(question.answer.id, right, 0); if (!online && right) commit(grantEnergy(state, 0, 1)); }}
            onDone={() => setQuestion(null)} />
        </Dialog>
      )}
      {menu && !leaving && state.winner === null && (
        <Dialog label="Menu" onClose={() => setMenu(false)}>
          <h2>What happened</h2>
          {log.length ? <ol className="log-list">{log.map((l, i) => <li key={log.length - i}>{l}</li>)}</ol> : <p>Nothing yet.</p>}
          <div className="row"><button className="primary" onClick={() => setMenu(false)}>Back to the duel</button><button onClick={() => { setMenu(false); setLeaving(true); }}>Leave the duel</button></div>
        </Dialog>
      )}
      {leaving && state.winner === null && (
        <Dialog label="Leave the duel" onClose={() => setLeaving(false)}>
          <h2>Leave this duel?</h2>
          <p>{online ? `${foeName} will win, and it will count as a loss for you.` : "It will not be saved, and you will not earn credits for it."}</p>
          <div className="row"><button className="primary" onClick={() => setLeaving(false)}>Keep playing</button><button onClick={() => { if (online) { setLeaving(false); void online.send({ do: "leave" }); } else onLeave(); }}>Leave</button></div>
        </Dialog>
      )}
      {state.winner !== null && !question && (
        <Dialog label="Result">
          <h2>{state.winner === 0 ? "You won the duel" : "You lost this one"}</h2>
          {view?.ended && <p>{view.ended === "left" ? (state.winner === 0 ? `${foeName} left the duel.` : "You left the duel.") : (state.winner === 0 ? `${foeName} ran out of time.` : "You ran out of time.")}</p>}
          <p>{state.winner === 0 ? `You earned ${reward} credits.` : "You earned 15 credits for finishing. Try another deck or a new opponent."}</p>
          <div className="row"><button className="primary" onClick={onAgain}>Play again</button><button onClick={onLeave}>Change deck or opponent</button></div>
        </Dialog>
      )}
    </div>
  );
}
