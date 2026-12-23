"use client";
import { copyLimit } from "@/game/cards";
import { CRAFT_PRICE } from "@/game/packs";
import type { Card } from "@/game/types";
import { update, useSave } from "@/lib/store";
import { CardView, Fact } from "./CardView";
import { Dialog } from "./Dialog";

export function CardDialog({ card, onClose }: { card: Card; onClose: () => void }) {
  const save = useSave();
  const have = save.owned[card.id] ?? 0;
  const price = CRAFT_PRICE[card.rarity];
  const full = have >= copyLimit(card);
  return (
    <Dialog label={card.name} onClose={onClose} wide>
      <div className="detail">
        <CardView card={card} />
        <div>
          <h2>{card.name}</h2>
          <Fact card={card} />
          <p>You have {have} of {copyLimit(card)}.</p>
          <div className="row">
            {!full && (
              <button
                disabled={save.credits < price}
                onClick={() => update((s) => s.credits < price ? s : { ...s, credits: s.credits - price, owned: { ...s.owned, [card.id]: (s.owned[card.id] ?? 0) + 1 } })}
              >{save.credits < price ? `Costs ${price} credits` : `Buy a copy for ${price} credits`}</button>
            )}
            <button className="primary" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
