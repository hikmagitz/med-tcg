import { memo } from "react";
import { rulesText, subjectName } from "@/game/cards";
import { drawCard, SUBJECT_DARK } from "@/game/art";
import type { Card } from "@/game/types";

export const Art = memo(function Art({ card }: { card: Card }) {
  return <svg className="art" viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawCard(card) }} />;
});

const TYPE = { unit: "Unit", action: "Action", condition: "Condition" };

export const CardView = memo(function CardView({ card, dim }: { card: Card; dim?: boolean }) {
  return (
    <div className={`card ${card.rarity}${dim ? " dim" : ""}`} style={{ "--subject": SUBJECT_DARK[card.subject] } as React.CSSProperties}>
      <div className="card-top">
        <span className="cost" aria-label={`Costs ${card.cost} ATP`}>{card.cost}</span>
        <span className={`card-name${card.name.length > 22 ? " long" : ""}`}>{card.name}</span>
      </div>
      <Art card={card} />
      <div className="card-type"><span>{TYPE[card.type]}, {card.group}</span></div>
      <p className="card-rules">{rulesText(card) || "No special ability."}</p>
      <div className="card-foot">
        {card.type === "unit" ? <span className="atk" aria-label={`${card.atk} attack`}>{card.atk}</span> : <span />}
        <span className="rarity">{card.rarity}</span>
        {card.type === "unit" ? <span className="hp" aria-label={`${card.hp} health`}>{card.hp}</span> : <span />}
      </div>
    </div>
  );
});

export function Fact({ card }: { card: Card }) {
  return (
    <div className="fact">
      <p>{card.fact}</p>
      <small>{subjectName(card.subject)}. Topic found in: {card.source}.</small>
    </div>
  );
}
