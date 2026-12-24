# Grand Rounds

A medical trading card game for the browser: 1,000 cards on first and second year medicine, duels against the computer or other players, packs, a deck builder and a study mode. Built with Next.js and exported as a static site. Accounts, saved progress and online duels run on Supabase; without an account, progress stays in the player's browser.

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

## Accounts and online duels

The site talks to the Supabase project named in `src/lib/backend.ts`. The key there is a publishable one, made for browsers.

- "Continue with Google" appears by itself once the Google provider is switched on in Supabase. Those players choose their own player name, so their real name is never shown.
- `supabase/migrations/`: tables and access rules. Players can read only their own rows, and only the server changes a duel.
- `src/server/`: the server side of a duel. It applies every move with the same engine as the site and sends each player a view without the other hand.
- `supabase/functions/duel/`: the Edge Function. After changing `src/server/` or `src/game/`, run `npm run server` to rebuild `rules.js`, commit it and deploy the function again.

To try it all locally you need Docker: run `npx supabase start`, then set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_KEY` to the values from `npx supabase status`. Emails sent locally appear at http://localhost:54324.

Collections and credits are saved by the player's own browser, so a determined player could give themselves cards. The moves in a duel cannot be faked.

## Where things are

- `src/game/`: rules (`engine.ts`), computer opponent (`ai.ts`), drawings (`art.ts`), decks, packs, questions
- `src/components/`, `src/app/`: the interface
- `src/components/Intro.tsx`, `src/app/intro.css`, `public/intro.mp3`: the thirty-second opening. It plays once per visit and waits for a tap where the browser blocks sound. The animation is timed to the clip, so a new clip needs new times in `intro.css`
- `.github/workflows/deploy.yml`: tests and publishes to GitHub Pages after each push to `main` (Settings > Pages > Source must be "GitHub Actions")

The clues were written for this game and are for revision only, not for patient care. No course file, book text or figure is included.
