// A copy of the scores database for the daily backup (.github/workflows/backup.yml).
// Restoring one is described in docs/backups.md.
//
// Interface
//   registerBackupRoute(app, scoresDb, requireAdmin) -> admin GET /admin/backup
//
// Invariant: the copy is made with SQLite's backup API, so it is whole even
// while games are being saved. Copying the file itself would not promise that.

import fs from 'fs/promises';
import os from 'os';
import path from 'path';

function copyDatabase(db, file) {
    return new Promise((resolve, reject) => {
        const backup = db.backup(file, openError => {
            if (openError) return reject(openError);
            backup.step(-1, stepError => {
                backup.finish(finishError => {
                    const error = stepError || finishError;
                    if (error) reject(error);
                    else resolve();
                });
            });
        });
    });
}

export function registerBackupRoute(app, scoresDb, requireAdmin) {
    app.get('/admin/backup', requireAdmin, async (req, res) => {
        let folder;
        try {
            folder = await fs.mkdtemp(path.join(os.tmpdir(), 'bw-backup-'));
            const file = path.join(folder, 'scores.db');
            await copyDatabase(scoresDb, file);
            const copy = await fs.readFile(file);
            res.set('Cache-Control', 'no-store');
            res.attachment('scores.db').type('application/octet-stream').send(copy);
        } catch (error) {
            console.error('GET /admin/backup error:', error.message);
            res.status(500).json({ error: 'Could not copy the database' });
        } finally {
            if (folder) await fs.rm(folder, { recursive: true, force: true }).catch(error => {
                console.error('Could not remove the temporary backup:', error.message);
            });
        }
    });
}
