# Boggle Warriors

Browser word games (Timed, Zen, Daily, Play with friends) and the quiz Stupid 10, called `tietovisa` in code and file names. Plain JavaScript, Express and SQLite, with no build step or framework.

Read the one that fits the task:
- `README.md`: files, routes, invariants, environment variables. Update it when they change.
- `docs/coding-standards.md`: how code is written here. Read before changing code.
- `GLOSSARY.md`: terms of the word game.
- `docs/smart10/CONTEXT.md` and `docs/smart10/adr/`: quiz terms, card rules and decisions. Read before touching the quiz.

`copilot-instructions.md` is partly out of date. Where it differs from the code or `README.md`, trust those.

## Working with Joonas
- Chat, code, commits and pull requests are in English. Quiz cards are written in Finnish, with English versions in `tietovisa-en.json`.
- Open a draft pull request and ask before merging. Each merge needs its own approval.
- A merge to `main` deploys to production at once and ends any running Play with friends game, because rooms live in server memory. Say so when asking to merge.

## Stupid 10 cards
- **Never show card answers** in chat, commits, pull requests or screenshots. Joonas plays the game. Use made-up example cards, and refer to real ones by id.
- A separate agent checks every new or changed card blind, with sources. Any mismatch or missing source rejects the whole card.
- Before drafting cards, read the player ratings and error reports (`GET /quiz/ratings`, `GET /quiz/reports`, admin key needed).
- A new card also needs an entry in `tietovisa-en.json`, unless it only works in Finnish. Then add it to `finnishOnly` in `tests/client/tietovisa-rules.test.js`.

## Commands
- Install: `npm ci` (Node 22)
- Unit tests: `npm test`
- Browser tests: `npm run test:browser`. The first time on a computer, run `npx playwright install chromium`.
- Lint: `npm run lint`. Run it and both kinds of tests before every push. GitHub runs all three on every pull request.
- One file: `npx vitest run tests/client/tietovisa-rules.test.js`
- Run locally: `npm run dev`, then open http://localhost:3000. It uses a throwaway database, and the admin key is `dev`. `npm start` is for production; keep its `exec`, without which the server never hears Railway's stop signal.

## Easy to get wrong
- A page uses the local server only when it is opened from `localhost` or `127.0.0.1`. Opened as a file, from a Vercel preview or from a phone by the computer's network address, it calls production: don't submit test scores there.
- Railway runs the server. Vercel serves only the static files listed in `buildCommand` in `vercel.json`. Add new browser files there and keep the command within 256 characters (251 now).
- Don't change the dice in `dice-sets.browser.js`. They match the physical game.
