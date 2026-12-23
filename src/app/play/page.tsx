"use client";
import Link from "next/link";
import { useState } from "react";
import { Duel } from "@/components/Duel";
import { SUBJECT_DARK } from "@/game/art";
import { subjectName, SUBJECTS } from "@/game/cards";
import type { Level } from "@/game/ai";
import { deckProblems, STARTERS } from "@/game/decks";
import type { SubjectId } from "@/game/types";
import { refreshRecord, useAccount } from "@/lib/account";
import { useOnline } from "@/lib/online";
import { allDecks, deckSubjects, update, useReady, useSave } from "@/lib/store";

const LEVELS: { id: Level; name: string; text: string; reward: number }[] = [
  { id: "student", name: "Student", text: "Makes mistakes. 40 credits for a win.", reward: 40 },
  { id: "resident", name: "Resident", text: "Plays well. 70 credits for a win.", reward: 70 },
  { id: "professor", name: "Professor", text: "Seldom slips, and answers questions too. 110 credits for a win.", reward: 110 },
];

const ONLINE_REWARD = 90;

export default function Play() {
  const account = useAccount();
  // A new player on this device starts with fresh screens.
  return account.status === "in" ? <OnlinePlay key={account.user} user={account.user} /> : <Setup online={null} />;
}

function OnlinePlay({ user }: { user: string }) {
  return <Setup online={useOnline(user)} />;
}

function Friends({ online, deck }: { online: ReturnType<typeof useOnline>; deck: string[] | undefined }) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const { online: now, busy, error, send } = online;
  const off = busy || !deck || now.at === "loading";
  if (now.at === "waiting") {
    return (
      <div className="waiting" role="status">
        {now.code ? (
          <>
            <h2>Invite a friend</h2>
            <p>Your friend signs in, opens Play and enters this code. Keep this page open.</p>
            <p className="code">{now.code}</p>
            <button onClick={() => void navigator.clipboard.writeText(now.code!).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy the code"}</button>
          </>
        ) : (
          <><h2>Looking for an opponent</h2><p>The duel starts as soon as another player is looking too. Keep this page open.</p></>
        )}
        <button disabled={busy} onClick={() => void send({ do: "cancel" })}>Cancel</button>
        {error && <p className="warn">{error}</p>}
      </div>
    );
  }
  return (
    <div className="friends">
      <button className="primary big" disabled={off} onClick={() => void send({ do: "queue", deck: deck! })}>Find an opponent</button>
      <button className="big" disabled={off} onClick={() => { setCopied(false); void send({ do: "invite", deck: deck! }); }}>Invite a friend</button>
      <form onSubmit={(e) => { e.preventDefault(); void send({ do: "join", code, deck: deck! }); }}>
        <label className="field">Code from a friend
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} autoComplete="off" spellCheck={false} />
        </label>
        <button disabled={off || code.trim().length < 6}>Join the duel</button>
      </form>
      <p className="count">Each turn lasts 90 seconds. A win earns {ONLINE_REWARD} credits.</p>
      {error && <p className="warn" role="alert">{error}</p>}
    </div>
  );
}

function Setup({ online }: { online: ReturnType<typeof useOnline> | null }) {
  const [against, setAgainst] = useState<"computer" | "player" | null>(null);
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

  const waiting = online?.online.at === "waiting";
  const side = waiting ? "player" : against ?? "computer";

  const begin = () => setMatch({ foe: foe === "random" ? SUBJECTS[Math.floor(Math.random() * SUBJECTS.length)].id : foe, key: Date.now() });

  if (online?.online.at === "duel") {
    const { view, due } = online.online;
    const leave = () => { void refreshRecord(); online.close(); };
    return (
      <Duel
        key={view.duel} mine={deck?.cards ?? STARTERS[0].cards} theirs={[]} foeName={view.foe} level="student" reward={ONLINE_REWARD} seed={0}
        onLeave={leave} onAgain={() => { leave(); if (deck) void online.send({ do: "queue", deck: deck.cards }); }}
        online={{ view, due, busy: online.busy, error: online.error, send: online.send }}
      />
    );
  }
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
                  <input type="radio" name="deck" disabled={!ok || waiting} checked={deck?.id === d.id} onChange={() => update((s) => ({ ...s, lastDeck: d.id }))} />
                  <b>{d.name}</b><span>{ok ? subjects.map(subjectName).join(" and ") : "Not finished yet"}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div>
          <fieldset className="choices against">
            <legend>Play against</legend>
            <label><input type="radio" name="against" checked={side === "computer"} onChange={() => setAgainst("computer")} disabled={waiting} />The computer</label>
            <label><input type="radio" name="against" checked={side === "player"} onChange={() => setAgainst("player")} />Another player</label>
          </fieldset>
          {side === "player" ? (online ? <Friends online={online} deck={deck?.cards} /> : (
            <div className="friends">
              <p>You need a free account to play against other people. The cards you have found on this device come with you.</p>
              <Link href="/account/" className="button primary big">Sign in or create an account</Link>
            </div>
          )) : <>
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
          </>}
        </div>
      </div>
    </>
  );
}
