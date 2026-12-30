// Error reports, 1-5 ratings and anonymous play events for quiz cards. The game
// itself runs in the browser.
import { readFileSync } from 'fs';

const MAX_EVENTS = 500000;
const MAX_MS = 10 * 60 * 1000;
const DEVICE_ID = /^[a-z0-9-]{8,40}$/;
const MAX_REPORTS = 2000;
const MAX_RATINGS = 20000;
const CARD_ID = /^[a-z0-9-]{1,40}$/;

const cards = JSON.parse(readFileSync(new URL('./tietovisa-cards.json', import.meta.url), 'utf8'));
const optionsByCard = new Map(cards.map(c => [c.id, new Set(c.options.map(o => o.text))]));
const knownAreas = new Set(cards.flatMap(c => c.areas));

const isCount = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const isTime = ms => isCount(ms, Number.MAX_SAFE_INTEGER);

/** The columns to store for an event, or null if it is not one the game sends.
    Only real cards, options and areas get in, so the statistics stay readable. */
function eventRow(body) {
    const { type, device, cardId, option, correct, opened, ms, areas, rounds, players } = body ?? {};
    if (typeof device !== 'string' || !DEVICE_ID.test(device)) return null;
    const row = { type, device };
    if (type === 'game' || type === 'finish') {
        const valid = Array.isArray(areas) && areas.length > 0 && new Set(areas).size === areas.length
            && areas.every(a => knownAreas.has(a)) && isCount(rounds, 100) && isCount(players, 8);
        return valid ? { ...row, areas: areas.join(','), rounds, players } : null;
    }
    const options = optionsByCard.get(cardId);
    if (!options) return null;
    row.card_id = cardId;
    if (type === 'show' || type === 'swap') return row;
    if ((type !== 'answer' && type !== 'pass') || !isCount(opened, 100) || !isTime(ms)) return null;
    Object.assign(row, { opened, ms: Math.min(ms, MAX_MS) });
    if (type === 'pass') return row;
    if (!options.has(option) || typeof correct !== 'boolean') return null;
    return { ...row, option, correct: Number(correct) };
}

export function registerQuizRoutes(app, scoresDb, requireAdmin) {
    scoresDb.run(`CREATE TABLE IF NOT EXISTS quiz_reports (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        card_id    TEXT    NOT NULL,
        message    TEXT    NOT NULL,
        created_at INTEGER NOT NULL
    )`);

    app.post('/quiz/report', (req, res) => {
        const { cardId, message } = req.body ?? {};
        if (typeof cardId !== 'string' || !CARD_ID.test(cardId) || typeof message !== 'string' || !message.trim()) {
            return res.status(400).json({ error: 'cardId and message are required' });
        }
        // The cap is part of the INSERT so parallel requests cannot overshoot it.
        scoresDb.run(
            `INSERT INTO quiz_reports (card_id, message, created_at)
             SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM quiz_reports) < ?`,
            [cardId, message.trim().slice(0, 300), Date.now(), MAX_REPORTS],
            function (err) {
                if (err) return res.status(500).json({ error: 'Database error' });
                if (this.changes === 0) return res.status(429).json({ error: 'Too many reports' });
                res.status(201).json({ ok: true });
            }
        );
    });

    scoresDb.run(`CREATE TABLE IF NOT EXISTS quiz_ratings (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        card_id    TEXT    NOT NULL,
        rating     INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    )`);

    app.post('/quiz/rating', (req, res) => {
        const { cardId, rating } = req.body ?? {};
        if (typeof cardId !== 'string' || !CARD_ID.test(cardId) || !Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'cardId and a rating from 1 to 5 are required' });
        }
        scoresDb.run(
            `INSERT INTO quiz_ratings (card_id, rating, created_at)
             SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM quiz_ratings) < ?`,
            [cardId, rating, Date.now(), MAX_RATINGS],
            function (err) {
                if (err) return res.status(500).json({ error: 'Database error' });
                if (this.changes === 0) return res.status(429).json({ error: 'Too many ratings' });
                res.status(201).json({ ok: true });
            }
        );
    });

    scoresDb.run(`CREATE TABLE IF NOT EXISTS quiz_events (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        type       TEXT    NOT NULL,
        device     TEXT    NOT NULL,
        card_id    TEXT,
        option     TEXT,
        correct    INTEGER,
        opened     INTEGER,
        ms         INTEGER,
        areas      TEXT,
        rounds     INTEGER,
        players    INTEGER,
        created_at INTEGER NOT NULL
    )`);

    app.post('/quiz/event', (req, res) => {
        const row = eventRow(req.body);
        if (!row) return res.status(400).json({ error: 'Invalid event' });
        const columns = [...Object.keys(row), 'created_at'];
        scoresDb.run(
            `INSERT INTO quiz_events (${columns.join(', ')})
             SELECT ${columns.map(() => '?').join(', ')}
             WHERE (SELECT COALESCE(MAX(id), 0) FROM quiz_events) < ?`,
            [...Object.values(row), Date.now(), MAX_EVENTS],
            function (err) {
                if (err) return res.status(500).json({ error: 'Database error' });
                if (this.changes === 0) return res.status(429).json({ error: 'Event log is full' });
                res.status(201).json({ ok: true });
            }
        );
    });

    const all = sql => new Promise((resolve, reject) =>
        scoresDb.all(sql, [], (err, rows) => (err ? reject(err) : resolve(rows))));

    // Totals per card, per option and per chosen area, for the admin page.
    app.get('/quiz/stats', requireAdmin, async (req, res) => {
        try {
            const [totals, cardRows, optionRows, gameRows] = await Promise.all([
                all(`SELECT COUNT(*) AS events, COUNT(DISTINCT device) AS devices,
                            SUM(type = 'game') AS games, MIN(created_at) AS since FROM quiz_events`),
                all(`SELECT card_id, SUM(type = 'show') AS shows,
                            COUNT(DISTINCT CASE WHEN type = 'show' THEN device END) AS devices,
                            SUM(type = 'answer') AS answers, COALESCE(SUM(correct), 0) AS correct,
                            SUM(type = 'pass') AS passes, SUM(type = 'swap') AS swaps,
                            ROUND(AVG(CASE WHEN type = 'answer' THEN ms END)) AS answer_ms
                     FROM quiz_events WHERE card_id IS NOT NULL GROUP BY card_id`),
                all(`SELECT card_id, option, COUNT(*) AS answers, SUM(correct) AS correct
                     FROM quiz_events WHERE type = 'answer' GROUP BY card_id, option`),
                all(`SELECT type, areas, COUNT(*) AS count FROM quiz_events
                     WHERE areas IS NOT NULL GROUP BY type, areas`),
            ]);
            const areas = {};
            for (const { type, areas: list, count } of gameRows) {
                for (const area of list.split(',')) {
                    areas[area] ??= { games: 0, finished: 0 };
                    areas[area][type === 'game' ? 'games' : 'finished'] += count;
                }
            }
            res.json({ totals: { ...totals[0], limit: MAX_EVENTS }, cards: cardRows, options: optionRows, areas });
        } catch (err) {
            console.error('Quiz statistics failed:', err.message);
            res.status(500).json({ error: 'Database error' });
        }
    });

    // One row per card, worst first: what to drop and what to write more of.
    app.get('/quiz/ratings', requireAdmin, (req, res) => {
        scoresDb.all(
            `SELECT card_id, COUNT(*) AS count, ROUND(AVG(rating), 2) AS average, SUM(rating = 1) AS ones
             FROM quiz_ratings GROUP BY card_id ORDER BY average, card_id`,
            [], (err, rows) => {
                if (err) return res.status(500).json({ error: 'Database error' });
                res.json(rows);
            });
    });

    app.get('/quiz/reports', requireAdmin, (req, res) => {
        scoresDb.all('SELECT * FROM quiz_reports ORDER BY id DESC', [], (err, rows) => {
            if (err) return res.status(500).json({ error: 'Database error' });
            res.json(rows);
        });
    });
}
