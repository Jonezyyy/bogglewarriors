// Daily Challenge — client-side game logic.
// Plain script (no ES modules).
// Scoring + supersede helpers come from window.GameUtils (game-utils.browser.js,
// loaded before this script).
const { calculateScore, isSuperseded, formatTimer, rollDice } = window.GameUtils;

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
// A local server answers for itself, so test games stay out of the real results.
const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? '' : 'https://bogglewarriors-production.up.railway.app';
const GAME_DURATION = 90; // seconds

const { FINNISH_DICE } = window.DiceSets; // see dice-sets.browser.js

// ---------------------------------------------------------------------------
// Identity helpers
// ---------------------------------------------------------------------------
function getOrCreateUuid() {
    let id = localStorage.getItem('bw_uuid');
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('bw_uuid', id); }
    return id;
}

function getNickname()              { return localStorage.getItem('bw_nickname') || ''; }
function saveNickname(name)         { localStorage.setItem('bw_nickname', name.trim().slice(0, 20)); }

function todayKey() {
    // Helsinki date matches server
    return 'bw_daily_' + new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });
}

function progressKey() {
    return 'bw_daily_progress_' + new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });
}

function getStoredResult() {
    const raw = localStorage.getItem(todayKey());
    return raw ? JSON.parse(raw) : null;
}

function storeResult(data) {
    localStorage.setItem(todayKey(), JSON.stringify(data));
}

function getStoredProgress() {
    try {
        const raw = localStorage.getItem(progressKey());
        return raw ? JSON.parse(raw) : null;
    } catch { return null; }
}

function saveProgress() {
    if (isGameOver) return;
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });
    // Require an active game with a server-confirmed board for today.
    // Without this, the random backdrop drawn behind the
    // welcome modal would be persisted and later restored as a real board.
    if (challengeDate !== today) return;
    if (!boardLetters || boardLetters.length !== 16) return;
    try {
        localStorage.setItem(progressKey(), JSON.stringify({
            date: today,
            boardLetters,
            foundWords: Array.from(foundWords.entries()),
            gameId: playLog?.id,
            log: playLog?.words(),
            timeLeft,
        }));
    } catch (_) { /* quota exceeded — ignore */ }
}

function clearProgress() {
    localStorage.removeItem(progressKey());
}

// ---------------------------------------------------------------------------
// Date from URL  (/daily/2026-04-01  OR  ?date=2026-04-01)
// ---------------------------------------------------------------------------
function getDateFromUrl() {
    const parts = window.location.pathname.split('/');
    const last = parts[parts.length - 1];
    if (/^\d{4}-\d{2}-\d{2}$/.test(last)) return last;
    const param = new URLSearchParams(window.location.search).get('date');
    if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) return param;
    return null; // server defaults to today
}

// ---------------------------------------------------------------------------
// DOM refs
// ---------------------------------------------------------------------------
const boardEl          = document.getElementById('board');
const selectedWordEl   = document.getElementById('selected-word');
const submitWordBtn    = document.getElementById('submitWord');
const totalScoreEl     = document.getElementById('totalScore');
const foundWordsHeadEl = document.getElementById('foundWordsHeading');
const timerEl          = document.getElementById('timer');
const gameEl           = document.getElementById('game');
const resultsOverlay   = document.getElementById('resultsOverlay');
const playersList      = document.getElementById('players-list');
const resultsSummaryEl = document.getElementById('results-summary');
const resultsDateEl    = document.getElementById('results-date');
const resultsRatingEl  = document.getElementById('results-rating');
const prevDayBtn       = document.getElementById('prevDayBtn');
const nextDayBtn       = document.getElementById('nextDayBtn');
const playingAsLabel   = document.getElementById('playing-as-label');

// Nickname modal (pre-game)
const nicknameOverlay  = document.getElementById('nicknameOverlay');
const nicknameInput    = document.getElementById('nicknameInput');
const nicknameSubmit   = document.getElementById('nicknameSubmit');
const nicknameError    = document.getElementById('nicknameError');

// Welcome back modal
const welcomeOverlay   = document.getElementById('welcomeOverlay');
const welcomeName      = document.getElementById('welcomeName');
const welcomeStart     = document.getElementById('welcomeStart');
const changeNameBtn    = document.getElementById('changeNameBtn');

const shareBtnEl       = document.getElementById('shareBtn');

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
let boardLetters   = [];
let foundWords     = new Map();  // word → { nominativePlural, isNominativePlural }
let timeLeft       = GAME_DURATION;
let timerInterval  = null;
let isGameOver     = false;
let isCountdown    = false;
let challengeDate  = null;  // will be set from server response
let viewingDate    = null;  // date currently shown in the results drawer
let pollInterval   = null;
let playLog        = null;

function startPlayLog(id, words = {}) {
    playLog = window.PlayLog?.start({
        mode: 'daily',
        language: 'fi',
        letters: boardLetters,
        id,
        ...words,
        duration: () => (GAME_DURATION - timeLeft) * 1000,
    });
}

// Sounds (reuse existing assets)
const sounds = window.Sounds.create({
    tap: { src: 'sounds/tap.m4a', volume: 0.5 },
    correct: { src: 'sounds/correct_answer.mp3' },
    incorrect: { src: 'sounds/incorrect_answer.mp3' },
    timeUp: { src: 'sounds/time_up.mp3' },
});

// ---------------------------------------------------------------------------
// Scoring helpers (thin wrappers around game-utils)
// ---------------------------------------------------------------------------
function calculateTotalScore() {
    return window.GameUtils.calculateTotalScore(foundWords);
}

// ---------------------------------------------------------------------------
// Board input (selection, swipe/touch, path canvas) — see board-input.js
// ---------------------------------------------------------------------------
const boardInput = window.BoardInput.mount({
    boardEl,
    selectedWordEl,
    getLetters: () => boardLetters,
    isLocked: () => isGameOver || isCountdown,
    isOver: () => isGameOver,
    onSwipeEnd: () => submitWord(),
    onTileAdded: () => { sounds.play('tap'); },
    keepSelectionOn: '#submitWord',
});

function renderBoard(letters) {
    boardLetters = letters;
    boardInput.render();
}

// ---------------------------------------------------------------------------
// Word submission
// ---------------------------------------------------------------------------
async function submitWord() {
    const word = boardInput.word();
    boardInput.clear();

    if (word.length < 3) { playLog?.rejected(word, 'short'); flash('Too short — min 3 letters', '#ff9900', 2000); return; }
    if (foundWords.has(word)) { playLog?.rejected(word, 'duplicate'); flash('Word already found!', '#ff9900', 2000); return; }

    // Validate via server
    let result;
    try {
        const r = await fetch(
            `${API}/validate-word/${encodeURIComponent(word)}?lang=fi&dict=sanakirja`,
            { signal: AbortSignal.timeout(5000) }
        );
        result = await r.json();
    } catch {
        playLog?.rejected(word, 'error');
        flash('Server is not responding', '#ff4444', 3000);
        return;
    }

    if (!result.exists) {
        playLog?.rejected(word, 'unknown');
        flash('Not a word', '#ff4444');
        sounds.play('incorrect');
        return;
    }

    // Reject base word if its plural is already found (matches solo game behavior)
    if (result.nominativePlural && !result.isNominativePlural && foundWords.has(result.nominativePlural)) {
        playLog?.rejected(word, 'plural');
        flash('Plural already found!', '#ff9900', 2000);
        sounds.play('incorrect');
        return;
    }

    foundWords.set(word, {
        nominativePlural: result.nominativePlural,
        isNominativePlural: result.isNominativePlural,
    });

    playLog?.found(word);
    const score = calculateScore(word);
    const total = calculateTotalScore();
    totalScoreEl.textContent = total;
    updateFoundWordsList();

    // If this word is the plural of an already-found base word, show the delta
    const baseEntry = Array.from(foundWords.entries())
        .find(([w, m]) => w !== word && m.nominativePlural === word);
    if (baseEntry) {
        const extraPoints = score - calculateScore(baseEntry[0]);
        flash(`Plural +${extraPoints} ${word.toUpperCase()}`, '#00dd00', 1500);
    } else {
        flash(`+${score} ${word.toUpperCase()}`, '#00dd00', 1500);
    }

    sounds.play('correct');
    saveProgress();
}

function flash(text, color = 'white', ms = 1800) {
    selectedWordEl.textContent = text;
    selectedWordEl.style.color = color;
    setTimeout(() => { selectedWordEl.textContent = ''; selectedWordEl.style.color = 'white'; }, ms);
}

// ---------------------------------------------------------------------------
// Found words sidebar
// ---------------------------------------------------------------------------
function updateFoundWordsList() {
    ['foundWords-34', 'foundWords-5', 'foundWords-6', 'foundWords-7plus'].forEach(id => {
        document.getElementById(id).innerHTML = '';
    });

    let count = 0;
    for (const [word, meta] of foundWords) {
        const len = word.length;
        const listId = len <= 4 ? 'foundWords-34' : len === 5 ? 'foundWords-5' : len === 6 ? 'foundWords-6' : 'foundWords-7plus';
        const li = document.createElement('li');
        li.textContent = word;
        if (isSuperseded(word, foundWords)) li.style.textDecoration = 'line-through';
        document.getElementById(listId).appendChild(li);
        count++;
    }
    foundWordsHeadEl.textContent = `Found Words: ${count}`;
    const hint = document.getElementById('emptyFoundHint');
    if (hint) hint.classList.toggle('hidden', count > 0);
}

// ---------------------------------------------------------------------------
// Timer
// ---------------------------------------------------------------------------
function startTimer() {
    timerEl.textContent = formatTimer(timeLeft);
    timerInterval = setInterval(() => {
        timeLeft--;
        timerEl.textContent = formatTimer(timeLeft);
        if (timeLeft <= 10) timerEl.classList.add('warning');
        if (timeLeft % 5 === 0) saveProgress(); // throttled progress save
        if (timeLeft <= 0) endGame();
    }, 1000);
}

// ---------------------------------------------------------------------------
// Countdown (3-2-1-Go)
// ---------------------------------------------------------------------------
function startCountdown(onDone) {
    isCountdown = true;
    let n = 3;
    timerEl.textContent = n;
    const tiles = boardEl.querySelectorAll('.tile');
    // Shake + randomise letters during countdown, like solo mode
    tiles.forEach(t => {
        t.style.animationDelay = `${(Math.random() * 0.35).toFixed(2)}s`;
        t.classList.add('shuffle-shake');
    });
    const shuffleId = setInterval(() => {
        const fake = rollDice(FINNISH_DICE);
        tiles.forEach((t, i) => t.querySelector('span').textContent = fake[i].toUpperCase());
    }, 300);
    const id = setInterval(() => {
        n--;
        if (n <= 0) {
            clearInterval(id);
            clearInterval(shuffleId);
            timerEl.textContent = 'Go!';
            timerEl.classList.remove('warning');
            // Restore real board letters
            tiles.forEach((t, i) => t.querySelector('span').textContent = boardLetters[i].toUpperCase());
            tiles.forEach(t => {
                t.classList.remove('shuffle-shake');
                t.style.animationDelay = '';
            });
            setTimeout(() => {
                isCountdown = false;
                timerEl.textContent = formatTimer(GAME_DURATION);
                onDone();
            }, 600);
        } else {
            timerEl.textContent = n;
        }
    }, 1000);
}

// ---------------------------------------------------------------------------
// End game + submit to server
// ---------------------------------------------------------------------------
async function endGame() {
    if (isGameOver) return;
    clearInterval(timerInterval);
    isGameOver = true;
    playLog?.end('finished');
    boardInput.clear();
    gameEl.classList.add('game-over');
    timerEl.textContent = "Time's up!";
    timerEl.classList.add('warning');
    sounds.play('timeUp');

    const wordList = Array.from(foundWords.keys());

    try {
        const uuid = getOrCreateUuid();
        const nickname = getNickname();
        const resp = await fetch(`${API}/daily/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uuid, nickname, foundWords: wordList, date: challengeDate }),
        });

        if (resp.status === 409) {
            // Already submitted (e.g. tab was open in two tabs)
        } else if (!resp.ok) {
            console.error('Submit failed:', await resp.text());
        }
    } catch (err) {
        console.error('Submit error:', err);
    }

    // Cache result in localStorage
    storeResult({
        foundWords: wordList,
        score: calculateTotalScore(),
        date: challengeDate,
        completedAt: Date.now(),
    });
    clearProgress();

    // Transition to results
    await showResults();
}

// ---------------------------------------------------------------------------
// Overlay a11y helpers (Escape, focus trap, focus restore)
// ---------------------------------------------------------------------------
const FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const _overlayFocusReturn = new Map();

function showOverlay(el) {
    if (!el) return;
    _overlayFocusReturn.set(el.id, document.activeElement);
    if (el.classList.contains('drawer-overlay')) el.classList.add('active');
    el.classList.remove('hidden');
    el.setAttribute('aria-hidden', 'false');
    const first = el.querySelector(FOCUSABLE_SEL);
    if (first) setTimeout(() => first.focus(), 0);
}

function hideOverlay(el) {
    if (!el) return;
    if (el.classList.contains('drawer-overlay')) el.classList.remove('active');
    if (el.classList.contains('modal-overlay')) el.classList.add('hidden');
    el.setAttribute('aria-hidden', 'true');
    const prev = _overlayFocusReturn.get(el.id);
    _overlayFocusReturn.delete(el.id);
    if (prev && typeof prev.focus === 'function') {
        try { prev.focus(); } catch (_) { /* ignore */ }
    }
}

document.addEventListener('keydown', (e) => {
    const open = document.querySelector('.drawer-overlay.active, .modal-overlay:not(.hidden)');
    if (!open) return;
    if (e.key === 'Escape') {
        e.preventDefault();
        hideOverlay(open);
        return;
    }
    if (e.key === 'Tab') {
        const focusables = Array.from(open.querySelectorAll(FOCUSABLE_SEL))
            .filter(el => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault(); first.focus();
        }
    }
});

// ---------------------------------------------------------------------------
// Results screen
// ---------------------------------------------------------------------------
function openResultsDrawer() {
    showOverlay(resultsOverlay);
}

async function showResults() {
    openResultsDrawer();

    const stored = getStoredResult();
    const score = stored?.score ?? calculateTotalScore();
    const wordCount = stored?.foundWords?.length ?? foundWords.size;

    resultsDateEl.textContent = `Challenge date: ${challengeDate}`;
    resultsSummaryEl.textContent = `You found ${wordCount} words — score: ${score} pts`;

    playingAsLabel.textContent = `Playing as: ${getNickname()}`;

    await refreshLeaderboard();
    // Poll every 30s
    pollInterval = setInterval(refreshLeaderboard, 30_000);
}

// date helpers
function dateAddDays(dateStr, n) {
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString('sv-SE');
}

function today() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });
}

async function refreshLeaderboard() {
    const date = viewingDate || challengeDate || new URLSearchParams(window.location.search).get('date') || '';
    try {
        const r = await fetch(`${API}/daily/leaderboard?date=${date}&includeWords=true`);
        const data = await r.json();
        renderRating(resultsRatingEl, data, { showCount: true });
        renderPlayers(data.entries || []);
    } catch (err) {
        console.error('Leaderboard poll error:', err);
    }
    updateDateNav();
}

// One to five stars.
const RATING_LABELS = ['A few words', 'A pack of words', 'Lots of words', 'A horde of words', 'A swarm of words'];

/** Board rating as stars; left empty when the server sent none. The word count is for the leaderboard only. */
function renderRating(el, { stars, possibleWords }, { showCount = false } = {}) {
    el.textContent = '';
    if (stars) {
        const row = document.createElement('span');
        row.className = 'stars';
        for (let i = 1; i <= 5; i++) {
            const star = document.createElement('span');
            star.textContent = '★';
            if (i > stars) star.className = 'empty';
            row.appendChild(star);
        }
        const label = RATING_LABELS[stars - 1];
        el.append(row, showCount ? `${label} · ${possibleWords} possible` : label);
    }
    const count = showCount ? `, ${possibleWords} possible words` : '';
    if (stars) el.setAttribute('aria-label', `Board rating ${stars} of 5, ${RATING_LABELS[stars - 1]}${count}`);
    else el.removeAttribute('aria-label');
}

/** Show today's rating in the modals that come before the game. */
async function showTodaysRating() {
    try {
        const r = await fetch(`${API}/daily/board`);
        const data = await r.json();
        document.querySelectorAll('.modal .board-rating').forEach(el => renderRating(el, data));
    } catch (_) { /* the rating is optional */ }
}

function updateDateNav() {
    const d = viewingDate || challengeDate || today();
    resultsDateEl.textContent = `Challenge date: ${d}`;
    nextDayBtn.disabled = d >= today();
    nextDayBtn.style.opacity = nextDayBtn.disabled ? '0.3' : '';
}

// Results drawer date navigation
prevDayBtn.addEventListener('click', async () => {
    const base = viewingDate || challengeDate || today();
    viewingDate = dateAddDays(base, -1);
    resultsSummaryEl.textContent = '';
    playingAsLabel.textContent = '';
    playersList.innerHTML = '';
    resultsRatingEl.textContent = '';
    await refreshLeaderboard();
});

nextDayBtn.addEventListener('click', async () => {
    const base = viewingDate || challengeDate || today();
    const next = dateAddDays(base, 1);
    if (next > today()) return;
    viewingDate = next;
    // If navigated back to today, restore player's own results
    if (viewingDate === (challengeDate || today())) {
        viewingDate = null;
        const stored = getStoredResult();
        if (stored && stored.date === (challengeDate || today())) {
            resultsSummaryEl.textContent = `You found ${stored.foundWords.length} words — score: ${stored.score} pts`;
            playingAsLabel.textContent = `Playing as: ${getNickname()}`;
        } else {
            resultsSummaryEl.textContent = '';
            playingAsLabel.textContent = '';
        }
    } else {
        resultsSummaryEl.textContent = '';
        playingAsLabel.textContent = '';
    }
    playersList.innerHTML = '';
    resultsRatingEl.textContent = '';
    await refreshLeaderboard();
});

// Results drawer open/close
document.getElementById('leaderboardBtn').addEventListener('click', () => {
    viewingDate = null;
    openResultsDrawer();
});
document.getElementById('resultsClose').addEventListener('click', () => {
    hideOverlay(resultsOverlay);
});
// #19 — only close on a click that *both* started and ended on the overlay backdrop.
// Without this, a drag that starts inside the drawer and releases on the backdrop
// (e.g. flicking text selection) was closing the drawer.
let _resultsMouseDownOnBackdrop = false;
resultsOverlay.addEventListener('mousedown', e => {
    _resultsMouseDownOnBackdrop = (e.target === resultsOverlay);
});
resultsOverlay.addEventListener('click', e => {
    if (e.target === resultsOverlay && _resultsMouseDownOnBackdrop) hideOverlay(resultsOverlay);
    _resultsMouseDownOnBackdrop = false;
});

// #7 + #28 — Back button: warn if a game is in progress, otherwise navigate.
const backBtnEl = document.getElementById('backBtn');
function isGameInProgress() {
    return !isGameOver && Array.isArray(boardLetters) && boardLetters.length === 16
        && typeof timeLeft === 'number' && timeLeft > 0 && timeLeft < GAME_DURATION;
}
if (backBtnEl) {
    backBtnEl.addEventListener('click', () => {
        if (isGameInProgress()) {
            const ok = confirm('Quit the daily challenge? Your progress is saved and you can resume later today.');
            if (!ok) return;
        }
        window.location.href = 'index.html';
    });
}
window.addEventListener('beforeunload', e => {
    if (isGameInProgress()) {
        e.preventDefault();
        e.returnValue = '';
        return '';
    }
});

function renderPlayers(entries) {
    const myUuid = getOrCreateUuid();
    // We don't have other players' UUIDs from the leaderboard — identify self by nickname match
    const myNickname = getNickname();

    playersList.innerHTML = '';

    // Sort: self first, then by rank
    const sorted = [...entries].sort((a, b) => {
        const aMe = a.nickname === myNickname;
        const bMe = b.nickname === myNickname;
        if (aMe && !bMe) return -1;
        if (bMe && !aMe) return 1;
        return a.rank - b.rank;
    });

    for (const entry of sorted) {
        const isMe = entry.nickname === myNickname;
        const card = document.createElement('div');
        card.className = 'player-card' + (isMe ? ' is-self' : '');

        const words = entry.words ?? [];
        const header = `
            <div class="player-card-header">
                <span class="player-nickname">${escHtml(entry.nickname)}${isMe ? ' (you)' : ''}</span>
                <span class="player-score">${entry.score} pts</span>
                <span class="player-unique-count">${entry.uniqueWordCount} unique</span>
            </div>`;

        const chips = words.map(w => {
            const cls = w.isSuperseded ? ' superseded' : w.isUnique ? '' : ' stolen';
            return `<span class="word-chip${cls}">${escHtml(w.word)}</span>`;
        }).join('');

        card.innerHTML = header + `<div class="player-words">${chips}</div>`;
        playersList.appendChild(card);
    }
}

function escHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ---------------------------------------------------------------------------
// Share
// ---------------------------------------------------------------------------
shareBtnEl.addEventListener('click', async () => {
    const url = `${window.location.origin}/daily/${challengeDate}`;
    const showCopied = () => {
        shareBtnEl.textContent = 'Copied!';
        setTimeout(() => { shareBtnEl.textContent = '🔗 Copy link'; }, 2000);
    };
    // Try the modern clipboard API (requires HTTPS + user gesture, may be undefined on iOS Safari < 13.4)
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(url);
            showCopied();
            return;
        }
    } catch (_) { /* fall through to legacy */ }
    // Legacy fallback: hidden textarea + execCommand('copy')
    try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) { showCopied(); return; }
    } catch (_) { /* fall through */ }
    // Last resort: show the URL so the user can copy manually
    prompt('Copy this link:', url);
});

// ---------------------------------------------------------------------------
// Nickname modal (pre-game)
// ---------------------------------------------------------------------------
nicknameInput.addEventListener('input', () => {
    nicknameError.textContent = '';
    nicknameSubmit.disabled = nicknameInput.value.trim().length === 0;
});

nicknameSubmit.addEventListener('click', () => {
    const name = nicknameInput.value.trim();
    if (!name) return;
    saveNickname(name);
    hideOverlay(nicknameOverlay);
    startGame();
});

nicknameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !nicknameSubmit.disabled) nicknameSubmit.click();
});

// ---------------------------------------------------------------------------
// Welcome back modal (returning user, hasn't played today)
// ---------------------------------------------------------------------------
welcomeStart.addEventListener('click', () => {
    hideOverlay(welcomeOverlay);
    startGame();
});

changeNameBtn.addEventListener('click', () => {
    hideOverlay(welcomeOverlay);
    nicknameInput.value = '';
    nicknameError.textContent = '';
    nicknameSubmit.disabled = true;
    showOverlay(nicknameOverlay);
    nicknameInput.focus();
});

// ---------------------------------------------------------------------------
// Submit word button
// ---------------------------------------------------------------------------
submitWordBtn.addEventListener('click', () => {
    sounds.play('tap');
    submitWord();
});

// ---------------------------------------------------------------------------
// Game start
// ---------------------------------------------------------------------------
async function startGame() {
    // Fetch board from server
    const dateParam = challengeDate ? `?date=${challengeDate}` : '';
    let boardData;
    try {
        const r = await fetch(`${API}/daily/board${dateParam}`);
        boardData = await r.json();
    } catch (err) {
        alert('Could not load today\'s board. Please check your connection.');
        return;
    }

    challengeDate = boardData.date;
    resultsDateEl.textContent = `Challenge date: ${challengeDate}`;

    // Board is already rendered + visible behind the modal; just load real letters
    boardLetters = boardData.letters;
    startCountdown(() => {
        timeLeft = GAME_DURATION;
        startPlayLog();
        startTimer();
        saveProgress();
    });
}

// Save progress when the user backgrounds / closes the tab
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveProgress();
});
window.addEventListener('pagehide', saveProgress);

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
async function init() {
    const urlDate = getDateFromUrl();
    if (urlDate) {
        challengeDate = urlDate;
    }

    const isPastDate = urlDate && urlDate < new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });

    // Past date: show leaderboard only (view-only mode)
    if (isPastDate) {
        challengeDate = urlDate;
        resultsDateEl.textContent = `Challenge date: ${challengeDate}`;
        resultsSummaryEl.textContent = 'This challenge is closed.';
        playingAsLabel.textContent = '';
        openResultsDrawer();
        await refreshLeaderboard();
        return;
    }

    // Check if already played today
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });
    const stored = getStoredResult();
    if (stored && stored.date === today) {
        challengeDate = today;
        const completedSuffix = stored.completedAt
            ? ` · finished ${new Date(stored.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            : '';
        resultsSummaryEl.textContent =
            `You found ${stored.foundWords.length} words — score: ${stored.score} pts${completedSuffix}`;
        resultsDateEl.textContent = `Challenge date: ${challengeDate}`;
        playingAsLabel.textContent = `Playing as: ${getNickname()}`;
        // Load the board in the background (disabled)
        try {
            const r = await fetch(`${API}/daily/board?date=${challengeDate}`);
            const boardData = await r.json();
            renderBoard(boardData.letters);
            isGameOver = true;
            selectedWordEl.textContent = 'Already played';
            selectedWordEl.style.color = 'white';
            gameEl.classList.remove('hidden');
            gameEl.classList.add('game-over');
        } catch (_) { /* board fetch failed — just show results without background */ }
        openResultsDrawer();
        await refreshLeaderboard();
        pollInterval = setInterval(refreshLeaderboard, 30_000);
        return;
    }

    // Check for an in-progress game (tab closed / reload mid-game)
    const progress = getStoredProgress();
    if (progress && progress.date === today
        && Array.isArray(progress.boardLetters) && progress.boardLetters.length === 16
        && typeof progress.timeLeft === 'number' && progress.timeLeft > 0) {
        // Verify the stored board actually matches today's real board before
        // trusting it. Otherwise stale/fake letters could be resumed and the
        // server would reject every submitted word.
        let serverBoard;
        try {
            const r = await fetch(`${API}/daily/board?date=${today}`);
            serverBoard = await r.json();
        } catch (_) { /* network failure — fall through to fresh start */ }

        const matchesToday = serverBoard
            && Array.isArray(serverBoard.letters)
            && serverBoard.letters.length === 16
            && serverBoard.letters.every((l, i) => l === progress.boardLetters[i]);

        if (matchesToday) {
            challengeDate = today;
            resultsDateEl.textContent = `Challenge date: ${challengeDate}`;
            boardLetters = progress.boardLetters;
            renderBoard(boardLetters);
            gameEl.classList.remove('hidden');
            // Restore found words
            foundWords = new Map(progress.foundWords || []);
            timeLeft = progress.timeLeft;
            totalScoreEl.textContent = calculateTotalScore();
            updateFoundWordsList();
            startPlayLog(progress.gameId,
                progress.log ?? { found: Array.from(foundWords.keys(), word => ({ word })) });
            // Resume directly into the timer (skip welcome modal + countdown)
            startTimer();
            return;
        }

        // Stored progress is stale — discard and fall through to fresh start.
        clearProgress();
    }

    // First time today — show the board behind the modal immediately
    renderBoard(rollDice(FINNISH_DICE));
    gameEl.classList.remove('hidden');
    showTodaysRating();

    if (!getNickname()) {
        showOverlay(nicknameOverlay);
        // startGame() is called from nickname submit handler
    } else {
        welcomeName.textContent = getNickname();
        showOverlay(welcomeOverlay);
        // startGame() is called from welcomeStart handler
    }
}

document.addEventListener('DOMContentLoaded', init);
