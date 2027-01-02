import { describe, it, expect, afterEach } from 'vitest';
import { spawn } from 'child_process';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { WebSocket } from 'ws';
import { attachMultiplayer } from '../../multiplayer-server.js';
import { closeCleanly } from '../../shutdown.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

async function start(onRequest) {
    const server = createServer(onRequest);
    const wss = attachMultiplayer(server, { isWord: async () => true, singularByPlural: new Map() });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return { server, wss, address: `127.0.0.1:${server.address().port}` };
}

describe('closeCleanly', () => {
    it('finishes an open request before closing the database', async () => {
        const events = [];
        let arrived;
        const requestArrived = new Promise(resolve => { arrived = resolve; });
        const { server, wss, address } = await start((req, res) => {
            arrived();
            setTimeout(() => { events.push('answered'); res.end('saved'); }, 100);
        });
        const db = { close: done => { events.push('database closed'); done(null); } };

        const answer = fetch(`http://${address}/`).then(res => res.text());
        await requestArrived;
        await closeCleanly({ server, wss, db });

        expect(await answer).toBe('saved');
        expect(events).toEqual(['answered', 'database closed']);
    });

    it('tells players that the server is going away', async () => {
        const { server, wss, address } = await start();
        const ws = new WebSocket(`ws://${address}/multiplayer`);
        await new Promise(resolve => ws.on('open', resolve));
        const closeCode = new Promise(resolve => ws.on('close', resolve));

        await closeCleanly({ server, wss, db: { close: done => done(null) } });
        expect(await closeCode).toBe(1001);
    });

    it('does not wait forever for a request that never ends', async () => {
        let arrived;
        const requestArrived = new Promise(resolve => { arrived = resolve; });
        const { server, wss, address } = await start(() => arrived());
        const answer = fetch(`http://${address}/`).catch(() => 'cut off');
        await requestArrived;

        await closeCleanly({ server, wss, db: { close: done => done(null) }, graceMs: 50 });
        expect(await answer).toBe('cut off');
    });
});

// Windows has neither SIGTERM nor the `exec` in the start script.
describe.skipIf(process.platform === 'win32')('npm start', () => {
    let npm;

    afterEach(() => {
        // The whole group: a server that missed the signal outlives npm.
        try { process.kill(-npm.pid, 'SIGKILL'); } catch { /* already gone, as it should be */ }
    });

    it('exits without an error when told to stop', async () => {
        const env = { ...process.env, PORT: '0', SCORES_DB_PATH: ':memory:' };
        delete env.VITEST; // with it the server does not listen
        delete env.DB_PATH;
        npm = spawn('npm', ['run', 'start'], { cwd: ROOT, env, detached: true });

        let output = '';
        const exitCode = new Promise(resolve => npm.on('close', resolve));
        await new Promise((resolve, reject) => {
            const read = data => {
                output += data;
                if (output.includes('Server is running')) resolve();
            };
            npm.stdout.on('data', read);
            npm.stderr.on('data', read);
            npm.on('close', () => reject(new Error(`npm start ended early:\n${output}`)));
        });
        npm.kill('SIGTERM'); // to npm alone, as when a container is stopped

        expect(await exitCode).toBe(0);
        expect(output).toContain('Stopping the server');
        expect(output).not.toContain('npm error');
    });
});
