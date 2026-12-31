// Quiz page. Rules live in tietovisa-rules.js (window.TietovisaRules).
const Rules = window.TietovisaRules;
// A local server answers for itself, so test games stay out of the real statistics.
const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? '' : 'https://bogglewarriors-production.up.railway.app';
const AREAS = Rules.AREAS;
const LENGTHS = [5, 10, 15];
const PLAYED_KEY = 'bw_quiz_played';
const HIDDEN_KEY = 'bw_quiz_hidden';
const PENDING_KEY = 'bw_quiz_pending_ratings';
const NAMES_KEY = 'bw_quiz_names';
const LOOKS_KEY = 'bw_quiz_looks';
const BEST_KEY = 'bw_quiz_best';
const DEVICE_KEY = 'bw_quiz_device';

const $ = id => document.getElementById(id);
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
let cards = [];
let state = null;
let selected = null;
let rating = 0;
let gameAreas = [];
let lastTurn = null; // the player whose turn was last announced
let lastLeaders = [];
let viewing = null; // index of the earlier card on screen, null for the current one

function readList(key) {
    try {
        const list = JSON.parse(localStorage.getItem(key));
        return Array.isArray(list) ? list : [];
    } catch { return []; }
}

function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

const addOnce = (key, value) => store(key, [...new Set([...readList(key), value])]);
/** Moves the card to the end of the list, so the longest unseen one returns first. */
const markPlayed = id => store(PLAYED_KEY, [...readList(PLAYED_KEY).filter(x => x !== id), id]);
const playable = () => cards.filter(c => !readList(HIDDEN_KEY).includes(c.id));

// ── Statistics ─────────────────────────────────────────────────────────
/** A random id for this browser. It says nothing about who is playing. */
const device = (() => {
    const fresh = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8)).join('-');
    try {
        const id = localStorage.getItem(DEVICE_KEY) || fresh;
        localStorage.setItem(DEVICE_KEY, id);
        return id;
    } catch { return fresh; }
})();
let turnStart = 0;

/** Fire and forget: a lost statistic must never disturb the game. */
function logEvent(type, data) {
    fetch(`${API}/quiz/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, device, ...data }),
        keepalive: true,
    }).catch(err => console.error('Statistic not sent:', err));
}

const logGame = type => logEvent(type, { areas: gameAreas, rounds: state.cards.length, players: state.players.length });
/** What an answer or a pass happened to, read before the rules change it. */
const turnData = () => ({
    cardId: state.card.id,
    opened: Object.keys(state.opened).length,
    ms: Math.round(performance.now() - turnStart),
});

/** A new card is on the table. */
function showCard() {
    turnStart = performance.now();
    logEvent('show', { cardId: state.card.id });
}

// ── Setup ──────────────────────────────────────────────────────────────
const checkedAreas = () => [...document.querySelectorAll('#areas input:checked')].map(i => i.value);
/** A shared card is named after the first of its areas that is in this game. */
const areaOf = card => card.areas.find(a => gameAreas.includes(a)) ?? card.areas[0];
const areaName = card => AREAS[areaOf(card)];
const nameInputs = () => [...document.querySelectorAll('#names input')];
const names = () => nameInputs().map(i => i.value.trim().slice(0, 16)).filter(Boolean);

/** The picture of a player: a gladiator that brings its own colour. */
function icon(look) {
    const avatar = Avatars.element(look);
    avatar.classList.add(`look-${look}`);
    avatar.setAttribute('aria-hidden', 'true');
    return avatar;
}
const lookOf = player => player.look ?? state.players.indexOf(player);

/** The next gladiator after this one that no other player has. */
function freeLook(from) {
    const taken = [...document.querySelectorAll('.q-seat')].map(b => Number(b.dataset.look));
    for (let step = 1; step <= Avatars.count; step++) {
        const look = (from + step) % Avatars.count;
        if (!taken.includes(look)) return look;
    }
    return from;
}

function setLook(seat, look) {
    seat.dataset.look = look;
    seat.replaceChildren(icon(look));
}

function addNameRow(value = '', look = freeLook(-1)) {
    const row = el('div', { className: 'q-name' });
    const seat = el('button', { type: 'button', className: 'q-seat' });
    setLook(seat, look);
    seat.addEventListener('click', () => setLook(seat, freeLook(Number(seat.dataset.look))));
    const input = el('input', { type: 'text', maxLength: 16, value, autocomplete: 'off', enterKeyHint: 'done' });
    const remove = el('button', { type: 'button', className: 'q-remove', textContent: '✕' });
    remove.setAttribute('aria-label', 'Poista pelaaja');
    remove.addEventListener('click', () => { row.remove(); numberRows(); updateSetup(); });
    row.append(seat, input, remove);
    $('names').append(row);
    numberRows();
    return input;
}

function numberRows() {
    const inputs = nameInputs();
    inputs.forEach((input, i) => {
        input.placeholder = `Pelaaja ${i + 1}`;
        input.setAttribute('aria-label', `Pelaaja ${i + 1}`);
        input.previousElementSibling.setAttribute('aria-label', `Vaihda pelaajan ${i + 1} hahmo`);
        input.nextElementSibling.disabled = inputs.length <= 1;
    });
    $('addPlayer').classList.toggle('hidden', inputs.length >= 8);
}

/** A radio or checkbox drawn as a button: the label is what gets tapped. */
function toggle(type, name, value, text, checked) {
    const label = el('label');
    label.append(el('input', { type, name, value, checked }), el('span', { textContent: text }));
    return label;
}

function updateSetup() {
    // Before anything is chosen the lengths are counted from every card.
    const areas = checkedAreas().length ? checkedAreas() : Object.keys(AREAS);
    const available = playable().filter(c => Rules.inAreas(c, areas)).length;
    // A small card set still allows one game with everything in the chosen areas.
    const lengths = LENGTHS.filter(n => n <= available);
    if (lengths.length === 0 && available > 0) lengths.push(available);
    const chosen = Number(document.querySelector('#lengths input:checked')?.value);
    const pick = lengths.includes(chosen) ? chosen : lengths[0];
    $('lengths').replaceChildren(...lengths.map(n => toggle('radio', 'length', n, String(n), n === pick)));
    const players = names().length;
    // An empty second row must not start a solo game unnoticed.
    $('startBtn').textContent = players === 1 ? 'Aloita yksinpeli' : 'Aloita peli';
    $('startBtn').disabled = !(checkedAreas().length >= 2 && players >= 1 && players <= 8 && lengths.length);
}

async function init() {
    const saved = readList(NAMES_KEY);
    const stored = readList(LOOKS_KEY).filter(n => Number.isInteger(n) && n >= 0 && n < Avatars.count);
    // Saved pictures count only as a full set of different ones.
    const looks = stored.length === saved.length && new Set(stored).size === stored.length ? stored : [];
    (saved.length >= 1 ? saved.slice(0, 8) : ['', '']).forEach((name, i) => addNameRow(name, looks[i]));
    $('areas').append(...Object.entries(AREAS).map(([value, text]) => toggle('checkbox', 'area', value, text, false)));
    try {
        const response = await fetch('tietovisa-cards.json');
        if (!response.ok) throw new Error(response.status);
        cards = await response.json();
    } catch (err) {
        console.error('Could not load cards:', err);
        $('setupError').textContent = 'Korttien lataus epäonnistui. Lataa sivu uudelleen.';
    }
    updateSetup();
    flushRatings();
}

$('addPlayer').addEventListener('click', () => { addNameRow().focus(); updateSetup(); });
$('setupForm').addEventListener('input', updateSetup);
$('setupForm').addEventListener('submit', event => {
    event.preventDefault();
    if ($('startBtn').disabled) return;
    const count = Number(document.querySelector('#lengths input:checked').value);
    store(NAMES_KEY, names());
    gameAreas = checkedAreas();
    state = Rules.newGame(names(), Rules.pickCards(playable(), gameAreas, count, readList(PLAYED_KEY)));
    const looks = nameInputs().filter(i => i.value.trim()).map(i => Number(i.previousElementSibling.dataset.look));
    store(LOOKS_KEY, looks);
    state.players.forEach((p, i) => { p.look = looks[i]; });
    lastTurn = null;
    lastLeaders = [];
    $('scores').replaceChildren();
    show('quizGame');
    logGame('game');
    showCard();
    render();
});

function show(id) {
    for (const section of ['setup', 'quizGame', 'final']) $(section).classList.toggle('hidden', section !== id);
    if (id !== 'quizGame') $('roundInfo').textContent = 'Stupid 10';
    window.scrollTo(0, 0);
}

// ── Game ───────────────────────────────────────────────────────────────
function answerText(card, option) {
    if (card.type === 'truefalse') return option.answer ? 'Totta' : 'Ei';
    if (card.type === 'order') return `${option.answer}.`;
    return String(option.answer);
}

function tileFor(card, option, i, opened, closed) {
    const tile = el('button', { type: 'button', textContent: option.text });
    const isOpen = opened[i] !== undefined;
    if (isOpen || closed) {
        tile.disabled = true;
        tile.className = isOpen ? (opened[i] ? 'right' : 'wrong') : 'unopened';
        tile.append(el('small', { textContent: answerText(card, option) }));
    }
    tile.addEventListener('click', () => choose(i, tile));
    return tile;
}

/** The question, with the colours and the drawing of its area below it. */
function showQuestion(card) {
    $('question').textContent = card.question;
    document.body.dataset.area = areaOf(card);
    $('board').style.backgroundImage = `url("images/areas/${areaOf(card)}.svg")`;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const animate = (node, frames, ms) => { if (!calm.matches) node.animate(frames, { duration: ms, easing: 'cubic-bezier(.2, .8, .3, 1)' }); };

/** The line above the card. With a player it is a banner in their colour. */
function showStatus(small, large, player = null) {
    const text = el('span', { className: 'q-turn-text' });
    text.append(el('small', { textContent: small }), ' ', el('strong', { textContent: large }));
    $('status').className = player ? `turn look-${lookOf(player)}` : '';
    $('status').replaceChildren(...(player ? [icon(lookOf(player))] : []), text);
}

/** The players in order of points. A changed order slides into place, and
    whoever takes the lead jumps. */
function showScores() {
    const list = $('scores');
    const before = new Map([...list.children].map(li => [li.dataset.seat, li.getBoundingClientRect()]));
    const leaders = Rules.leaders(state);
    list.classList.toggle('pair', state.players.length === 2);
    list.classList.toggle('many', state.players.length > 2);
    list.classList.toggle('crowd', state.players.length > 4);
    list.style.setProperty('--columns', state.players.length > 6 ? 4 : state.players.length > 4 ? 3 : state.players.length);
    list.replaceChildren(...[...state.players].sort((a, b) => b.total - a.total).map(p => {
        const seat = state.players.indexOf(p);
        const turn = !state.roundOver && seat === state.turn;
        const lead = leaders.includes(p) && state.players.length > 1;
        const item = el('li', { className: `look-${lookOf(p)} ${turn ? 'turn' : p.status}${lead ? ' lead' : ''}` });
        item.dataset.seat = seat;
        const mark = p.status === 'out' ? '✕ ' : p.status === 'passed' ? '✓ ' : '';
        const extra = p.status === 'in' && p.points ? ` +${p.points}` : '';
        item.append(icon(lookOf(p)), el('span', { textContent: mark + p.name }), el('b', { textContent: `${p.total}${extra}` }));
        if (lead) item.append(el('span', { className: 'q-sr', textContent: 'johdossa' }));
        return item;
    }));
    for (const item of list.children) {
        const old = before.get(item.dataset.seat);
        const now = item.getBoundingClientRect();
        const [x, y] = old ? [old.left - now.left, old.top - now.top] : [0, 0];
        const player = state.players[item.dataset.seat];
        if (leaders.includes(player) && !lastLeaders.includes(player) && state.players.length > 1) {
            animate(item, [
                { transform: `translate(${x}px, ${y}px)`, zIndex: 1 },
                { transform: 'translateY(-6px) scale(1.12)', zIndex: 1, offset: 0.45 },
                { transform: 'none', zIndex: 1 },
            ], 900);
        } else if (x || y) {
            animate(item, [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], 500);
        }
    }
    lastLeaders = leaders;
}

/** The phone changes hands: the banner slides in and the picture jumps. */
function announceTurn() {
    const [avatar] = $('status').children;
    // From the left: a banner past the right edge would widen the page on a phone.
    animate($('status'), [{ transform: 'translateX(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380);
    animate(avatar, [{ transform: 'scale(.5)' }, { transform: 'scale(1.35)', offset: 0.55 }, { transform: 'none' }], 750);
}

/** What the scores say at the end of a round. */
function standing() {
    const leaders = Rules.leaders(state);
    if (state.players.length === 1) return `${state.players[0].total} p`;
    if (!leaders.length) return 'Ei vielä pisteitä';
    return leaders.length === 1 ? `${leaders[0].name} johtaa` : `Tasatilanne, ${leaders[0].total} p`;
}

/** Shows an earlier card of this game with its answers. Nothing can be played there. */
function renderOld() {
    const { card, opened } = state.history[viewing];
    $('roundInfo').textContent = `Kierros ${viewing + 1}/${state.cards.length} · ${areaName(card)}`;
    showQuestion(card);
    showStatus('', 'Pelattu kortti');
    $('tiles').replaceChildren(...card.options.map((option, i) => tileFor(card, option, i, opened, true)));
    for (const id of ['roundEnd', 'passBtn', 'nextBtn', 'swapBtn']) $(id).classList.add('hidden');
    renderNav();
}

function renderNav() {
    const old = viewing !== null;
    $('cardNav').classList.toggle('hidden', state.history.length === 0);
    $('prevCard').disabled = viewing === 0;
    $('nextCard').disabled = !old;
    $('backBtn').classList.toggle('hidden', !old);
}

function turnCard(step) {
    const target = (viewing ?? state.history.length) + step;
    if (target < 0 || target > state.history.length) return;
    viewing = target === state.history.length ? null : target;
    resetReport();
    if (viewing === null) render(lastMessage);
    else renderOld();
    window.scrollTo(0, 0);
}

/** Another card for this round: from the chosen areas and not yet in this game. */
const spareCard = () => Rules.pickCards(
    playable().filter(c => !state.cards.some(used => used.id === c.id)), gameAreas, 1, readList(PLAYED_KEY))[0];

let lastMessage = '';
function render(message = '') {
    const { card, opened, roundOver } = state;
    viewing = null;
    selected = null;
    closeSheet();
    $('roundInfo').textContent = `Kierros ${state.round + 1}/${state.cards.length} · ${areaName(card)}`;
    showQuestion(card);
    // Only one new leader is news; the first bank of a game counts too.
    const [leader, tied] = Rules.leaders(state);
    const news = leader && !tied && state.players.length > 1 && !(lastLeaders.length === 1 && lastLeaders[0] === leader);
    if (news && !roundOver) message = `${leader.name} siirtyi johtoon!`;
    lastMessage = message;
    showScores();
    if (roundOver) {
        showStatus('Kierros päättyi', standing(), Rules.leaders(state).length === 1 ? leader : null);
        lastTurn = null;
    } else {
        const player = state.players[state.turn];
        const solo = state.players.length === 1;
        showStatus(solo ? message : `${message} Vuorossa`.trim(), solo ? 'Sinun vuorosi' : player.name, player);
        if (lastTurn !== player && !solo) announceTurn();
        lastTurn = player;
    }
    $('tiles').replaceChildren(...card.options.map((option, i) => tileFor(card, option, i, opened, roundOver)));
    $('swapBtn').classList.toggle('hidden', !Rules.untouched(state) || !spareCard());
    renderNav();
    $('roundEnd').classList.toggle('hidden', !roundOver);
    $('passBtn').classList.toggle('hidden', roundOver);
    const points = roundOver ? 0 : state.players[state.turn].points;
    $('passBtn').textContent = points ? `Passaa ja talleta ${points} p` : 'Passaa';
    $('nextBtn').classList.toggle('hidden', !roundOver);
    $('nextBtn').textContent = state.round + 1 < state.cards.length ? 'Seuraava kortti' : 'Lopputulos';
}

function play(index, value) {
    const name = state.players[state.turn].name;
    const data = { ...turnData(), option: state.card.options[index].text };
    const correct = Rules.guess(state, index, value);
    if (correct === null) return;
    logEvent('answer', { ...data, correct });
    turnStart = performance.now();
    markPlayed(state.card.id);
    const message = correct ? `${name}: oikein!` : `${name}: väärin.`;
    if (correct || state.card.type !== 'choice') return render(message);
    showMistake(state.card.options[index], value, message);
}

/** Marks the tapped answer and the right one before the game goes on. */
function showMistake(option, value, message) {
    const sheet = $('answer').firstElementChild;
    for (const b of sheet.querySelectorAll('.q-choice')) {
        b.disabled = true;
        if (b.textContent === value) b.classList.add('wrong');
        if (b.textContent === option.answer) b.classList.add('right');
    }
    sheet.querySelector('.q-hint').textContent = message;
    const next = el('button', { type: 'button', className: 'q-primary', textContent: 'Jatka' });
    next.addEventListener('click', () => { turnStart = performance.now(); render(message); });
    sheet.append(next);
    next.focus();
}

function closeSheet() {
    $('answer').classList.add('hidden');
    $('quiz').inert = false;
    document.querySelectorAll('#tiles button').forEach(b => b.classList.remove('selected'));
}

/** Seeing the answers of a choice card is a commitment: there is no way back.
    The other types can be cancelled, so a stray tap costs nothing. */
const canCancel = () => state.card.type !== 'choice';

function choose(index, tile) {
    const { card, opened } = state;
    selected = index;
    tile.classList.add('selected');
    const button = (textContent, onClick, className = 'q-choice') => {
        const b = el('button', { type: 'button', textContent, className });
        b.addEventListener('click', onClick);
        return b;
    };
    const choices = el('div', { className: `q-choices ${card.type}` });
    if (card.type === 'truefalse') {
        choices.append(button('Totta!', () => play(selected)));
    } else if (card.type === 'choice') {
        choices.append(...Rules.choicesFor(card, index, opened).map(c => button(c, () => play(selected, c))));
    } else if (card.type === 'order') {
        const used = new Set(Object.keys(opened).map(i => card.options[i].answer));
        // Taken places stay in the grid, so the numbers do not move around.
        card.options.forEach((_, i) => {
            const b = button(`${i + 1}.`, () => play(selected, i + 1));
            b.disabled = used.has(i + 1);
            choices.append(b);
        });
    } else {
        const input = el('input', { type: 'number', inputMode: 'numeric' });
        input.setAttribute('aria-label', 'Vastaus');
        input.addEventListener('keydown', e => { if (e.key === 'Enter') play(selected, input.value); });
        choices.append(input, button('Vastaa', () => play(selected, input.value)));
    }
    const player = state.players[state.turn];
    $('answer').firstElementChild.className = `q-sheet look-${lookOf(player)}`;
    $('answer').firstElementChild.replaceChildren(
        el('p', { className: 'q-hint', textContent: `${player.name} vastaa` }),
        el('h3', { textContent: card.options[index].text }),
        choices,
        ...(canCancel() ? [button('Peruuta', closeSheet, 'q-link')] : []),
    );
    $('answer').classList.remove('hidden');
    $('quiz').inert = true;
    $('answer').querySelector('input')?.focus();
}

// Tapping outside the sheet, or Escape, cancels where that is allowed.
$('answer').addEventListener('click', event => { if (event.target === $('answer') && canCancel()) closeSheet(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && state && canCancel()) closeSheet(); });

// ── Ratings ────────────────────────────────────────────────────────────
function showRating() {
    $('rating').replaceChildren(...[1, 2, 3, 4, 5].map(n => toggle('radio', 'rating', n, String(n), n === rating)));
}

$('rating').addEventListener('change', event => { rating = Number(event.target.value); });

/** Unsent ratings wait in the browser until the server accepts them. */
let flushing = false;
async function flushRatings() {
    if (flushing) return;
    flushing = true;
    try {
        for (let queue = readList(PENDING_KEY); queue.length; queue = readList(PENDING_KEY)) {
            const response = await fetch(`${API}/quiz/rating`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(queue[0]),
            });
            // A rejected rating would block the queue for ever; drop it.
            if (!response.ok && response.status !== 400) break;
            store(PENDING_KEY, readList(PENDING_KEY).slice(1));
        }
    } catch (err) {
        console.error('Rating not sent yet:', err);
    } finally {
        flushing = false;
    }
}

function saveRating(cardId) {
    if (!rating) return;
    if (rating === 1) addOnce(HIDDEN_KEY, cardId);
    store(PENDING_KEY, [...readList(PENDING_KEY), { cardId, rating }].slice(-200));
    rating = 0;
    flushRatings();
}

function resetReport() {
    $('reportForm').classList.add('hidden');
    $('reportText').value = '';
    $('reportStatus').textContent = '';
}

$('passBtn').addEventListener('click', () => {
    const name = state.players[state.turn].name;
    markPlayed(state.card.id);
    logEvent('pass', turnData());
    Rules.pass(state);
    turnStart = performance.now();
    render(`${name} passasi.`);
});

$('swapBtn').addEventListener('click', () => {
    const old = state.card.id;
    if (!Rules.swapCard(state, spareCard())) return;
    markPlayed(old);
    logEvent('swap', { cardId: old });
    showCard();
    resetReport();
    render('Kortti vaihdettu.');
    window.scrollTo(0, 0);
});
$('prevCard').addEventListener('click', () => turnCard(-1));
$('nextCard').addEventListener('click', () => turnCard(1));
$('backBtn').addEventListener('click', () => turnCard(state.history.length - viewing));

$('nextBtn').addEventListener('click', () => {
    saveRating(state.card.id);
    showRating();
    Rules.nextRound(state);
    resetReport();
    if (!state.over) {
        showCard();
        render();
        window.scrollTo(0, 0);
        return;
    }
    logGame('finish');
    show('final');
    const solo = state.players.length === 1;
    $('standings').classList.toggle('hidden', solo);
    $('best').classList.toggle('hidden', !solo);
    if (solo) return showSoloResult(state.players[0].total, state.cards.length);
    $('winner').textContent = `Voittaja: ${Rules.winners(state).map(p => p.name).join(' ja ')}`;
    $('standings').replaceChildren(...[...state.players].sort((a, b) => b.total - a.total)
        .map(p => {
            const item = el('li');
            item.append(icon(lookOf(p)), el('span', { textContent: p.name }), el('b', { textContent: `${p.total} p` }));
            return item;
        }));
});

/** One player plays against their own best score for the same game length. */
function showSoloResult(total, rounds) {
    let best = {};
    try { best = JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { /* start over */ }
    const previous = best[rounds];
    $('winner').textContent = `Sait ${total} p`;
    if (previous === undefined || total > previous) {
        store(BEST_KEY, { ...best, [rounds]: total });
        $('best').textContent = previous === undefined
            ? `Tämä on ensimmäinen tuloksesi ${rounds} kierroksen pelissä.`
            : `Uusi ennätys! Edellinen oli ${previous} p.`;
    } else {
        $('best').textContent = `Ennätyksesi ${rounds} kierroksen pelissä on ${previous} p.`;
    }
}

$('againBtn').addEventListener('click', () => {
    show('setup');
    updateSetup();
});

// ── Error reports ──────────────────────────────────────────────────────
$('reportBtn').addEventListener('click', () => $('reportForm').classList.toggle('hidden'));
$('reportForm').addEventListener('submit', async event => {
    event.preventDefault();
    const message = $('reportText').value.trim();
    if (!message) return;
    const cardId = (viewing === null ? state : state.history[viewing]).card.id;
    try {
        const response = await fetch(`${API}/quiz/report`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cardId, message }),
        });
        if (!response.ok) throw new Error(response.status);
        resetReport();
        $('reportStatus').textContent = 'Kiitos, ilmoitus lähetetty.';
    } catch (err) {
        console.error('Report failed:', err);
        $('reportStatus').textContent = 'Lähetys epäonnistui.';
    }
});

showRating();
init();
