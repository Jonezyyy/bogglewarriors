# Boggle Warriors Blueprint

## System Overview
A Finnish/English Boggle web game. A single Express server (`server.js`) serves
the static front-end, validates words against SQLite dictionaries, stores
scores, and mounts a date-seeded competitive mode:

- **Timed / Zen** (`index.html`, `script.js`, `styles.css`): classic play, scores in `scores`.
- **Play with friends** (`multiplayer.html`, `multiplayer.js`, `seat.js`, `multiplayer.css`, `avatars.js`, `multiplayer-server.js`, `multiplayer-room.js`): live rooms for 2–8 players over a WebSocket at `/multiplayer`; three rounds, unique-word scoring, voted bonus words. Rooms live in memory, so a restart ends running games.
- **Stupid 10** (`tietovisa.html`, `tietovisa.js`, `tietovisa-rules.js`, `tietovisa-cards.json`, `tietovisa-en.json`, `tietovisa-server.js`): pass-and-play quiz checked in the browser; only error reports and 1–5 card ratings reach the server (`POST /quiz/report`, `POST /quiz/rating`, admin `GET /quiz/reports`, `GET /quiz/ratings`). Finnish or English, picked with the flags on the start screen; `tietovisa-en.json` holds the English question and the changed strings of each card, statistics keep the Finnish option text, and cards about the Finnish language, or given away by their English names, have no English version. Each browser remembers the cards it has shown (`localStorage` key `bw_quiz_played`, oldest first): unseen cards are dealt first, then the ones seen longest ago. Terms and decisions in `docs/smart10/`.
- **Daily Challenge** (`daily.html`, `daily.js`, `daily.css`, `server-daily.js`): one shared board per Helsinki date, one submission per `uuid` per day, ranked by unique-word scoring.

- **Statistics** (`log.js`, `boggle-stats.js`, `boggle-admin.html`): Timed, Zen and Daily games are logged under a random browser id (board, finished or quit, found and rejected words); the dashboard shows them to an admin. Play with friends is not logged.

Front-end is plain browser JS (no bundler). `leaderboard.css` is shared styling.

## Local Interface & Invariants

### Server
- `server.js`: Express app. Routes: `GET /validate-word/:word`, `GET /words`, `POST /words` (admin), `POST /finnish-words` (admin), `POST /board-analysis`, `GET /leaderboard`, `GET /leaderboard/qualifies`, `POST /scores`, `GET /db-version`, `GET /health`, `GET /daily`, `GET /daily/:date`. Exports `app`, `dictionary`, `dbReady` (Promise). Also serves the whole project directory via `express.static`.
- `dictionary.js`: `loadDictionary(file)`, `createDictionary({ entries, fetch })` → `lookup(word, lang)`, `analyzeBoard(letters)`, `singularByPlural`. Every word check goes through it. `lookup` rejects when a word could not be checked; `/validate-word` then answers 503. The server does not start without the Finnish word list.
- `server-daily.js`: `registerDailyRoutes(app, scoresDb, dictionary)` → `GET /daily/board`, `POST /daily/submit`, `GET /daily/leaderboard`, `GET /daily/result`.
- `boggle-stats.js`: `registerBoggleStats(app, scoresDb, dictionary, requireAdmin)` → `POST /play/event`, admin `GET /play/stats`; `summarise(rows, now, mode)` computes the dashboard figures.
- `dated-board.js`: `createDatedBoards({ scoresDb, dictionary, table, diceSet, seedOffset })` → `boardFor`, `isValidDate`, `closesAt`, `db`; used by `server-daily.js` with table `daily_boards`.
- `backup-server.js`: `registerBackupRoute(app, scoresDb, requireAdmin)` → admin `GET /admin/backup`, a whole copy of `scores.db`. `.github/workflows/backup.yml` saves one every night, encrypted; setup and restore in `docs/backups.md`.
- `server-utils.js`: `BOARD_SIZE`, `BOARD_CELLS`, `MAX_WORD_LENGTH`, `getScoreMode`, `normalizeBoardLetters`, `buildBoardNeighbors`, `BOARD_NEIGHBORS`, `analyzeFinnishBoard`, `getTodayHelsinki`, `generateDailyBoard`, `normalizeWordForDedup`, `computeDailyScores`.
- `build-word-db.js`: offline script that reads `kaikki.org-dictionary-Finnish.jsonl` and writes `words.db` (`finnish_words`, `meta` with `version` and `word_count`).
- `check-db.js`: ad-hoc DB inspection script.
- `health.js`: `registerHealthRoutes(app, { words, scores })` → `GET /health`: 200 when both databases can be read, otherwise 503. Railway's health check path.
- `shutdown.js`: `closeCleanly({ server, wss, db, graceMs })`, run by `server.js` on `SIGTERM`: lets open requests finish (3 s at most), closes the sockets and the scores database, then the process exits with 0.
- `dev-server.js`: starts `server.js` for local work, with an in-memory scores database and the admin key `dev`.

### Shared / client
- `game-utils.js`: `calculateScore`, `isSuperseded`, `calculateTotalScore`, `validateWordLocal`, `formatTimer`, `buildFoundProgressText`, `rollDice`. The code lives in `game-utils.browser.js`, which the pages load as `window.GameUtils`; `game-utils.js` re-exports it for the server and tests.
- `dice-sets.js`: `FINNISH_DICE`, `ENGLISH_DICE`, re-exported the same way from `dice-sets.browser.js`.
- `script.js`: timed/zen game; calls `/board-analysis`, `/leaderboard`, `/leaderboard/qualifies`, `/scores`, `/validate-word`.
- `daily.js`: daily client; uses `localStorage` keys `bw_uuid`, `bw_nickname`, `bw_daily_<date>` (result), `bw_daily_progress_<date>`; calls `/daily/board`, `/daily/submit`, `/daily/leaderboard`.
- `log.js`: `window.PlayLog.start(...)`, used by `script.js` and `daily.js`; keeps its browser id in `localStorage` key `bw_play_device`.
- `.htaccess`: rewrites non-file `daily(/...)` requests to `/daily.html`.

### Invariants
- `[server.js:requireAdmin]` Admin routes return 403 unless `ADMIN_KEY` is set and matches header `x-admin-key`.
- `[server.js:POST /scores]` Zen scores are rejected (400); nickname trimmed to 20 chars; mode normalised via `getScoreMode`.
- `[dictionary.js:lookup]` Words must be 3–16 chars of `[a-zäö]`.
- `[server-daily.js:/daily/submit]` Only today's Helsinki date is accepted (future → 400, past → "closed"); words deduplicated and lowercased.
- `[server-daily.js]` Submitted words must exist in the day's analysed board; `UNIQUE(date, uuid)` gives 409 on repeat.
- `[server-utils.js]` `BOARD_SIZE` is 4.
- `[package.json:start]` Keeps `exec`: npm passes Railway's `SIGTERM` only to the shell it starts, so without `exec` the server never gets it and npm logs the stop as an error. `exec` needs a Unix shell; on Windows use `npm run dev`.

## Subdirectories & System Boundaries
- `tests/`: test-only; `tests/client` and `tests/server` run by Vitest, `tests/browser` by Playwright (`playwright.config.js`) against `dev-server.js`; no contract file.
- `images/`, `sounds/`: static assets (textures, icons, `correct_answer.mp3`, `incorrect_answer.mp3`, `tap.m4a`, `time_up.mp3`); no code.

## Global Invariants
- Dictionary data (`words.db`, opened `OPEN_READONLY`) and scores (`scores.db`) are separate databases.

## Global Side Effects
- `scores.db` (path from `SCORES_DB_PATH`, `:memory:` under tests) tables: `scores`, `daily_boards`, `daily_submissions`, `daily_word_index`, `boggle_games`. Schema is created/migrated at startup, including a one-time copy from a legacy `words.db` (`DB_PATH`).
- `words.db` tables: `finnish_words`, `meta` (created by `build-word-db.js`; no word check reads them); the `words` table read/written by `GET/POST /words` has no CREATE statement in this repo; `server.js` opens it `OPEN_READONLY`, so the admin `POST /words` and `POST /finnish-words` inserts depend on the file being writable in practice (unverified).
- Outbound HTTP to `api.dictionaryapi.dev` for English validation.
- Listens on `PORT` (default 3000) unless `VITEST` is set.
- Env vars: `PORT`, `ADMIN_KEY`, `SCORES_DB_PATH`, `DB_PATH`, `VITEST`.

## System Verification
- Run: `npm run lint`, `npm test` and `npm run test:browser`. `.github/workflows/checks.yml` runs them on every pull request.
