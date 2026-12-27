import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
    Room, isOnBoard, COUNTDOWN_MS, FORCE_AFTER_MS, LOBBY_DROP_MS, BONUS_POINTS,
} from '../../multiplayer-room.js';

// k o i r
// a t a l
// o s o n
// m e p v
const BOARD = 'koiratalosonmepv'.split('');
const WORDS = new Set(['koira', 'koirat', 'talo', 'kat', 'ato', 'son', 'ota']);

let room;

function makeRoom(extra = {}) {
    return new Room({
        code: 'TEST1',
        isWord: async word => WORDS.has(word),
        onChange: () => {},
        roll: () => [...BOARD],
        ...extra,
    });
}

function join(...names) {
    return names.map(name => room.join(name, 0).player.id);
}

function startRound(ids) {
    ids.forEach(id => room.setReady(id, true));
    vi.advanceTimersByTime(COUNTDOWN_MS);
}

async function endRound() {
    await vi.advanceTimersByTimeAsync(room.settings.duration * 1000);
}

const everyoneReady = () => room.connected().forEach(p => room.setReady(p.id, true));
const total = id => room.players.get(id).total;
const wordsOf = id => room.results.find(r => r.id === id).words;

beforeEach(() => {
    vi.useFakeTimers();
    room = makeRoom();
});

afterEach(() => {
    room.destroy();
    vi.useRealTimers();
});

describe('isOnBoard', () => {
    it('follows adjacent tiles without reusing one', () => {
        expect(isOnBoard('koi', BOARD)).toBe(true);
        expect(isOnBoard('kk', BOARD)).toBe(false);
        expect(isOnBoard('kv', BOARD)).toBe(false);
    });
});

describe('lobby', () => {
    it('takes at most eight players', () => {
        join('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h');
        expect(room.join('i', 0).error).toBe('That room is full');
    });

    it('starts only when at least two players are all ready', () => {
        const [a] = join('a');
        room.setReady(a, true);
        expect(room.phase).toBe('lobby');
        const [b] = join('b');
        expect(room.phase).toBe('lobby');
        room.setReady(b, true);
        expect(room.phase).toBe('countdown');
        vi.advanceTimersByTime(COUNTDOWN_MS);
        expect(room.phase).toBe('playing');
    });

    it('lets only the host change settings and remove players', () => {
        const [a, b] = join('a', 'b');
        room.configure(b, { lang: 'en' });
        expect(room.settings.lang).toBe('fi');
        room.configure(a, { lang: 'en', duration: 60 });
        expect(room.settings).toEqual({ lang: 'en', duration: 60 });
        expect(room.kick(b, a)).toBe(false);
        expect(room.kick(a, b)).toBe(true);
        expect(room.players.size).toBe(1);
    });

    it('passes the host on and frees the seat of a player who stays away', () => {
        const [a, b] = join('a', 'b');
        room.disconnect(a);
        expect(room.hostId).toBe(b);
        vi.advanceTimersByTime(LOBBY_DROP_MS);
        expect(room.players.has(a)).toBe(false);
    });

    it('keeps a removed player out', () => {
        const [host] = join('a');
        const { player } = room.join('b', 0, 'browser-b');
        room.kick(host, player.id);
        expect(room.join('b again', 0, 'browser-b').error).toBe('The host removed you from that room');
        expect(room.join('c', 0, 'browser-c').player).toBeDefined();
    });

    it('gives the host role back after a short dropout', () => {
        const [a, b] = join('a', 'b');
        room.disconnect(a);
        expect(room.hostId).toBe(b);
        room.reconnect(a);
        expect(room.hostId).toBe(a);
    });

    it('lets a newcomer host while a lone host is away', () => {
        const [a] = join('a');
        room.disconnect(a);
        const [b] = join('b');
        expect(room.hostId).toBe(b);
    });

    it('is closed to newcomers once the match starts', () => {
        startRound(join('a', 'b'));
        expect(room.join('c', 0).error).toBe('That match has already started');
    });
});

describe('rounds', () => {
    it('hides the board until the round starts and other words until it ends', async () => {
        const [a, b] = join('a', 'b');
        room.setReady(a, true);
        room.setReady(b, true);
        expect(room.snapshot(a).board).toBeNull();
        vi.advanceTimersByTime(COUNTDOWN_MS);
        await room.submit(a, 'talo');
        expect(room.snapshot(a).myWords).toEqual(['talo']);
        expect(room.snapshot(b).myWords).toEqual([]);
        expect(room.snapshot(b).results).toBeNull();
    });

    it('scores only words nobody else found', async () => {
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        await room.submit(a, 'koira');
        await room.submit(a, 'talo');
        await room.submit(b, 'talo');
        await endRound();
        expect(total(a)).toBe(2);
        expect(total(b)).toBe(0);
    });

    it('rejects words that are unknown, off the board or repeated', async () => {
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        expect((await room.submit(a, 'xyz')).reason).toBe('unknown');
        expect((await room.submit(a, 'ab')).reason).toBe('short');
        await room.submit(a, 'talo');
        expect((await room.submit(a, 'talo')).reason).toBe('duplicate');
    });

    it('scores the plural when a player has both forms, whichever came first', async () => {
        room = makeRoom({ singularByPlural: new Map([['koirat', 'koira']]) });
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        await room.submit(a, 'koira');
        await room.submit(a, 'koirat');
        await endRound();
        const words = room.snapshot(a).results.find(r => r.id === a).words;
        expect(words.map(w => [w.word, w.status, w.points]))
            .toEqual([['koira', 'superseded', 0], ['koirat', 'unique', 3]]);
    });

    it('prefers the plural even when both forms are worth the same', async () => {
        // Stand-ins for "hai" and "hait": two words worth one point each
        room = makeRoom({ singularByPlural: new Map([['kat', 'ato']]) });
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        await room.submit(a, 'ato');
        await room.submit(a, 'kat');
        await endRound();
        expect(wordsOf(a).map(w => [w.word, w.status, w.points]))
            .toEqual([['ato', 'superseded', 0], ['kat', 'unique', 1]]);
    });

    it('refuses the singular once the plural is found', async () => {
        room = makeRoom({ singularByPlural: new Map([['koirat', 'koira']]) });
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        await room.submit(a, 'koirat');
        expect(await room.submit(a, 'koira')).toMatchObject({ ok: false, reason: 'plural' });
    });

    it('treats singular and plural as the same word', async () => {
        room = makeRoom({ singularByPlural: new Map([['koirat', 'koira']]) });
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        await room.submit(a, 'koirat');
        await room.submit(b, 'koira');
        await endRound();
        expect(total(a)).toBe(0);
        expect(total(b)).toBe(0);
    });

    it('counts a word whose lookup finishes after the bell', async () => {
        room = makeRoom({ isWord: () => new Promise(resolve => setTimeout(() => resolve(true), 500)) });
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        vi.advanceTimersByTime(room.settings.duration * 1000 - 100);
        const sent = room.submit(a, 'talo');
        await vi.advanceTimersByTimeAsync(1000);
        expect((await sent).ok).toBe(true);
        expect(total(a)).toBe(1);
    });

    it('waits for everyone to be ready, however long it takes', async () => {
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        await endRound();
        vi.advanceTimersByTime(FORCE_AFTER_MS * 10);
        expect(room.phase).toBe('results');
        room.setReady(a, true);
        expect(room.phase).toBe('results');
        room.setReady(b, true);
        expect(room.round).toBe(2);
    });

    it('lets only the host force the match on, and only after a minute', async () => {
        const [a, b] = join('a', 'b');
        startRound([a, b]);
        await endRound();
        room.forceContinue(a);
        expect(room.phase).toBe('results');
        vi.advanceTimersByTime(FORCE_AFTER_MS);
        room.forceContinue(b);
        expect(room.phase).toBe('results');
        room.forceContinue(a);
        expect(room.round).toBe(2);
    });
});

describe('eggplant bonus', () => {
    let a, b, c;

    beforeEach(async () => {
        [a, b, c] = join('a', 'b', 'c');
        startRound([a, b, c]);
        await room.submit(a, 'talo');
        await endRound();
        room.tag(a, 'talo', true);
    });

    it('is paid when every other player agrees', () => {
        room.vote(b, a, 'talo', true);
        room.vote(c, a, 'talo', true);
        everyoneReady();
        expect(total(a)).toBe(1 + BONUS_POINTS);
        // Still visible during the next countdown
        expect(wordsOf(a)[0].awarded).toBe(true);
    });

    it.each([
        ['one player refuses', () => { room.vote(b, a, 'talo', true); room.vote(c, a, 'talo', false); }],
        ['one player does not vote', () => { room.vote(b, a, 'talo', true); }],
    ])('is not paid when %s', (_, votes) => {
        votes();
        everyoneReady();
        expect(total(a)).toBe(1);
    });

    it('ignores players who have disconnected', () => {
        room.vote(b, a, 'talo', true);
        room.disconnect(c);
        everyoneReady();
        expect(total(a)).toBe(1 + BONUS_POINTS);
    });

    it('cannot be voted on by its owner', () => {
        room.vote(a, a, 'talo', true);
        expect(wordsOf(a)[0].votes.size).toBe(0);
    });

    it('takes back earlier ready presses when a word is tagged', () => {
        room.tag(a, 'talo', false);
        room.setReady(b, true);
        room.setReady(c, true);
        room.tag(a, 'talo', true);
        room.setReady(a, true);
        expect(room.phase).toBe('results');
    });
});

describe('match end', () => {
    async function playMatch(ids, wordsPerRound) {
        for (let round = 0; round < 3; round++) {
            if (round === 0) startRound(ids);
            else vi.advanceTimersByTime(COUNTDOWN_MS);
            for (const [id, word] of wordsPerRound[round] ?? []) await room.submit(id, word);
            await endRound();
            everyoneReady();
        }
    }

    it('adds the three rounds together', async () => {
        const [a, b] = join('a', 'b');
        await playMatch([a, b], [[[a, 'talo']], [[b, 'son']], [[a, 'ota']]]);
        expect(room.phase).toBe('final');
        expect(total(a)).toBe(2);
        expect(room.winners).toEqual([a]);
    });

    it('keeps every round for the end screen and clears them on play again', async () => {
        const [a, b] = join('a', 'b');
        await playMatch([a, b], [[[a, 'talo']], [[b, 'son']], [[a, 'ota']]]);
        const { history } = room.snapshot(a);
        expect(history.map(results => results.find(r => r.id === a).words.map(w => w.word)))
            .toEqual([['talo'], [], ['ota']]);
        room.playAgain(a);
        expect(room.snapshot(a).history).toEqual([]);
    });

    it('keeps a leaver on the final scoreboard until play again', async () => {
        const [a, b] = join('a', 'b');
        await playMatch([a, b], [[[a, 'talo']], [[b, 'son']], [[a, 'ota']]]);
        room.remove(a);
        const view = room.snapshot(b);
        expect(view.players.find(p => p.id === a)).toMatchObject({ left: true, connected: false });
        expect(view.history.every(results => results.some(r => r.id === a))).toBe(true);
        expect(room.hostId).toBe(b);
        room.playAgain(b);
        expect(room.snapshot(b).players.map(p => p.id)).toEqual([b]);
    });

    it('breaks a tie with the longest scoring word, else shares the win', async () => {
        const [a, b] = join('a', 'b');
        // koira is worth 2; son and ota are worth 1 each
        await playMatch([a, b], [[[a, 'koira']], [[b, 'son']], [[b, 'ota']]]);
        expect(room.winners).toEqual([a]);

        room.playAgain(a);
        expect(room.phase).toBe('lobby');
        expect(total(a)).toBe(0);
        await playMatch([a, b], [[[a, 'son'], [b, 'ota']]]);
        expect(room.winners).toEqual([a, b]);
    });
});
