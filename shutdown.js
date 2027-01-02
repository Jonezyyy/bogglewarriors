// Clean stop for the server. Each deployment stops the old server with SIGTERM.
//
// Interface
//   closeCleanly({ server, wss, db, graceMs? }) -> Promise, resolved once the
//   port, the sockets and the database are closed.
//
// Invariants: requests already being answered get graceMs to finish, and the
// database closes only after them, so a score being saved is not lost.

const GRACE_MS = 3000;
const GOING_AWAY = 1001; // WebSocket close code for a server that is stopping

export async function closeCleanly({ server, wss, db, graceMs = GRACE_MS }) {
    const serverClosed = new Promise(resolve => server.close(resolve));
    wss.close();
    for (const ws of wss.clients) ws.close(GOING_AWAY, 'server stopping');

    // A phone that has lost its connection never answers, so don't wait for it forever.
    const deadline = setTimeout(() => {
        for (const ws of wss.clients) ws.terminate();
        server.closeAllConnections();
    }, graceMs);
    await serverClosed;
    clearTimeout(deadline);

    await new Promise((resolve, reject) => {
        db.close(err => (err ? reject(err) : resolve()));
    });
}
