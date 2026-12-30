import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { summarise } from '../../boggle-stats.js';

process.env.SCORES_DB_PATH = ':memory:';
process.env.ADMIN_KEY = 'test-key';
let app;
let dictionary;

beforeAll(async () => {
    const server = await import('../../server.js');
    ({ app, dictionary } = server);
    await server.dbReady;
});

const LETTERS = 'taloautokissakoi'.split('');
const send = body => request(app).post('/play/event').send(body);
const stats = async (query = '') =>
    (await request(app).get(`/play/stats${query}`).set('x-admin-key', 'test-key').expect(200)).body;

describe('play log', () => {
    const device = 'device-0001';
    const gameId = 'game-00001';

    it('records a game, keeping only words that are on the board', async () => {
        const word = dictionary.analyzeBoard(LETTERS).words[0].word;
        await send({ type: 'start', device, gameId, mode: 'classic', language: 'fi', letters: LETTERS }).expect(201);
        await send({
            type: 'end', device, gameId, status: 'finished', durationMs: 90000,
            found: [{ word, ms: 1000 }, { word, ms: 2000 }, { word: 'xyzzy', ms: 3000 }],
            rejected: [{ word: 'qqq', reason: 'unknown', ms: 5 }, { word: 'qqq', reason: 'made-up' }],
        }).expect(201);

        const body = await stats();
        expect(body.totals).toMatchObject({ games: 1, devices: 1 });
        expect(body.found).toEqual([{ word, language: 'fi', count: 1, devices: 1 }]);
        expect(body.rejected).toEqual([{ word: 'qqq', language: 'fi', reason: 'unknown', count: 1, devices: 1 }]);
        expect(body.boards[0]).toMatchObject({ mode: 'classic', words: 1, status: 'finished', letters: LETTERS.join('') });
        expect([1, 2, 3, 4, 5]).toContain(body.boards[0].stars);
    });

    it('does not let a finished game be changed', async () => {
        await send({ type: 'end', device, gameId, status: 'quit', found: [], rejected: [] }).expect(201);
        expect((await stats()).boards[0]).toMatchObject({ words: 1, status: 'finished' });
    });

    it('refuses bad events and unknown games', async () => {
        await send({ type: 'start', device, gameId: 'game-00002', mode: 'chess', language: 'fi', letters: LETTERS }).expect(400);
        await send({ type: 'start', device: 'x', gameId: 'game-00002', mode: 'zen', language: 'fi', letters: LETTERS }).expect(400);
        await send({ type: 'end', device, gameId: 'game-99999', status: 'quit', found: [], rejected: [] }).expect(404);
    });

    it('shows the figures only to an admin', async () => {
        await request(app).get('/play/stats').expect(403);
    });
});

describe('summarise', () => {
    const MINUTE = 60 * 1000;
    const DAY = 24 * 60 * MINUTE;
    const now = Date.parse('2026-06-30T12:00:00Z');
    const game = (device, started_at, extra = {}) => ({
        device, started_at, ended_at: started_at + MINUTE, mode: 'classic', stars: 3, status: 'finished',
        possible_words: 50, word_count: 10, found: '[]', rejected: '[]', ...extra,
    });

    it('says how often each star level is followed by another game', () => {
        const then = now - 10 * DAY;
        const result = summarise([
            game('a', then, { stars: 5 }),
            game('a', then + 5 * MINUTE, { stars: 1 }),
            game('b', then, { stars: 5 }),
            game('b', then + 2 * DAY, { stars: 1, status: 'quit' }),
        ], now);
        const five = result.stars.find(s => s.stars === 5);
        expect(five).toMatchObject({ games: 2, replayed: 50, returned: 50, quit: 0, share: 20 });
        expect(result.stars.find(s => s.stars === 1)).toMatchObject({ replayed: 0, quit: 50 });
    });

    it('leaves open windows out', () => {
        const [level] = summarise([game('a', now - 2 * MINUTE, { status: 'started', ended_at: null })], now).stars;
        expect(level).toMatchObject({ replayBase: 0, replayed: null, weekBase: 0, quit: null });
    });

    it('splits games by mode and language, leaving out empty Zen games', () => {
        const then = now - DAY;
        const result = summarise([
            game('a', then, { mode: 'zen', language: 'fi', status: 'quit', word_count: 4, score: 6 }),
            game('b', then, { mode: 'zen', language: 'fi', word_count: 0, score: 0 }),
            game('c', then, { language: 'en', score: 12, rejected: '[{"word":"abc","reason":"unknown"}]' }),
        ], now);
        expect(result.modes).toEqual([
            { mode: 'zen', language: 'fi', games: 2, devices: 2, played: 50, words: 4, score: 6 },
            { mode: 'classic', language: 'en', games: 1, devices: 1, played: 100, words: 10, score: 12 },
        ]);
        expect(result.rejected[0]).toMatchObject({ word: 'abc', language: 'en' });
        expect(result.stars[0].share).toBe(14);
    });

    it('counts a follow-up in another mode', () => {
        const then = now - DAY;
        const result = summarise([game('a', then), game('a', then + 5 * MINUTE, { mode: 'zen' })], now, 'classic');
        expect(result.totals.games).toBe(1);
        expect(result.stars[0].replayed).toBe(100);
    });
});
