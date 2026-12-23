# Grand Rounds

A medical trading card game for the browser: 1,000 cards on first and second year medicine, duels against the computer, packs, a deck builder and a study mode. Built with Next.js and exported as a static site, so there is no server and no account. Progress is saved in the player's browser.

## Run it

Needs Node.js 20.9 or newer.

- `npm install`, then `npm run dev` opens the game on http://localhost:3000
- `npm test` checks the cards, the rules, the drawings and full computer-played matches
- `npm run build` writes the finished site to `out/`

## Change the cards

The cards are plain text in `content/`, one file per subject and one line per card:

    Name|code|clue

The code is the kind (`u` unit, `a` action, `c` condition), a letter for its ability, its cost, and `*` if it is legendary. `ug3` is a unit with Guard that costs 3. All letters are explained by `scripts/build-cards.mjs`, which turns these lines into the game's data. Attack, health, rarity and effects are worked out from the code and the name.

An optional `~word` at the end of a line is the term that was searched for in the course files. `content/sources.json` records where each topic was found. A new card needs an entry there too.

## Where things are

- `src/game/`: rules (`engine.ts`), computer opponent (`ai.ts`), drawings (`art.ts`), decks, packs, questions
- `src/components/`, `src/app/`: the interface
- `.github/workflows/deploy.yml`: tests and publishes to GitHub Pages after each push to `main` (Settings > Pages > Source must be "GitHub Actions")

The clues were written for this game and are for revision only, not for patient care. No course file, book text or figure is included.
