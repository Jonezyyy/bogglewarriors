import { describe, it, expect, vi, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import sqlite3 from 'sqlite3';
import { app, dbReady } from '../../server.js';

// server.js reads the key when it loads, so it has to be set before the imports.
vi.hoisted(() => { process.env.ADMIN_KEY = 'test-key'; });

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bw-backup-test-'));
afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

const binary = (res, done) => {
    const chunks = [];
    res.on('data', chunk => chunks.push(chunk));
    res.on('end', () => done(null, Buffer.concat(chunks)));
};

describe('GET /admin/backup', () => {
    it('refuses a request without the admin key', async () => {
        expect((await request(app).get('/admin/backup')).status).toBe(403);
        expect((await request(app).get('/admin/backup').set('x-admin-key', 'wrong')).status).toBe(403);
    });

    it('sends a database that opens and holds the saved scores', async () => {
        await dbReady;
        await request(app).post('/scores').send({ nickname: 'Backup', score: 7, word_count: 3 });

        const res = await request(app).get('/admin/backup')
            .set('x-admin-key', 'test-key').buffer(true).parse(binary);
        expect(res.status).toBe(200);
        expect(res.headers['cache-control']).toBe('no-store');

        const file = path.join(folder, 'scores.db');
        fs.writeFileSync(file, res.body);
        const copy = new sqlite3.Database(file, sqlite3.OPEN_READONLY);
        const row = await new Promise((resolve, reject) => {
            copy.get("SELECT score FROM scores WHERE nickname = 'Backup'", (err, found) => (err ? reject(err) : resolve(found)));
        });
        await new Promise(resolve => copy.close(resolve));
        expect(row).toEqual({ score: 7 });
    });
});
