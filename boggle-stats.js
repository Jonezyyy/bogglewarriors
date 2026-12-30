// Anonymous play log for the word game (Classic, Zen, Daily) and the figures
// the dashboard shows from it. One row per game; a browser is known only by a
// random id.
import { calculateWordScore, normalizeBoardLetters, normalizeWordForDedup, rateBoard } from './server-utils.js';

const MAX_GAMES = 200000;
const MAX_FOUND = 300;
const MAX_REJECTED = 100;
const MAX_MS = 60 * 60 * 1000;
const ID = /^[a-z0-9-]{8,40}$/;
const WORD = /^[a-zåäö]{1,16}$/;
const MODES = ['classic', 'zen', 'daily'];
const REASONS = ['short', 'duplicate', 'unknown', 'plural', 'error'];

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const REPLAY_WINDOW = 30 * MINUTE;
// A game that never reported an end counts as quit once it is this old.
const ABANDONED_AFTER = 10 * MINUTE;

const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Helsinki' });
const helsinkiDay = time => dayFormat.format(time);

const isMs = ms => Number.isInteger(ms) && ms >= 0;
const clampMs = ms => (isMs(ms) ? Math.min(ms, MAX_MS) : null);

/** The share of `part` in `whole` as a whole percent, null when there is nothing to share. */
const percent = (part, whole) => (whole ? Math.round(100 * part / whole) : null);

/**
 * Everything the dashboard shows. `rows` are boggle_games rows. `mode` narrows
 * which games are counted, but a follow-up game in any mode counts as coming back.
 */
export function summarise(rows, now, mode = null) {
    const byDevice = new Map();
    for (const row of [...rows].sort((a, b) => a.started_at - b.started_at)) {
        if (!byDevice.has(row.device)) byDevice.set(row.device, []);
        byDevice.get(row.device).push({ ...row, day: helsinkiDay(row.started_at) });
    }

    const blank = () => ({
        games: 0, replayBase: 0, replayed: 0, weekBase: 0, returned: 0,
        quitBase: 0, quit: 0, shareBase: 0, share: 0,
    });
    const stars = new Map();
    const modes = new Map();
    const days = new Map();
    const found = new Map();
    const rejected = new Map();
    const counted = [];
    const devices = new Set();

    const addWord = (map, key, extra, device) => {
        if (!map.has(key)) map.set(key, { ...extra, count: 0, devices: new Set() });
        const entry = map.get(key);
        entry.count++;
        entry.devices.add(device);
    };

    for (const [device, games] of byDevice) {
        games.forEach((game, i) => {
            if (mode && game.mode !== mode) return;
            counted.push(game);
            devices.add(device);

            const key = game.stars ?? 0;
            if (!stars.has(key)) stars.set(key, blank());
            const bucket = stars.get(key);
            bucket.games++;
            const modeKey = `${game.mode} ${game.language}`;
            if (!modes.has(modeKey)) {
                modes.set(modeKey, {
                    mode: game.mode, language: game.language, games: 0, devices: new Set(),
                    played: 0, words: 0, score: 0,
                });
            }
            const split = modes.get(modeKey);
            split.games++;
            split.devices.add(device);
            if (!days.has(game.day)) days.set(game.day, { games: 0, devices: new Set(), fresh: new Set() });
            const day = days.get(game.day);
            day.games++;
            day.devices.add(device);
            if (games[0].day === game.day) day.fresh.add(device);

            const later = games.slice(i + 1);
            const endedAt = game.ended_at ?? game.started_at;
            if (now - endedAt >= REPLAY_WINDOW) {
                bucket.replayBase++;
                if (later.some(g => g.started_at <= endedAt + REPLAY_WINDOW)) bucket.replayed++;
            }
            if (now - game.started_at >= 7 * DAY) {
                bucket.weekBase++;
                if (later.some(g => g.day > game.day && g.started_at - game.started_at <= 7 * DAY)) bucket.returned++;
            }
            // Zen has no clock, so leaving it is not quitting.
            const settled = game.status !== 'started' || now - game.started_at >= ABANDONED_AFTER;
            if (game.mode !== 'zen' && settled) {
                bucket.quitBase++;
                if (game.status !== 'finished') bucket.quit++;
            }
            // Leaving is how Zen ends, but one left without a word was not played.
            const played = game.mode === 'zen'
                ? game.status !== 'started' && game.word_count > 0
                : game.status === 'finished';
            if (played) {
                split.played++;
                split.words += game.word_count;
                split.score += game.score;
                if (game.possible_words) {
                    bucket.shareBase++;
                    bucket.share += game.word_count / game.possible_words;
                }
            }

            const { language } = game;
            for (const { word } of JSON.parse(game.found ?? '[]')) {
                addWord(found, `${language} ${word}`, { word, language }, device);
            }
            for (const { word, reason } of JSON.parse(game.rejected ?? '[]')) {
                addWord(rejected, `${language} ${reason} ${word}`, { word, language, reason }, device);
            }
        });
    }

    const today = helsinkiDay(now);
    const retention = [1, 7, 30].map(n => {
        let base = 0;
        let back = 0;
        for (const device of devices) {
            const games = byDevice.get(device);
            const first = games[0];
            const age = (Date.parse(today) - Date.parse(first.day)) / DAY;
            if (age <= n) continue; // the window is still open
            base++;
            if (games.some(g => {
                const gap = (Date.parse(g.day) - Date.parse(first.day)) / DAY;
                return gap > 0 && gap <= n;
            })) back++;
        }
        return { days: n, devices: base, returned: percent(back, base) };
    });

    const top = map => [...map.values()]
        .map(e => ({ ...e, devices: e.devices.size }))
        .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'fi'))
        .slice(0, 200);

    return {
        totals: {
            games: counted.length,
            devices: devices.size,
            since: counted.length ? Math.min(...counted.map(g => g.started_at)) : null,
        },
        modes: [...modes.values()].sort((a, b) => b.games - a.games).map(m => ({
            mode: m.mode,
            language: m.language,
            games: m.games,
            devices: m.devices.size,
            played: percent(m.played, m.games),
            words: m.played ? Math.round(10 * m.words / m.played) / 10 : null,
            score: m.played ? Math.round(10 * m.score / m.played) / 10 : null,
        })),
        stars: [...stars].sort(([a], [b]) => a - b).map(([rating, b]) => ({
            stars: rating || null,
            games: b.games,
            replayBase: b.replayBase,
            replayed: percent(b.replayed, b.replayBase),
            weekBase: b.weekBase,
            returned: percent(b.returned, b.weekBase),
            quit: percent(b.quit, b.quitBase),
            share: b.shareBase ? Math.round(100 * b.share / b.shareBase) : null,
        })),
        days: [...days].sort(([a], [b]) => b.localeCompare(a)).slice(0, 30)
            .map(([date, d]) => ({ date, games: d.games, devices: d.devices.size, newDevices: d.fresh.size })),
        retention,
        found: top(found),
        rejected: top(rejected),
        boards: counted.sort((a, b) => b.started_at - a.started_at).slice(0, 200).map(g => ({
            at: g.started_at, mode: g.mode, language: g.language, letters: g.letters, stars: g.stars,
            possibleWords: g.possible_words, words: g.word_count, score: g.score, status: g.status,
        })),
    };
}

export function registerBoggleStats(app, scoresDb, dictionary, requireAdmin) {
    const { singularByPlural } = dictionary;

    scoresDb.run(`CREATE TABLE IF NOT EXISTS boggle_games (
        game_id        TEXT    PRIMARY KEY,
        device         TEXT    NOT NULL,
        mode           TEXT    NOT NULL,
        language       TEXT    NOT NULL,
        group_play     INTEGER NOT NULL DEFAULT 0,
        letters        TEXT    NOT NULL,
        stars          INTEGER,
        possible_words INTEGER,
        max_score      INTEGER,
        status         TEXT    NOT NULL DEFAULT 'started',
        started_at     INTEGER NOT NULL,
        ended_at       INTEGER,
        duration_ms    INTEGER,
        score          INTEGER,
        word_count     INTEGER,
        found          TEXT,
        rejected       TEXT
    )`);

    const get = (sql, params) => new Promise((resolve, reject) =>
        scoresDb.get(sql, params, (err, row) => (err ? reject(err) : resolve(row))));
    const all = sql => new Promise((resolve, reject) =>
        scoresDb.all(sql, [], (err, rows) => (err ? reject(err) : resolve(rows))));
    const run = (sql, params) => new Promise((resolve, reject) =>
        scoresDb.run(sql, params, function (err) { if (err) reject(err); else resolve(this.changes); }));

    async function startGame(body, res) {
        const { device, gameId, mode, language, group } = body;
        const letters = normalizeBoardLetters(body.letters);
        if (!MODES.includes(mode) || !['fi', 'en'].includes(language) || !letters) {
            return res.status(400).json({ error: 'Invalid game' });
        }
        // Only the Finnish word list is on hand, so only Finnish boards get a rating.
        let rating = null;
        let maxScore = null;
        if (language === 'fi') {
            const analysis = dictionary.analyzeBoard(letters);
            rating = rateBoard(analysis.words, singularByPlural);
            maxScore = analysis.maxScore;
        }
        // IGNORE: a resumed Daily game reports its start again.
        await run(
            `INSERT OR IGNORE INTO boggle_games
                 (game_id, device, mode, language, group_play, letters, stars, possible_words, max_score, started_at)
             SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM boggle_games) < ?`,
            [gameId, device, mode, language, group ? 1 : 0, letters.join(''), rating?.stars ?? null,
                rating?.possibleWords ?? null, maxScore, Date.now(), MAX_GAMES]
        );
        return res.status(201).json({ ok: true });
    }

    async function endGame(body, res) {
        const { device, gameId, status, durationMs, found, rejected } = body;
        if (!['finished', 'quit'].includes(status) || !Array.isArray(found) || !Array.isArray(rejected)) {
            return res.status(400).json({ error: 'Invalid result' });
        }
        const game = await get('SELECT letters, language FROM boggle_games WHERE game_id = ? AND device = ?', [gameId, device]);
        if (!game) return res.status(404).json({ error: 'Unknown game' });

        const onBoard = game.language === 'fi'
            ? new Set(dictionary.analyzeBoard([...game.letters]).words.map(w => w.word))
            : null;
        const words = new Map();
        for (const entry of found.slice(0, MAX_FOUND)) {
            const word = entry?.word;
            if (typeof word !== 'string' || !WORD.test(word) || (onBoard && !onBoard.has(word))) continue;
            words.set(word, { word, ms: clampMs(entry.ms) });
        }
        const misses = rejected.slice(0, MAX_REJECTED)
            .filter(e => typeof e?.word === 'string' && WORD.test(e.word) && REASONS.includes(e.reason))
            .map(e => ({ word: e.word, reason: e.reason, ms: clampMs(e.ms) }));
        // A singular and its plural count once, at the higher score.
        const best = new Map();
        for (const word of words.keys()) {
            const root = normalizeWordForDedup(word, singularByPlural);
            best.set(root, Math.max(best.get(root) ?? 0, calculateWordScore(word)));
        }
        const score = [...best.values()].reduce((sum, n) => sum + n, 0);

        // A finished game is final; a quit one may still be resumed and finished.
        await run(
            `UPDATE boggle_games SET status = ?, ended_at = ?, duration_ms = ?, score = ?, word_count = ?, found = ?, rejected = ?
             WHERE game_id = ? AND device = ? AND status != 'finished'`,
            [status, Date.now(), clampMs(durationMs), score, best.size,
                JSON.stringify([...words.values()]), JSON.stringify(misses), gameId, device]
        );
        return res.status(201).json({ ok: true });
    }

    app.post('/play/event', async (req, res) => {
        const body = req.body ?? {};
        const { type, device, gameId } = body;
        if (!['start', 'end'].includes(type) || typeof device !== 'string' || !ID.test(device)
            || typeof gameId !== 'string' || !ID.test(gameId)) {
            return res.status(400).json({ error: 'Invalid event' });
        }
        try {
            await (type === 'start' ? startGame : endGame)(body, res);
        } catch (err) {
            console.error('Play log failed:', err.message);
            res.status(500).json({ error: 'Database error' });
        }
    });

    app.get('/play/stats', requireAdmin, async (req, res) => {
        const mode = MODES.includes(req.query.mode) ? req.query.mode : null;
        try {
            res.json(summarise(await all('SELECT * FROM boggle_games'), Date.now(), mode));
        } catch (err) {
            console.error('Play statistics failed:', err.message);
            res.status(500).json({ error: 'Database error' });
        }
    });
}
