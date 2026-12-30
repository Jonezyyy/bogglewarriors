// Tells the server how each game went, for the dashboard. Nothing personal is
// sent: the browser is known only by a random id. Never gets in the game's way.
(function (root) {
    const API = ['localhost', '127.0.0.1'].includes(location.hostname)
        ? ''
        : 'https://bogglewarriors-production.up.railway.app';
    const open = new Set();

    function randomId() {
        if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    }

    let fallbackDevice;
    function deviceId() {
        try {
            let id = localStorage.getItem('bw_play_device');
            if (!id) {
                id = randomId();
                localStorage.setItem('bw_play_device', id);
            }
            return id;
        } catch (_) {
            fallbackDevice ||= randomId();
            return fallbackDevice;
        }
    }

    function send(body) {
        // keepalive lets the request outlive the page
        fetch(`${API}/play/event`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            keepalive: true,
        }).catch(() => {});
    }

    /**
     * Begin logging a game. `id`, `found` and `rejected` carry on a resumed one;
     * `duration` returns the milliseconds played, when the game has a clock of its own.
     */
    function start({ mode, language, letters, group = false, id = randomId(), found = [], rejected = [], duration }) {
        const startedAt = Date.now();
        const device = deviceId();
        // A resumed game's word times carry on from what was already played.
        const playedBefore = duration ? duration() : 0;
        const elapsed = () => playedBefore + Date.now() - startedAt;

        const report = status => send({
            type: 'end',
            device,
            gameId: id,
            status,
            durationMs: Math.round(duration ? duration() : elapsed()),
            found,
            rejected,
        });

        send({ type: 'start', device, gameId: id, mode, language, group, letters });

        const game = {
            id,
            report,
            words: () => ({ found, rejected }),
            found(word) { found.push({ word, ms: elapsed() }); },
            rejected(word, reason) { rejected.push({ word, reason, ms: elapsed() }); },
            end(status) {
                if (!open.delete(game)) return;
                // Zen has no end of its own: leaving it is how it finishes.
                report(mode === 'zen' ? 'finished' : status);
            },
        };
        open.add(game);
        return game;
    }

    // Closing the page counts as quitting, but a page restored from cache can still finish.
    root.addEventListener('pagehide', () => open.forEach(game => game.report('quit')));

    root.PlayLog = { start };
})(window);
