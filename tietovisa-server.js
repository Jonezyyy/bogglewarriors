// "Report an error" for quiz cards. The game itself runs entirely in the browser.
const MAX_REPORTS = 2000;

export function registerQuizRoutes(app, scoresDb, requireAdmin) {
    scoresDb.run(`CREATE TABLE IF NOT EXISTS quiz_reports (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        card_id    TEXT    NOT NULL,
        message    TEXT    NOT NULL,
        created_at INTEGER NOT NULL
    )`);

    app.post('/quiz/report', (req, res) => {
        const { cardId, message } = req.body ?? {};
        if (typeof cardId !== 'string' || !/^[a-z0-9-]{1,40}$/.test(cardId) || typeof message !== 'string' || !message.trim()) {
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

    app.get('/quiz/reports', requireAdmin, (req, res) => {
        scoresDb.all('SELECT * FROM quiz_reports ORDER BY id DESC', [], (err, rows) => {
            if (err) return res.status(500).json({ error: 'Database error' });
            res.json(rows);
        });
    });
}
