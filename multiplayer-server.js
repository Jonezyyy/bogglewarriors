// WebSocket front of multiplayer-room.js. Rooms live in memory only.

import { randomInt, randomUUID } from 'crypto';
import { WebSocketServer } from 'ws';
import { Room } from './multiplayer-room.js';

export const MULTIPLAYER_PATH = '/multiplayer';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 5;
const MAX_ROOMS = 500;
const EMPTY_ROOM_MS = 5 * 60 * 1000;
const PING_MS = 15000;
const MESSAGES_PER_SECOND = 20;

export function attachMultiplayer(server, { isWord, singularByPlural, emptyRoomMs = EMPTY_ROOM_MS }) {
    const rooms = new Map(); // code -> { room, sockets: Map<id, ws>, tokens: Map<token, id>, expiry }
    const wss = new WebSocketServer({ server, path: MULTIPLAYER_PATH, maxPayload: 1024 });

    const send = (ws, message) => {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
    };

    function createEntry() {
        let code;
        do {
            code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
        } while (rooms.has(code));

        const entry = { code, sockets: new Map(), tokens: new Map(), expiry: null };
        entry.room = new Room({
            code,
            isWord,
            singularByPlural,
            onChange: () => {
                for (const [id, ws] of entry.sockets) send(ws, entry.room.snapshot(id));
            },
        });
        rooms.set(code, entry);
        return entry;
    }

    function scheduleExpiry(entry) {
        clearTimeout(entry.expiry);
        if (entry.sockets.size > 0) return;
        entry.expiry = setTimeout(() => {
            entry.room.destroy();
            rooms.delete(entry.code);
        }, emptyRoomMs);
    }

    function seat(ws, entry, id, token) {
        entry.sockets.get(id)?.close(4000, 'replaced');
        entry.sockets.set(id, ws);
        clearTimeout(entry.expiry);
        ws.entry = entry;
        ws.playerId = id;
        send(ws, { type: 'joined', code: entry.code, token });
        send(ws, entry.room.snapshot(id));
    }

    function unseat(ws) {
        ws.entry = null;
        ws.playerId = null;
    }

    function enter(ws, entry, message) {
        const clientId = typeof message.client === 'string' ? message.client.slice(0, 64) : null;
        const result = entry.room.join(message.name, message.avatar, clientId);
        if (result.error) return send(ws, { type: 'error', message: result.error });
        const token = randomUUID();
        entry.tokens.set(token, result.player.id);
        seat(ws, entry, result.player.id, token);
    }

    async function handle(ws, message) {
        const { entry, playerId } = ws;

        if (!entry) {
            if (message.type === 'create') {
                if (rooms.size >= MAX_ROOMS) return send(ws, { type: 'error', message: 'The server is full, try again soon' });
                const created = createEntry();
                enter(ws, created, message);
                if (!ws.entry) rooms.delete(created.code);
                return;
            }
            const found = rooms.get(String(message.code ?? '').toUpperCase());
            if (message.type === 'join') {
                if (!found) return send(ws, { type: 'error', message: 'No room with that code' });
                return enter(ws, found, message);
            }
            if (message.type === 'resume') {
                const id = found?.tokens.get(message.token);
                if (id === undefined || !found.room.players.has(id)) return send(ws, { type: 'gone' });
                // A fresh tab must not steal a seat that is in use elsewhere.
                if (message.passive && found.sockets.has(id)) return send(ws, { type: 'gone' });
                // Take the socket slot first so the snapshot reaches this player.
                found.sockets.get(id)?.close(4000, 'replaced');
                found.sockets.delete(id);
                found.room.reconnect(id);
                return seat(ws, found, id, message.token);
            }
            return;
        }

        const { room } = entry;
        switch (message.type) {
            case 'configure': return room.configure(playerId, message);
            case 'ready': return room.setReady(playerId, message.ready);
            case 'force': return room.forceContinue(playerId);
            case 'word': return send(ws, { type: 'word', ...await room.submit(playerId, message.word) });
            case 'tag': return room.tag(playerId, message.word, message.tagged);
            case 'vote': return room.vote(playerId, message.owner, message.word, message.agree);
            case 'again': return room.playAgain(playerId);
            case 'react':
                if (room.react(playerId, message.emoji)) {
                    for (const other of entry.sockets.values()) {
                        send(other, { type: 'reaction', from: playerId, emoji: message.emoji });
                    }
                }
                return;
            case 'kick': {
                const target = entry.sockets.get(message.id);
                if (!room.kick(playerId, message.id)) return;
                if (target) {
                    entry.sockets.delete(message.id);
                    unseat(target);
                    send(target, { type: 'gone', message: 'The host removed you from the room' });
                }
                return;
            }
            case 'leave':
                entry.sockets.delete(playerId);
                unseat(ws);
                room.remove(playerId);
                scheduleExpiry(entry);
                return;
        }
    }

    wss.on('connection', ws => {
        ws.isAlive = true;
        let windowStart = 0;
        let count = 0;
        ws.on('pong', () => { ws.isAlive = true; });
        ws.on('error', () => ws.terminate());
        ws.on('message', data => {
            const now = Date.now();
            if (now - windowStart > 1000) { windowStart = now; count = 0; }
            if (++count > MESSAGES_PER_SECOND) return;

            let message;
            try { message = JSON.parse(data); } catch { return; }
            if (!message || typeof message.type !== 'string') return;
            handle(ws, message).catch(err => console.error('Multiplayer error:', err));
        });
        ws.on('close', () => {
            const { entry, playerId } = ws;
            if (!entry || entry.sockets.get(playerId) !== ws) return;
            entry.sockets.delete(playerId);
            entry.room.disconnect(playerId);
            scheduleExpiry(entry);
        });
    });

    // Phones drop connections without saying goodbye.
    const heartbeat = setInterval(() => {
        for (const ws of wss.clients) {
            if (!ws.isAlive) { ws.terminate(); continue; }
            ws.isAlive = false;
            ws.ping();
        }
    }, PING_MS);

    wss.on('close', () => {
        clearInterval(heartbeat);
        for (const entry of rooms.values()) {
            clearTimeout(entry.expiry);
            entry.room.destroy();
        }
        rooms.clear();
    });

    return wss;
}
