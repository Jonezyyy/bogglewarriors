// Error reports and 1-5 ratings for quiz cards. The game itself runs in the browser.
const MAX_REPORTS = 2000;
const MAX_RATINGS = 20000;
const CARD_ID = /^[a-z0-9-]{1,40}$/;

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
