import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createServer } from 'http';
import { WebSocket } from 'ws';
import { attachMultiplayer } from '../../multiplayer-server.js';
import '../../seat.js';

const { Seat } = globalThis;
const KEY = 'bw_mp_session';
const PLAYER = { name: 'Aino', avatar: 1 };
const SAVED = JSON.stringify({ code: 'ABCDE', token: 't1' });

function memory(initial = {}) {
    const items = new Map(Object.entries(initial));
    return {
        getItem: key => items.get(key) ?? null,
        setItem: (key, value) => items.set(key, String(value)),
        removeItem: key => items.delete(key),
    };
}

class FakeSocket {
    readyState = 0;
    sent = [];
    handlers = {};
    addEventListener(type, handler) { this.handlers[type] = handler; }
    send(data) { this.sent.push(JSON.parse(data)); }
    // What the server or the network does to it:
    open() { this.readyState = 1; this.handlers.open(); }
    receive(message) { this.handlers.message({ data: JSON.stringify(message) }); }
    drop(code = 1006) { this.readyState = 3; this.handlers.close({ code }); }
}

/** A Seat with a fake socket; `tab` and `shared` are what is already stored. */
function setup({ tab, shared = tab } = {}) {
    const sockets = [];
    const statuses = [];
    const messages = [];
    const tabStorage = memory(tab ? { [KEY]: tab } : {});
    const sharedStorage = memory(shared ? { [KEY]: shared } : {});
    const seat = Seat.create({
        openSocket: () => { sockets.push(new FakeSocket()); return sockets.at(-1); },
        tabStorage,
        sharedStorage,
        clientId: () => 'me',
        onMessage: message => messages.push(message),
        onStatus: status => statuses.push(status),
    });
    return {
        seat, sockets, statuses, messages,
        socket: () => sockets.at(-1),
        status: () => statuses.at(-1),
        stored: () => [tabStorage.getItem(KEY), sharedStorage.getItem(KEY)],
    };
}

function seated(options) {
    const t = setup(options);
    t.seat.create(PLAYER);
    t.socket().open();
    t.socket().receive({ type: 'joined', code: 'ABCDE', token: 't1' });
    t.socket().receive({ type: 'state', code: 'ABCDE' });
    return t;
}

/** Fails every reconnection until the Seat stops trying. */
function exhaust(t) {
    for (let before = -1; before !== t.sockets.length;) {
        before = t.sockets.length;
        t.socket().drop();
        vi.advanceTimersByTime(4000);
    }
}

describe('Seat', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it('does nothing without a saved seat, or for an invite to another room', () => {
        const fresh = setup();
        fresh.seat.open('');
        const other = setup({ tab: SAVED });
        other.seat.open('ZZZZZ');
        expect([fresh.sockets.length, other.sockets.length]).toEqual([0, 0]);
    });

    it('creates a room and saves the seat once let in', () => {
        const t = setup();
        t.seat.create(PLAYER);
        t.socket().open();
        expect(t.socket().sent).toEqual([{ type: 'create', ...PLAYER, client: 'me' }]);
        expect(t.stored()).toEqual([null, null]);
        t.socket().receive({ type: 'joined', code: 'ABCDE', token: 't1' });
        expect(t.status()).toEqual({ status: 'seated', code: 'ABCDE' });
        expect(t.stored()).toEqual([SAVED, SAVED]);
    });

    it('keeps the saved seat when the server refuses a join', () => {
        const t = setup({ tab: SAVED });
        t.seat.join('ZZZZZ', PLAYER);
        t.socket().open();
        t.socket().receive({ type: 'error', message: 'No room with that code' });
        expect(t.status()).toEqual({ status: 'out' });
        expect(t.messages).toEqual([{ type: 'error', message: 'No room with that code' }]);
        expect(t.stored()).toEqual([SAVED, SAVED]);
    });

    it('resumes the seat of this tab', () => {
        const t = setup({ tab: SAVED });
        t.seat.open('ABCDE');
        t.socket().open();
        expect(t.socket().sent).toEqual([{ type: 'resume', code: 'ABCDE', token: 't1', passive: false }]);
    });

    it('resumes a seat found in shared storage passively and leaves it there if refused', () => {
        const t = setup({ shared: SAVED });
        t.seat.open('');
        t.socket().open();
        expect(t.socket().sent[0].passive).toBe(true);
        t.socket().receive({ type: 'gone' });
        expect(t.status().status).toBe('out');
        expect(t.stored()).toEqual([null, SAVED]);
    });

    it('resumes when joining the saved code, and joins if the seat is gone', () => {
        const t = setup({ tab: SAVED });
        t.seat.join('ABCDE', PLAYER);
        t.socket().open();
        expect(t.socket().sent).toEqual([{ type: 'resume', code: 'ABCDE', token: 't1' }]);
        t.socket().receive({ type: 'gone' });
        expect(t.socket().sent[1]).toEqual({ type: 'join', code: 'ABCDE', ...PLAYER, client: 'me' });
        expect(t.stored()).toEqual([SAVED, SAVED]);
    });

    it('reconnects with growing delays, up to 20 times, counting afresh after each success', () => {
        const t = seated();
        t.socket().drop();
        expect(t.status()).toEqual({ status: 'reconnecting', reason: 'Reconnecting…' });
        for (const delay of [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4000]) {
            const before = t.sockets.length;
            vi.advanceTimersByTime(delay - 1);
            expect(t.sockets.length).toBe(before);
            vi.advanceTimersByTime(1);
            expect(t.sockets.length).toBe(before + 1);
            t.socket().drop();
        }
        vi.advanceTimersByTime(4000);
        t.socket().open();
        expect(t.socket().sent[0].type).toBe('resume');
        const before = t.sockets.length;
        exhaust(t);
        expect(t.sockets.length - before).toBe(20);
    });

    const UNREACHABLE = { status: 'unreachable', reason: 'Could not reach the server' };

    it('gives up as unreachable mid-match, keeping the seat', () => {
        const t = seated();
        exhaust(t);
        expect(t.status()).toEqual(UNREACHABLE);
        expect(t.stored()).toEqual([SAVED, SAVED]);
    });

    it('gives up as unreachable on page load too', () => {
        const t = setup({ tab: SAVED });
        t.seat.open('ABCDE');
        exhaust(t);
        expect(t.status()).toEqual(UNREACHABLE);
        expect(t.sockets.length).toBe(21);
    });

    it('returns to the same seat on try again, with a full set of retries', () => {
        const t = seated();
        exhaust(t);
        const before = t.sockets.length;
        t.seat.retry();
        t.socket().drop();
        expect(t.status().status).toBe('reconnecting');
        vi.advanceTimersByTime(500);
        t.socket().open();
        expect(t.socket().sent).toEqual([{ type: 'resume', code: 'ABCDE', token: 't1' }]);
        t.socket().receive({ type: 'joined', code: 'ABCDE', token: 't1' });
        expect(t.status()).toEqual({ status: 'seated', code: 'ABCDE' });
        expect(t.sockets.length).toBe(before + 2);
        t.seat.retry(); // no longer applies
        expect(t.sockets.length).toBe(before + 2);
    });

    it.each([
        ['before connecting', () => {}],
        ['after the request was sent', t => t.socket().open()],
    ])('says so when the connection drops %s', (_, progress) => {
        for (const enter of [seat => seat.create(PLAYER), seat => seat.join('ABCDE', PLAYER)]) {
            const t = setup();
            enter(t.seat);
            progress(t);
            t.socket().drop();
            expect(t.status()).toEqual({ status: 'out', reason: 'Could not reach the server' });
            vi.advanceTimersByTime(10_000);
            expect(t.sockets.length).toBe(1);
        }
    });

    it('says so when the join that follows a vanished seat is dropped', () => {
        const t = setup({ tab: SAVED });
        t.seat.join('ABCDE', PLAYER);
        t.socket().open();
        t.socket().receive({ type: 'gone' });
        t.socket().drop();
        expect(t.status()).toEqual({ status: 'out', reason: 'Could not reach the server' });
    });

    it('stays silent when the connection drops after a refusal', () => {
        const t = setup();
        t.seat.join('ZZZZZ', PLAYER);
        t.socket().open();
        t.socket().receive({ type: 'error', message: 'No room with that code' });
        t.socket().drop();
        expect(t.status()).toEqual({ status: 'out' });
    });

    const ENDED = { status: 'out', reason: 'That room has ended' };

    it('says a room has ended to a player who was seated in it', () => {
        const t = seated();
        t.socket().drop();
        vi.advanceTimersByTime(500);
        t.socket().open();
        t.socket().receive({ type: 'gone' });
        expect(t.status()).toEqual(ENDED);
        expect(t.stored()).toEqual([null, null]);
    });

    it('says a room has ended when the page was opened with its code', () => {
        const t = setup({ tab: SAVED });
        t.seat.open('ABCDE');
        t.socket().open();
        t.socket().receive({ type: 'gone' });
        expect(t.status()).toEqual(ENDED);
    });

    it.each([
        ['an old seat on a page opened without a code', { tab: SAVED }, '', [null, null]],
        ['a refused passive resume, even with the code', { shared: SAVED }, 'ABCDE', [null, SAVED]],
    ])('stays silent about %s', (_, options, invited, stored) => {
        const t = setup(options);
        t.seat.open(invited);
        t.socket().open();
        t.socket().receive({ type: 'gone' });
        expect(t.status()).toEqual({ status: 'out', reason: undefined });
        expect(t.stored()).toEqual(stored);
    });

    it('stops when the seat is opened in another tab', () => {
        const t = seated();
        t.socket().drop(4000);
        vi.advanceTimersByTime(10_000);
        expect(t.status()).toEqual({ status: 'out', reason: 'This room is now open in another tab' });
        expect(t.sockets.length).toBe(1);
        expect(t.stored()).toEqual([SAVED, SAVED]);
    });

    it('forgets the seat when the host removes the player', () => {
        const t = seated();
        t.socket().receive({ type: 'gone', message: 'The host removed you from the room' });
        expect(t.status()).toEqual({ status: 'out', reason: 'The host removed you from the room' });
        expect(t.stored()).toEqual([null, null]);
    });

    it('sends game actions only while connected', () => {
        const t = seated();
        expect(t.seat.send({ type: 'ready', ready: true })).toBe(true);
        t.socket().drop();
        expect(t.seat.send({ type: 'word', word: 'talo' })).toBe(false);
        vi.advanceTimersByTime(500);
        t.socket().open(); // connected, but not yet back in the seat
        expect(t.seat.send({ type: 'word', word: 'talo' })).toBe(false);
        expect(t.socket().sent.map(m => m.type)).toEqual(['resume']);
    });

    it('tells the server and forgets the seat on leaving', () => {
        const t = seated();
        t.seat.leave();
        expect(t.socket().sent.at(-1)).toEqual({ type: 'leave' });
        expect(t.stored()).toEqual([null, null]);
        t.socket().drop();
        vi.advanceTimersByTime(10_000);
        expect(t.sockets.length).toBe(1);
    });
});

describe('Seat against the game server', () => {
    let server, wss, url;
    const sockets = [];

    beforeEach(async () => {
        server = createServer();
        wss = attachMultiplayer(server, { isWord: async () => true, singularByPlural: new Map() });
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        url = `ws://127.0.0.1:${server.address().port}/multiplayer`;
    });

    afterEach(async () => {
        sockets.forEach(ws => ws.terminate());
        wss.close();
        await new Promise(resolve => server.close(resolve));
    });

    it('gets back into the same seat after losing the connection', async () => {
        const statuses = [];
        const messages = [];
        const seat = Seat.create({
            openSocket: () => { sockets.push(new WebSocket(url)); return sockets.at(-1); },
            tabStorage: memory(),
            sharedStorage: memory(),
            clientId: () => 'me',
            onMessage: message => messages.push(message),
            onStatus: status => statuses.push(status),
        });
        const states = () => messages.filter(m => m.type === 'state');

        seat.create(PLAYER);
        await vi.waitFor(() => expect(states().length).toBeGreaterThan(0));
        const { code, you } = states()[0];
        messages.length = 0;

        sockets[0].terminate();
        await vi.waitFor(() => expect(states().length).toBeGreaterThan(0), { timeout: 5000 });

        expect(statuses.map(s => s.status)).toEqual(['entering', 'seated', 'reconnecting', 'seated']);
        expect(states().at(-1)).toMatchObject({ code, you, players: [{ name: 'Aino', connected: true }] });
        seat.leave();
    });
});
