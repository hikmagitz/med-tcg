"use client";
import { useState } from "react";
import { CardDialog } from "@/components/CardDialog";
import { CardView } from "@/components/CardView";
import { SUBJECTS } from "@/game/cards";
import { SUBJECT_DARK } from "@/game/art";
import { openPack, PACK_PRICE } from "@/game/packs";
import type { Card, SubjectId } from "@/game/types";
import { collect, update, useReady, useSave } from "@/lib/store";

export default function Packs() {
  const save = useSave();
  const ready = useReady();
  const [pack, setPack] = useState<{ cards: Card[]; fresh: boolean[]; refund: number; key: number } | null>(null);
  const [turned, setTurned] = useState<boolean[]>([]);
  const [detail, setDetail] = useState<Card | null>(null);
  const free = save.freePacks > 0;
  const can = ready && (free || save.credits >= PACK_PRICE);

  function open(subject: SubjectId | "all") {
    if (!can) return;
    update((s) => (free ? { ...s, freePacks: s.freePacks - 1 } : { ...s, credits: s.credits - PACK_PRICE }));
    const cards = openPack(subject);
    const fresh = cards.map((c) => !save.owned[c.id]);
    const refund = collect(cards);
    setTurned(cards.map(() => false));
    setPack({ cards, fresh, refund, key: Date.now() });
  }
  const done = turned.length > 0 && turned.every(Boolean);

  return (
    <>
      <h1>Packs</h1>
      <p className="lede">
        {ready && free ? `You have ${save.freePacks} free ${save.freePacks === 1 ? "pack" : "packs"}.` : `A pack costs ${PACK_PRICE} credits.`} Each holds five cards, and the last one is rare or better.
        {ready && !can && " Win a duel or answer study questions to earn more credits."}
      </p>
      {pack && (
        <section className="opened" key={pack.key} aria-label="Your new cards">
          <div className="reveal">
            {pack.cards.map((c, i) => turned[i] ? (
              <button key={c.id} className="card-button flip" onClick={() => setDetail(c)} aria-label={`${c.name}, show details`}>
                <CardView card={c} />
                <span className="tag">{pack.fresh[i] ? "New" : "Copy"}</span>
              </button>
            ) : (
              <button key={c.id} className="card-back" onClick={() => setTurned(turned.map((t, j) => t || j === i))} aria-label={`Turn over card ${i + 1}`}>
                <svg viewBox="0 0 60 30" aria-hidden="true"><path d="M2 16h14l5-12 9 24 6-12h22" /></svg>
              </button>
            ))}
          </div>
          {!done && <button onClick={() => setTurned(turned.map(() => true))}>Turn over all</button>}
          {done && pack.refund > 0 && <p>You already had enough copies of some cards, so they became {pack.refund} credits.</p>}
        </section>
      )}
      <div className="pack-list">
        <button className="pack" style={{ "--subject": "#1f2d33" } as React.CSSProperties} disabled={!can} onClick={() => open("all")}>
          <b>All subjects</b><span>1,000 possible cards</span>
        </button>
        {SUBJECTS.map((s) => (
          <button key={s.id} className="pack" style={{ "--subject": SUBJECT_DARK[s.id] } as React.CSSProperties} disabled={!can} onClick={() => open(s.id)}>
            <b>{s.name}</b><span>{free ? "Open for free" : `${PACK_PRICE} credits`}</span>
          </button>
        ))}
      </div>
      {detail && <CardDialog card={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
