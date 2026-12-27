import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer } from 'http';
import { WebSocket } from 'ws';
import { attachMultiplayer } from '../../multiplayer-server.js';

let server, wss, url;
const clients = [];

beforeAll(async () => {
    server = createServer();
    wss = attachMultiplayer(server, { isWord: async () => true, singularByPlural: new Map() });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    url = `ws://127.0.0.1:${server.address().port}/multiplayer`;
});

afterAll(async () => {
    clients.forEach(ws => ws.terminate());
    wss.close();
    await new Promise(resolve => server.close(resolve));
});

async function connect() {
    const ws = new WebSocket(url);
    const inbox = [];
    ws.on('message', data => inbox.push(JSON.parse(data)));
    clients.push(ws);
    await new Promise(resolve => ws.on('open', resolve));
    return {
        ws,
        send: message => ws.send(JSON.stringify(message)),
        async next(type, match = () => true) {
            for (let i = 0; i < 200; i++) {
                const at = inbox.findIndex(m => m.type === type && match(m));
                if (at !== -1) return inbox.splice(0, at + 1).pop();
                await new Promise(resolve => setTimeout(resolve, 10));
            }
            throw new Error(`no ${type} message`);
        },
    };
}

describe('multiplayer socket', () => {
    it('creates, joins, resumes and removes players', async () => {
        const host = await connect();
        host.send({ type: 'create', name: 'Aino', avatar: 1 });
        const { code } = await host.next('joined');
        expect(code).toMatch(/^[A-Z2-9]{5}$/);

        const guest = await connect();
        guest.send({ type: 'join', code: code.toLowerCase(), name: 'Eino', avatar: 2 });
        const { token } = await guest.next('joined');
        const state = await host.next('state', m => m.players.length === 2);
        expect(state.players.map(p => p.name)).toEqual(['Aino', 'Eino']);

        guest.ws.close();
        await host.next('state', m => m.players[1].connected === false);

        const back = await connect();
        back.send({ type: 'resume', code, token });
        const resumed = await back.next('state');
        expect(resumed.you).toBe(state.players[1].id);
        expect(resumed.players[1].connected).toBe(true);

        host.send({ type: 'kick', id: resumed.you });
        expect((await back.next('gone')).message).toMatch(/removed/);
    });

    it('reports an unknown room code', async () => {
        const client = await connect();
        client.send({ type: 'join', code: 'NOPE1', name: 'x' });
        expect((await client.next('error')).message).toBe('No room with that code');
    });

    it('ignores junk', async () => {
        const client = await connect();
        client.ws.send('not json');
        client.send({ type: 'word', word: 'talo' });
        client.send({ type: 'create', name: '  ' });
        expect((await client.next('error')).message).toBe('Choose a nickname');
    });
});
