import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

process.env.SCORES_DB_PATH = ':memory:';
process.env.ADMIN_KEY = 'test-key';
let app;

beforeAll(async () => {
    const server = await import('../../server.js');
    app = server.app;
    await server.dbReady;
});

describe('quiz error reports', () => {
    it('stores a report that only an admin can read', async () => {
        await request(app).post('/quiz/report').send({ cardId: 'suomi-1', message: 'väärin' }).expect(201);
        await request(app).get('/quiz/reports').expect(403);
        const res = await request(app).get('/quiz/reports').set('x-admin-key', 'test-key').expect(200);
        expect(res.body[0]).toMatchObject({ card_id: 'suomi-1', message: 'väärin' });
    });

    it('rejects an incomplete report', async () => {
        await request(app).post('/quiz/report').send({ cardId: 'suomi-1', message: '  ' }).expect(400);
    });
});

describe('quiz card ratings', () => {
    it('summarises ratings per card for an admin', async () => {
        for (const rating of [1, 4]) {
            await request(app).post('/quiz/rating').send({ cardId: 'suomi-1', rating }).expect(201);
        }
        await request(app).get('/quiz/ratings').expect(403);
        const res = await request(app).get('/quiz/ratings').set('x-admin-key', 'test-key').expect(200);
        expect(res.body).toEqual([{ card_id: 'suomi-1', count: 2, average: 2.5, ones: 1 }]);
    });

    it.each([0, 6, 2.5, '3'])('rejects the rating %j', async rating => {
        await request(app).post('/quiz/rating').send({ cardId: 'suomi-1', rating }).expect(400);
    });
});

describe('quiz statistics', () => {
    const device = 'device-0001';
    const send = event => request(app).post('/quiz/event').send({ device, ...event });
    const answer = { type: 'answer', cardId: 'suomi-1', option: 'Rauma', opened: 0, ms: 4000 };

    it('totals cards, options and chosen areas for an admin', async () => {
        const game = { areas: ['suomi', 'historia'], rounds: 5, players: 2 };
        await send({ type: 'game', ...game }).expect(201);
        await send({ type: 'finish', ...game }).expect(201);
        await send({ type: 'show', cardId: 'suomi-1' }).expect(201);
        await send({ ...answer, correct: true }).expect(201);
        await send({ ...answer, correct: false, ms: 2000 }).expect(201);
        await send({ type: 'pass', cardId: 'suomi-1', opened: 2, ms: 100 }).expect(201);
        await send({ type: 'swap', cardId: 'suomi-1' }).expect(201);

        await request(app).get('/quiz/stats').expect(403);
        const { body } = await request(app).get('/quiz/stats').set('x-admin-key', 'test-key').expect(200);
        expect(body.totals).toMatchObject({ events: 7, devices: 1, games: 1 });
        expect(body.cards).toEqual([{ card_id: 'suomi-1', shows: 1, devices: 1, answers: 2, correct: 1, passes: 1, swaps: 1, answer_ms: 3000 }]);
        expect(body.options).toEqual([{ card_id: 'suomi-1', option: 'Rauma', answers: 2, correct: 1 }]);
        expect(body.areas).toEqual({ suomi: { games: 1, finished: 1 }, historia: { games: 1, finished: 1 } });
    });

    it.each([
        { type: 'show', cardId: 'no-such-card' },
        { ...answer, correct: true, option: 'Atlantis' },
        { ...answer, correct: 'yes' },
        { type: 'game', areas: ['nope'], rounds: 5, players: 1 },
        { type: 'show', cardId: 'suomi-1', device: 'x' },
        { type: 'other', cardId: 'suomi-1' },
    ])('rejects the event %j', async event => {
        await send(event).expect(400);
    });
});
