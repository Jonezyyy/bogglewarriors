// Health check: can the server still read both of its databases? Railway asks
// after each deployment, before it counts the new server as working.
//
// Interface
//   registerHealthRoutes(app, { words, scores }) -> GET /health
//       words, scores: the two open databases
//       200 { words: 'ok', scores: 'ok' }, or 503 with 'failed' for each
//       database that could not be read.
//
// Invariant: each check reads a real table, so a missing or damaged file does
// not pass. An empty table does.

const CHECKS = {
    words: 'SELECT 1 FROM meta LIMIT 1',
    scores: 'SELECT 1 FROM scores LIMIT 1',
};

export function registerHealthRoutes(app, databases) {
    const check = name => new Promise((resolve) => {
        databases[name].get(CHECKS[name], (err) => {
            if (err) console.error(`Health check of the ${name} database failed:`, err.message);
            resolve([name, err ? 'failed' : 'ok']);
        });
    });

    app.get('/health', async (req, res) => {
        const results = await Promise.all(Object.keys(CHECKS).map(check));
        const healthy = results.every(([, result]) => result === 'ok');
        res.set('Cache-Control', 'no-store');
        res.status(healthy ? 200 : 503).json(Object.fromEntries(results));
    });
}
