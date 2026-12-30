// Seat: keeps this player's place in a Play-with-friends room across lost
// connections and reloads. No DOM; a classic script for the browser that Node
// can also import for side effects.
//
// Interface
//   Seat.create({ openSocket, tabStorage, sharedStorage, clientId, onMessage, onStatus })
//       openSocket()  -> a new WebSocket to the game server
//       tabStorage    -> sessionStorage: this tab's own seat
//       sharedStorage -> localStorage: lets a reopened link find the seat
//       clientId()    -> string the server recognises this browser by
//   -> { open(invitedCode?), create({ name, avatar }), join(code, { name, avatar }),
//        send(message), leave() }
//
//   onMessage(message): the server's 'state', 'word', 'reaction' and 'error'.
//   onStatus({ status, code?, reason? }): status is 'out', 'entering', 'seated'
//   (with code) or 'reconnecting'; reason is text for the player, if any.
//
// Invariants: a saved seat is only replaced once the server lets the player in.
// leave() reports nothing: the player is on the way out.
(function (root) {
    const SESSION_KEY = 'bw_mp_session';
    const OPEN = 1;          // WebSocket.OPEN
    const TAKEN_OVER = 4000; // the server's close code for a seat opened elsewhere
    const MAX_RETRIES = 20;

    function create({ openSocket, tabStorage, sharedStorage, clientId, onMessage, onStatus }) {
        let socket = null;
        let session = null;      // { code, token, passive? }
        let pendingMessage = null;
        let joinFallback = null; // join to send if a saved seat turns out to be gone
        let retries = 0;
        let retryTimer = null;
        let inRoom = false;      // the player has been shown a room

        function report(status, extra) {
            if (status === 'out') inRoom = false;
            onStatus({ status, ...extra });
        }

        // A tab remembers its own seat; localStorage lets a reopened link find it again.
        function load() {
            const own = tabStorage.getItem(SESSION_KEY);
            try {
                const saved = JSON.parse(own ?? sharedStorage.getItem(SESSION_KEY));
                return saved?.code && saved?.token ? { ...saved, passive: !own } : null;
            } catch {
                return null;
            }
        }

        function save(code, token) {
            session = { code, token };
            const raw = JSON.stringify(session);
            tabStorage.setItem(SESSION_KEY, raw);
            sharedStorage.setItem(SESSION_KEY, raw);
        }

        function forget() {
            session = null;
            tabStorage.removeItem(SESSION_KEY);
            sharedStorage.removeItem(SESSION_KEY);
        }

        function transmit(message) {
            if (socket?.readyState !== OPEN) return false;
            socket.send(JSON.stringify(message));
            return true;
        }

        function connect() {
            clearTimeout(retryTimer);
            if (socket && socket.readyState <= OPEN) return;
            const ws = socket = openSocket();
            ws.addEventListener('open', () => {
                retries = 0;
                if (session) transmit({ type: 'resume', ...session });
                else if (pendingMessage) transmit(pendingMessage);
                pendingMessage = null;
            });
            ws.addEventListener('message', e => {
                if (ws === socket) receive(JSON.parse(e.data));
            });
            ws.addEventListener('close', e => {
                if (ws !== socket) return;
                socket = null;
                if (e.code === TAKEN_OVER) {
                    session = null;
                    report('out', { reason: 'This room is now open in another tab' });
                } else if (session && retries < MAX_RETRIES) {
                    retries += 1;
                    report('reconnecting', { reason: 'Reconnecting…' });
                    retryTimer = setTimeout(connect, Math.min(500 * retries, 4000));
                } else {
                    if (inRoom || pendingMessage) report('out', { reason: 'Could not reach the server' });
                    pendingMessage = null;
                }
            });
        }

        function receive(message) {
            switch (message.type) {
                case 'joined':
                    save(message.code, message.token);
                    report('seated', { code: message.code });
                    break;
                case 'state':
                    joinFallback = null;
                    inRoom = true;
                    onMessage(message);
                    break;
                case 'word':
                case 'reaction':
                    onMessage(message);
                    break;
                case 'error':
                    onMessage(message);
                    if (!session && !inRoom) report('out');
                    break;
                case 'gone':
                    if (joinFallback) {
                        session = null;
                        transmit(joinFallback);
                        joinFallback = null;
                        break;
                    }
                    // A seat borrowed from localStorage belongs to another tab: leave it saved.
                    if (session?.passive) session = null;
                    else forget();
                    report('out', { reason: message.message });
                    break;
            }
        }

        function enter(message) {
            const request = { ...message, client: clientId() };
            const saved = load();
            const rejoining = request.type === 'join' && saved?.code === request.code;
            session = rejoining ? { code: saved.code, token: saved.token } : null;
            joinFallback = rejoining ? request : null;
            pendingMessage = rejoining ? null : request;
            report('entering');
            if (socket?.readyState === OPEN) {
                transmit(rejoining ? { type: 'resume', ...session } : request);
                pendingMessage = null;
            } else {
                connect();
            }
        }

        return {
            /** Takes up the saved seat, unless the link invites to another room. */
            open(invitedCode) {
                const saved = load();
                if (!saved || (invitedCode && saved.code !== invitedCode)) return;
                session = saved;
                report('entering');
                connect();
            },

            create({ name, avatar }) {
                enter({ type: 'create', name, avatar });
            },

            join(code, { name, avatar }) {
                enter({ type: 'join', code, name, avatar });
            },

            /** Sends a game action; false if it could not be sent. */
            send(message) {
                return transmit(message);
            },

            leave() {
                clearTimeout(retryTimer);
                if (inRoom) transmit({ type: 'leave' });
                inRoom = false;
                forget();
            },
        };
    }

    root.Seat = { create };
})(typeof window !== 'undefined' ? window : globalThis);
