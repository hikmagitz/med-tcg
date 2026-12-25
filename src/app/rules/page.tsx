import type { Metadata } from "next";
import { KEYWORD_TEXT, keywordName } from "@/game/cards";
import type { Keyword } from "@/game/types";

export const metadata: Metadata = { title: "Rules" };

export default function Rules() {
  return (
    <article className="prose">
      <h1>How to play</h1>
      <p>Both players start with 30 vitality. Bring your opponent to zero to win.</p>
      <h2>Your turn</h2>
      <ol>
        <li>Your maximum ATP goes up by one, to at most 10, and refills. You draw a card.</li>
        <li>You may take one knowledge check. A right answer gives 1 extra ATP for this turn; a wrong one costs nothing.</li>
        <li>Play any cards you can pay for. You can have 5 units on the table and 8 cards in hand.</li>
        <li>Attack once with each unit that was already on the table. Units that fight deal damage to each other.</li>
        <li>End your turn.</li>
      </ol>
      <h2>Three kinds of card</h2>
      <dl>
        <dt>Unit</dt><dd>Stays on the table and fights. The left number is attack, the right number is health.</dd>
        <dt>Action</dt><dd>Works once, then it is gone.</dd>
        <dt>Condition</dt><dd>A disease you give to your opponent. It acts at the start of each of their turns until it runs out or is cured. A player can have 4 at once.</dd>
      </dl>
      <h2>Keywords</h2>
      <dl>
        {(Object.keys(KEYWORD_TEXT) as Keyword[]).map((k) => <div key={k}><dt>{keywordName(k)}</dt><dd>{KEYWORD_TEXT[k]}</dd></div>)}
        <dt>Stunned</dt><dd>Misses its next turn to attack.</dd>
      </dl>
      <h2>Decks and collection</h2>
      <p>A deck has 30 cards from one or two subjects, with up to 2 copies of a card and 1 of a legendary. If your deck runs out, each draw hurts you: 1 damage, then 2, then 3.</p>
      <p>You get one free pack every day, and you choose its subject. A new one comes at midnight, and missed days do not add up.</p>
      <p>Duels and right answers earn credits. Spend them on packs, or on one exact card you want.</p>
      <h2>Playing against other people</h2>
      <p>With a free account you can meet a random opponent or invite a friend with a code. Each turn lasts 90 seconds. If you run out of time your turn ends, and missing two turns in a row loses the duel. You can close the page and come back while the duel is still running.</p>
      <h2>About the medicine</h2>
      <p>The clues are short study notes written for this game. They are for revision, not for treating patients, and your lecture takes priority if the two differ. Without an account your progress is saved in this browser only. With one it follows you to any device.</p>
    </article>
  );
}
