import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { registerHealthRoutes } from '../../health.js';
import { app, dbReady } from '../../server.js';

const working = { get: (sql, done) => done(null) };
const broken = { get: (sql, done) => done(new Error('SQLITE_CORRUPT: details')) };

function ask(databases) {
    const server = express();
    registerHealthRoutes(server, databases);
    return request(server).get('/health');
}

describe('GET /health', () => {
    it('answers 200 when the server reads both real databases', async () => {
        await dbReady;
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ words: 'ok', scores: 'ok' });
    });

    it.each([
        ['words', { words: broken, scores: working }, { words: 'failed', scores: 'ok' }],
        ['scores', { words: working, scores: broken }, { words: 'ok', scores: 'failed' }],
    ])('answers 503 and hides the error when the %s database cannot be read', async (name, databases, body) => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const res = await ask(databases);
        expect(res.status).toBe(503);
        expect(res.body).toEqual(body);
        expect(log).toHaveBeenCalled();
        log.mockRestore();
    });
});
