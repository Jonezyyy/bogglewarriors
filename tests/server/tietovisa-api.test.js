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
