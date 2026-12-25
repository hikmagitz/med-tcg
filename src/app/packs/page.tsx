"use client";
import { useState } from "react";
import { CardDialog } from "@/components/CardDialog";
import { CardView } from "@/components/CardView";
import { SUBJECTS } from "@/game/cards";
import { SUBJECT_DARK } from "@/game/art";
import { openPack, PACK_PRICE, packOffer } from "@/game/packs";
import type { Card, SubjectId } from "@/game/types";
import { useAccount } from "@/lib/account";
import { collect, payForPack, update, useReady, useSave, useToday } from "@/lib/store";

export default function Packs() {
  const save = useSave();
  const ready = useReady();
  const [pack, setPack] = useState<{ cards: Card[]; fresh: boolean[]; refund: number; key: number } | null>(null);
  const [turned, setTurned] = useState<boolean[]>([]);
  const [detail, setDetail] = useState<Card | null>(null);
  const today = useToday();
  // Until sign-in is settled, the guest's packs show, and opening one would not count for the account.
  const known = useAccount().status !== "loading" && ready;
  const offer = known ? packOffer(save, today) : null;
  const can = offer !== null;
  const free = offer === "daily" || offer === "free";

  function open(subject: SubjectId | "all") {
    if (!can) return;
    update((s) => payForPack(s, today));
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
        {offer === "daily" ? "Your free pack for today is ready. Pick any pack below."
          : offer === "free" ? `You have ${save.freePacks} more free ${save.freePacks === 1 ? "pack" : "packs"}.`
          : `A pack costs ${PACK_PRICE} credits.`}
        {known && offer !== "daily" && " Your next daily free pack comes at midnight."} Each holds five cards, and the last one is rare or better.
        {known && !can && " Win a duel or answer study questions to earn more credits."}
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
          <b>All subjects</b><span>{free ? "Open for free" : "1,000 possible cards"}</span>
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
