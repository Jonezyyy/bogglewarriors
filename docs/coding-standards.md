# Coding standards

These describe what most of the code already does. `npm run lint` checks the ones a linter can (`eslint.config.js`); follow the rest by hand. Older code that differs is fixed when you work on it anyway, not in a separate clean-up.

## Basics
- Plain JavaScript. No TypeScript, bundler, UI framework or front-end npm packages.
- The server and tests are ES modules. Browser files are classic scripts loaded with `<script src>`.
- 4 spaces, semicolons, `const` by default and `let` when needed, never `var`. Use `===`.
- Single quotes in JavaScript. `script.js` is older and uses double quotes: keep them there, so that diffs stay small.
- Code, comments and commit messages are in English.

## Linter
- Older problems are listed in `eslint-suppressions.json` and don't fail the run; new ones do. After fixing an old one, run `npx eslint . --prune-suppressions`.
- Don't add to that list or switch a rule off to get a pass. If a rule is wrong for one line, disable it there with a comment saying why.
- A new browser script goes in `BROWSER_FILES`, and its global in `PAGE_GLOBALS`, in `eslint.config.js`.
- Scripts written inside the admin HTML pages are not checked.

## Names
- `camelCase` for functions, variables and new element ids; `PascalCase` for classes and browser globals (`GameUtils`, `Seat`); `UPPER_SNAKE_CASE` for fixed values, with the unit at the end (`PING_MS`).
- `kebab-case` for files and CSS classes, `snake_case` for database tables and columns.
- `localStorage` and `sessionStorage` keys start with `bw_`.
- Use the terms in `GLOSSARY.md` and `docs/smart10/CONTEXT.md`.

## Structure
- Keep rules apart from the page and the network, so they can be tested alone: `tietovisa-rules.js`, `multiplayer-room.js`, `seat.js`.
- New browser modules are wrapped in `(function (root) { ... })` and add one global. Code shared with the server lives in the browser file, and a small ES module re-exports it, as `game-utils.js` does. Never keep two copies.
- New groups of routes go in their own file as `registerXRoutes(app, scoresDb, ...)`, mounted in `server.js`.
- Pass in what a module depends on (`fetch`, sockets, storage), so tests can replace it.

## Comments
- Start a module with what it is for. If other files use it, list its interface and invariants, as `seat.js` does.
- Otherwise explain why, not what. Use `/** */` for functions whose behaviour the name doesn't tell.

## Server
- Check every request field's type, length and range first. Answer 400 with `{ error: '...' }`.
- On an unexpected failure, log it with `console.error` and answer with a fixed text. Don't send `err.message` to the browser; some older routes in `server.js` still do.
- "Could not check" is not "no": answer 503, as `/validate-word` does.
- SQL values always go in as `?` parameters. Create tables with `CREATE TABLE IF NOT EXISTS`.
- Put a limit on anything the public can add to, as the `MAX_` constants do.
- Dates of daily games are Helsinki dates.

## Browser
- A page that calls the server uses the same `API` line as `daily.js`, so that local games stay local.
- Use `async`/`await` with `try`/`catch`, and tell the player when something they asked for fails. An empty `catch` needs a comment saying why that is safe.
- Put text on the page with `textContent`. If you build HTML, escape everything that came from a player or the server.
- Anything you can tap is a real `<button>` or link, with an `aria-label` if it has no text.
- When you change a script or stylesheet, raise its `?v=` number on every page that loads it.

## Texts
- The word games' interface is in English. Stupid 10 is in Finnish and English: add each text to both languages in `tietovisa.js`.
- Page titles and descriptions for search engines are in Finnish.

## CSS
- Use the variables in `styles.css`, or the quiz's own in `tietovisa.css`, before adding a new colour or size. Check light and dark mode.
- Mark sections with `/* ─── Name ─── */`.
- Tablet and TV sizes go in `tablet.css`, which loads last.
- New movement must stop under `prefers-reduced-motion`.

## Tests
- Vitest for code, in `tests/client` or `tests/server`, named after the file they test. Test names say what happens: `it('keeps a removed player out')`.
- New rules, routes and fixed bugs get a test. Don't test against the network or the real `scores.db`.
- Playwright for whole pages, in `tests/browser`. Import `test` from `fixtures.js`: it fails a test whose page throws or calls any other server. Use made-up quiz cards there.
- Quiz tests name only the card id when they fail, never the answer.

## Commits
- Say what changes for the player or the code, in the imperative: `Keep unopened quiz answers visible`. Add a body when the reason isn't obvious.
