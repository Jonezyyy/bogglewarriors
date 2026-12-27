// Play with friends — client. The server owns the game; this page sends what the
// player does and redraws from each snapshot it gets back.
(function () {
    const { calculateScore } = window.GameUtils;
    const { Avatars, BoardInput } = window;

    // The static Vercel site has no server of its own; anywhere else the page
    // is served by the game server itself.
    const WS_URL = location.hostname.endsWith('vercel.app')
        ? 'wss://bogglewarriors-production.up.railway.app/multiplayer'
        : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/multiplayer`;

    const SESSION_KEY = 'bw_mp_session';
    const REACTIONS = ['🤡', '🙃', '🥱', '🤓', '💅', '🫠', '👏', '💀', '🥁', '🏹', '🍆', '💦'];
    const WORD_ERRORS = {
        short: 'Too short — min 3 letters',
        duplicate: 'Word already found!',
        plural: 'Plural already found!',
        unknown: 'Not a word',
        unavailable: 'Could not check, try again',
        closed: 'Time is up',
    };

    const $ = id => document.getElementById(id);
    const views = ['joinView', 'lobbyView', 'countdownView', 'game', 'resultsView'];

    let socket = null;
    let state = null;
    let session = null;      // { code, token }
    let pendingMessage = null;
    let joinFallback = null;  // join to send if a saved seat turns out to be gone
    let retries = 0;
    let deadline = 0;
    let forceAt = 0;          // when the host may stop waiting on the results screen
    let shownBoard = null;
    let shownPhase = null;
    let flashTimer = null;
    let noticeTimer = null;
    let avatar = Number(localStorage.getItem('bw_avatar')) || 0;

    const sounds = {
        tap: new Audio('sounds/tap.m4a'),
        correct: new Audio('sounds/correct_answer.mp3'),
        wrong: new Audio('sounds/incorrect_answer.mp3'),
        timeUp: new Audio('sounds/time_up.mp3'),
    };
    sounds.tap.volume = 0.5;
    const play = sound => { sound.currentTime = 0; sound.play().catch(() => {}); };

    /** Small DOM builder; player names only ever go in as text. */
    function el(tag, props = {}, ...children) {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(props)) {
            if (key === 'onclick') node.addEventListener('click', value);
            else if (key === 'class') node.className = value;
            else node.setAttribute(key, value);
        }
        node.append(...children.filter(c => c !== null && c !== false));
        return node;
    }

    function notice(text, ms = 3000) {
        $('notice').textContent = text;
        $('notice').classList.remove('hidden');
        clearTimeout(noticeTimer);
        if (ms) noticeTimer = setTimeout(() => $('notice').classList.add('hidden'), ms);
    }

    function show(id) {
        for (const view of views) $(view).classList.toggle('hidden', view !== id);
    }

    // ── Connection ─────────────────────────────────────────────────────────

    // A tab remembers its own seat; localStorage lets a reopened link find it again.
    function loadSession() {
        const own = sessionStorage.getItem(SESSION_KEY);
        try {
            const saved = JSON.parse(own ?? localStorage.getItem(SESSION_KEY));
            return saved?.code && saved?.token ? { ...saved, passive: !own } : null;
        } catch {
            return null;
        }
    }

    function saveSession(code, token) {
        session = { code, token };
        const raw = JSON.stringify(session);
        sessionStorage.setItem(SESSION_KEY, raw);
        localStorage.setItem(SESSION_KEY, raw);
    }

    function forgetSession() {
        session = null;
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_KEY);
    }

    /** Lets the server recognise this browser, so that a removal by the host sticks. */
    function clientId() {
        let id = localStorage.getItem('bw_mp_client');
        if (!id) {
            id = [...crypto.getRandomValues(new Uint32Array(4))].map(n => n.toString(36)).join('');
            localStorage.setItem('bw_mp_client', id);
        }
        return id;
    }

    function send(message) {
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    }

    function connect() {
        if (socket && socket.readyState <= WebSocket.OPEN) return;
        socket = new WebSocket(WS_URL);
        socket.addEventListener('open', () => {
            retries = 0;
            $('notice').classList.add('hidden');
            if (session) send({ type: 'resume', ...session });
            else if (pendingMessage) send(pendingMessage);
            pendingMessage = null;
        });
        socket.addEventListener('message', e => receive(JSON.parse(e.data)));
        socket.addEventListener('close', e => {
            socket = null;
            if (e.code === 4000) {
                // The same seat was opened somewhere else.
                session = null;
                leaveRoom('This room is now open in another tab');
            } else if (session && retries < 20) {
                retries += 1;
                notice('Reconnecting…', 0);
                setTimeout(connect, Math.min(500 * retries, 4000));
            } else {
                if (state || pendingMessage) leaveRoom('Could not reach the server');
                pendingMessage = null;
            }
        });
    }

    function receive(message) {
        switch (message.type) {
            case 'joined':
                saveSession(message.code, message.token);
                history.replaceState(null, '', `?room=${message.code}`);
                break;
            case 'state': render(message); break;
            case 'word': wordAnswered(message); break;
            case 'reaction': showReaction(message.from, message.emoji); break;
            case 'error': notice(message.message); break;
            case 'gone':
                if (joinFallback) {
                    session = null;
                    send(joinFallback);
                    joinFallback = null;
                    break;
                }
                // A seat borrowed from localStorage belongs to another tab: leave it saved.
                if (session?.passive) session = null;
                else forgetSession();
                leaveRoom(message.message);
                break;
        }
    }

    function leaveRoom(text) {
        state = null;
        shownPhase = null;
        shownBoard = null;
        deadline = 0;
        $('timer').classList.add('hidden');
        $('roundLabel').classList.add('hidden');
        show('joinView');
        if (text) notice(text);
    }

    function enter(message) {
        const name = $('nicknameInput').value.trim();
        if (!name) {
            notice('Choose a nickname first');
            $('nicknameInput').focus();
            return;
        }
        localStorage.setItem('bw_nickname', name);
        // The saved seat is only replaced once the server lets us in somewhere.
        const join = { ...message, name, avatar, client: clientId() };
        const saved = loadSession();
        const rejoining = join.type === 'join' && saved?.code === join.code;
        session = rejoining ? { code: saved.code, token: saved.token } : null;
        joinFallback = rejoining ? join : null;
        pendingMessage = rejoining ? null : join;
        if (socket?.readyState === WebSocket.OPEN) {
            send(rejoining ? { type: 'resume', ...session } : join);
            pendingMessage = null;
        } else {
            connect();
        }
    }

    // ── Rendering ──────────────────────────────────────────────────────────

    const me = () => state.players.find(p => p.id === state.you);

    function render(next) {
        state = next;
        joinFallback = null;
        const phaseChanged = state.phase !== shownPhase;
        shownPhase = state.phase;
        deadline = state.remainingMs ? Date.now() + state.remainingMs : 0;
        forceAt = Date.now() + state.forceInMs;

        const inMatch = state.phase !== 'lobby' && state.phase !== 'final';
        $('roundLabel').classList.toggle('hidden', !inMatch);
        $('roundLabel').textContent = `Round ${state.round}/${state.totalRounds}`;
        tick();
        if (phaseChanged) window.scrollTo(0, 0);

        if (state.phase === 'lobby') renderLobby();
        else if (state.phase === 'countdown') renderCountdown();
        else if (state.phase === 'playing') renderRound();
        else if (state.phase === 'scoring') {
            boardInput.clear();
            $('game').classList.add('game-over');
            $('selected-word').textContent = "Time's up!";
            if (phaseChanged) play(sounds.timeUp);
        } else renderResults();
    }

    function playerName(player) {
        const tags = [
            player.id === state.hostId && 'Host',
            player.id === state.you && 'You',
            !player.connected && (player.left ? 'Left' : 'Disconnected'),
        ].filter(Boolean).join(' · ');
        return el('span', { class: 'player-name' }, player.name, tags ? el('small', {}, tags) : null);
    }

    function renderLobby() {
        show('lobbyView');
        const host = state.hostId === state.you;
        $('roomCode').textContent = state.code;

        for (const button of $('langChoice').children) {
            button.setAttribute('aria-pressed', String(button.dataset.lang === state.settings.lang));
            button.disabled = !host;
        }
        for (const button of $('durationChoice').children) {
            button.setAttribute('aria-pressed', String(Number(button.dataset.duration) === state.settings.duration));
            button.disabled = !host;
        }
        $('settingsHint').textContent = host ? '' : 'The host chooses the settings';

        $('lobbyPlayers').replaceChildren(...state.players.map(p => el('li', { class: 'player-head', 'data-player': p.id },
            Avatars.element(p.avatar),
            playerName(p),
            p.ready ? el('span', { class: 'ready-mark' }, '✓ Ready') : null,
            host && p.id !== state.you
                ? el('button', { type: 'button', class: 'kick-btn', 'aria-label': `Remove ${p.name}`, onclick: () => send({ type: 'kick', id: p.id }) }, '✕')
                : null,
        )));

        const ready = me().ready;
        $('lobbyHint').textContent = state.players.length < 2
            ? 'Waiting for at least one more player'
            : 'The game starts when everyone is ready';
        $('readyBtn').textContent = ready ? 'Not ready after all' : "I'm ready";
    }

    function renderCountdown() {
        show('countdownView');
        $('countdownTitle').textContent = `Round ${state.round} of ${state.totalRounds}`;
        const news = (state.results ?? []).filter(r => r.bonus).map(r => {
            const player = state.players.find(p => p.id === r.id);
            return el('li', {}, `🍆 ${player?.name ?? 'Player'} +${r.bonus} bonus`);
        });
        $('bonusNews').replaceChildren(...news);
    }

    const boardInput = BoardInput.mount({
        boardEl: $('board'),
        selectedWordEl: $('selected-word'),
        getLetters: () => shownBoard ?? [],
        isLocked: () => state?.phase !== 'playing',
        isOver: () => state?.phase !== 'playing',
        onSwipeEnd: () => submitWord(),
        onTileAdded: () => play(sounds.tap),
        keepSelectionOn: '#submitWord',
    });

    function renderRound() {
        show('game');
        $('game').classList.remove('game-over');
        if (String(shownBoard) !== String(state.board)) {
            shownBoard = state.board;
            boardInput.render();
            $('selected-word').textContent = '';
        }
        $('foundWordsHeading').textContent = `Found Words: ${state.myWords.length}`;
        $('myWords').replaceChildren(...[...state.myWords].reverse().map(w => el('li', {}, w)));
    }

    function submitWord() {
        const word = boardInput.word();
        boardInput.clear();
        if (!word) return;
        if (word.length < 3) return flash(WORD_ERRORS.short, '#ff9900');
        if (state.myWords.includes(word)) return flash(WORD_ERRORS.duplicate, '#ff9900');
        send({ type: 'word', word });
    }

    function flash(text, colour) {
        const target = $('selected-word');
        target.textContent = text;
        target.style.color = colour;
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => { target.textContent = ''; target.style.color = 'white'; }, 1500);
    }

    function wordAnswered({ word, ok, reason }) {
        if (state?.phase !== 'playing') return;
        if (ok) {
            flash(`+${calculateScore(word)} ${word.toUpperCase()}`, '#00dd00');
            play(sounds.correct);
        } else {
            flash(WORD_ERRORS[reason] ?? 'Not accepted', '#ff4444');
            play(sounds.wrong);
        }
    }

    // ── Results ────────────────────────────────────────────────────────────

    function wordChip(owner, entry, voting) {
        const mine = owner.id === state.you;
        const votes = Object.values(entry.votes);
        const chip = el('li', { class: `${entry.status}${entry.awarded ? ' awarded' : ''}` },
            entry.points ? `${entry.word} +${entry.points}` : entry.word);

        if (entry.status !== 'unique') return chip;

        const voteButton = (label, agree, description) => el('button', {
            type: 'button', class: 'chip-btn', 'aria-label': `${description} ${entry.word}`,
            'aria-pressed': String(entry.votes[state.you] === agree),
            onclick: () => send({ type: 'vote', owner: owner.id, word: entry.word, agree }),
        }, label);

        if (voting && mine) {
            chip.append(el('button', {
                type: 'button', class: 'chip-btn', 'aria-label': `Claim bonus for ${entry.word}`,
                'aria-pressed': String(entry.tagged),
                onclick: () => send({ type: 'tag', word: entry.word, tagged: !entry.tagged }),
            }, '🍆'));
        } else if (voting && entry.tagged) {
            chip.append(voteButton('🍆', true, 'Agree on'), voteButton('❌', false, 'Reject'));
        }

        if (entry.awarded) chip.append('🍆 +3');
        else if (voting && entry.tagged) {
            const voters = state.players.filter(p => p.connected && p.id !== owner.id).length;
            chip.append(el('small', {}, `${votes.filter(Boolean).length}/${voters}`));
        }
        return chip;
    }

    const chipList = (owner, result, voting) =>
        el('ul', { class: 'chips' }, ...result.words.map(w => wordChip(owner, w, voting)));

    /** The end screen lists every round, so the whole match can be compared. */
    function roundBlocks(player) {
        return (state.history ?? []).map((results, index) => {
            const result = results.find(r => r.id === player.id);
            if (!result) return null;
            return el('div', { class: 'round-block' },
                el('h3', {}, el('span', {}, `Round ${index + 1}`), el('span', {}, `+${result.points + result.bonus}`)),
                result.words.length ? chipList(player, result, false) : el('p', { class: 'no-words' }, 'No words'),
            );
        }).filter(Boolean);
    }

    function renderResults() {
        show('resultsView');
        const final = state.phase === 'final';
        const voting = state.phase === 'results';
        const winners = state.players.filter(p => state.winners.includes(p.id));

        $('resultsTitle').textContent = final
            ? (winners.length > 1
                ? `It's a tie: ${winners.map(p => p.name).join(' & ')}`
                : `🏆 ${winners[0]?.name ?? 'Nobody'} wins!`)
            : `Round ${state.round} results`;
        $('resultsHint').textContent = voting
            ? 'Special word? Tag it with 🍆 — it earns +3 if everyone else agrees.'
            : '';

        const standing = [...state.players].sort((a, b) => b.total - a.total || b.longest - a.longest);
        $('resultsList').replaceChildren(...standing.map(player => {
            const result = state.results?.find(r => r.id === player.id);
            const gained = result && !final ? `+${result.points + result.bonus} this round` : '';
            return el('section', { class: `result-card${state.winners.includes(player.id) ? ' winner' : ''}`, 'data-player': player.id },
                el('div', { class: 'player-head' },
                    Avatars.element(player.avatar),
                    playerName(player),
                    player.ready && voting ? el('span', { class: 'ready-mark' }, '✓') : null,
                    el('span', { class: 'score' }, String(player.total), el('small', {}, gained)),
                ),
                ...(final ? roundBlocks(player) : [result ? chipList(player, result, voting) : null]),
            );
        }));

        if (final) {
            $('nextBtn').textContent = 'Play again';
        } else {
            const waiting = (state.results ?? [])
                .filter(r => r.id !== state.you)
                .flatMap(r => r.words)
                .filter(w => w.tagged && w.votes[state.you] === undefined).length;
            const label = state.round < state.totalRounds ? 'Ready for next round' : 'Show the results';
            $('nextBtn').textContent = me().ready
                ? 'Waiting for others…'
                : waiting ? `${label} (${waiting} to vote)` : label;
        }
    }

    function showReaction(from, emoji) {
        const anchor = document.querySelector(`#resultsView [data-player="${from}"] .avatar`);
        if (!anchor) return;
        const rect = anchor.getBoundingClientRect();
        // Keep it on screen even when the sender's card is scrolled away.
        const top = Math.min(Math.max(rect.top - 20, 70), window.innerHeight - 170);
        const node = el('span', { class: 'reaction' }, emoji);
        node.style.left = `${rect.left}px`;
        node.style.top = `${top}px`;
        $('reactionLayer').appendChild(node);
        setTimeout(() => node.remove(), 2000);
    }

    // ── Timer ──────────────────────────────────────────────────────────────

    function tick() {
        if (!state) return;
        const seconds = Math.ceil(Math.max(0, deadline - Date.now()) / 1000);
        const counting = state.phase === 'playing';
        $('forceBtn').classList.toggle('hidden',
            !(state.phase === 'results' && state.hostId === state.you && Date.now() >= forceAt));
        $('timer').classList.toggle('hidden', !counting);
        $('timer').textContent = window.GameUtils.formatTimer(seconds);
        $('timer').classList.toggle('warning', counting && seconds <= 10);
        $('countdownNumber').textContent = seconds || 1;
    }
    setInterval(tick, 200);

    // ── Controls ───────────────────────────────────────────────────────────

    function pickAvatar(index) {
        avatar = index;
        localStorage.setItem('bw_avatar', String(index));
        [...$('avatarPicker').children].forEach((button, i) => button.setAttribute('aria-checked', String(i === index)));
    }

    for (let i = 0; i < Avatars.count; i++) {
        $('avatarPicker').appendChild(el('button', {
            type: 'button', role: 'radio', title: Avatars.name(i), onclick: () => pickAvatar(i),
        }, Avatars.element(i)));
    }
    pickAvatar(avatar < Avatars.count ? avatar : 0);

    for (const emoji of REACTIONS) {
        $('reactionBar').appendChild(el('button', { type: 'button', onclick: () => send({ type: 'react', emoji }) }, emoji));
    }

    $('nicknameInput').value = (localStorage.getItem('bw_nickname') || '').slice(0, 16);
    $('createBtn').addEventListener('click', () => enter({ type: 'create' }));
    $('joinForm').addEventListener('submit', e => {
        e.preventDefault();
        const code = $('codeInput').value.trim().toUpperCase();
        if (!code) return notice('Type the room code');
        enter({ type: 'join', code });
    });

    for (const button of $('langChoice').children) {
        button.addEventListener('click', () => send({ type: 'configure', lang: button.dataset.lang }));
    }
    for (const button of $('durationChoice').children) {
        button.addEventListener('click', () => send({ type: 'configure', duration: Number(button.dataset.duration) }));
    }
    $('readyBtn').addEventListener('click', () => send({ type: 'ready', ready: !me().ready }));
    $('nextBtn').addEventListener('click', () => {
        if (state.phase === 'final') send({ type: 'again' });
        else send({ type: 'ready', ready: !me().ready });
    });
    $('submitWord').addEventListener('click', submitWord);
    $('forceBtn').addEventListener('click', () => send({ type: 'force' }));

    $('inviteBtn').addEventListener('click', async () => {
        const link = `${location.origin}${location.pathname}?room=${state.code}`;
        try {
            await navigator.clipboard.writeText(link);
            notice('Invite link copied');
        } catch {
            notice(link, 8000);
        }
    });

    $('backBtn').addEventListener('click', () => {
        const question = state?.phase === 'final'
            ? 'Leave the room? You cannot come back to the scoreboard.'
            : state && state.phase !== 'lobby' ? 'Leave the match? You cannot rejoin.' : null;
        if (question && !confirm(question)) return;
        if (state) send({ type: 'leave' });
        forgetSession();
        location.href = 'index.html';
    });

    // ── Start ──────────────────────────────────────────────────────────────

    const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    if (invited) $('codeInput').value = invited;
    const saved = loadSession();
    if (saved && (!invited || saved.code === invited)) {
        session = saved;
        connect();
    }
})();
