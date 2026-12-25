"use client";
import Link from "next/link";
import { CardView } from "@/components/CardView";
import { CARDS } from "@/game/cards";
import { packOffer } from "@/game/packs";
import { useAccount } from "@/lib/account";
import { useReady, useSave, useToday } from "@/lib/store";

const FAN = ["Mitochondrion", "Purkinje cell", "Staphylococcus aureus", "Left ventricle", "Hippocampus"].map((n) => CARDS.find((c) => c.name === n)!);

export default function Home() {
  const save = useSave();
  const ready = useReady();
  const found = Object.keys(save.owned).length;
  const today = useToday();
  const known = useAccount().status !== "loading" && ready;
  const daily = known && packOffer(save, today) === "daily";
  const packs = save.freePacks;
  return (
    <>
      <section className="hero">
        <div>
          <h1>Win the duel by knowing your medicine</h1>
          <p>Build a deck from 1,000 cards on first and second year medicine. Answer a question each turn to gain extra energy, and take your opponent from 30 vitality to zero.</p>
          <div className="row">
            <Link href="/play/" className="button primary">Play a duel</Link>
            <Link href="/packs/" className="button">{daily ? "Open today's free pack" : known && packs > 0 ? `Open ${packs} free ${packs === 1 ? "pack" : "packs"}` : "Open packs"}</Link>
          </div>
        </div>
        <div className="fan" aria-hidden="true">{FAN.map((c) => <CardView key={c.id} card={c} />)}</div>
      </section>
      <section className="tally" aria-label="Your progress">
        <Link href="/cards/"><b>{ready ? found : "..."}</b><span>of 1,000 cards found</span></Link>
        <Link href="/play/"><b>{ready ? save.wins : "..."}</b><span>duels won, {ready ? save.losses : "..."} lost</span></Link>
        <Link href="/study/"><b>{!ready ? "..." : save.answered ? `${Math.round((save.correct / save.answered) * 100)}%` : "0"}</b><span>{save.answered ? `right in ${save.answered} questions` : "questions answered so far"}</span></Link>
      </section>
    </>
  );
}
