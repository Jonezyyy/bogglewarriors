// Quiz page. Rules live in tietovisa-rules.js (window.TietovisaRules).
const Rules = window.TietovisaRules;
// A local server answers for itself, so test games stay out of the real statistics.
const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? '' : 'https://bogglewarriors-production.up.railway.app';
const TARGETS = [10, 20, 30];
const PLAYED_KEY = 'bw_quiz_played';
const HIDDEN_KEY = 'bw_quiz_hidden';
const PENDING_KEY = 'bw_quiz_pending_ratings';
const NAMES_KEY = 'bw_quiz_names';
const LOOKS_KEY = 'bw_quiz_looks';
const BEST_KEY = 'bw_quiz_best_rounds';
const DEVICE_KEY = 'bw_quiz_device';

const LANG_KEY = 'bw_quiz_lang';
const TEXT = {
    fi: {
        back: 'Etusivulle',
        lead: 'Yksi puhelin, 1–8 pelaajaa. Vastaa tai passaa.',
        players: 'Pelaajat',
        addPlayer: '+ Lisää pelaaja',
        pickAreas: 'Valitse vähintään 2 aihetta',
        target: 'Montako pistettä voittoon?',
        start: 'Aloita peli',
        startSolo: 'Aloita yksinpeli',
        scores: 'Pisteet',
        rate: 'Arvioi kortti: 1 huono – 5 loistava',
        pass: 'Passaa',
        backToGame: 'Palaa peliin',
        prev: 'Edellinen kortti',
        next: 'Seuraava kortti',
        swap: 'Vaihda kortti',
        report: 'Ilmoita virhe',
        reportLabel: 'Mikä kortissa on vialla?',
        send: 'Lähetä',
        again: 'Uusi peli',
        answer: 'Vastaa',
        removePlayer: 'Poista pelaaja',
        loadError: 'Korttien lataus epäonnistui. Lataa sivu uudelleen.',
        true: 'Totta',
        false: 'Ei',
        sayTrue: 'Totta!',
        leading: 'johdossa',
        noPoints: 'Ei vielä pisteitä',
        playedCard: 'Pelattu kortti',
        targetDone: 'Tavoite täynnä',
        roundDone: 'Kierros päättyi',
        turnOf: 'Vuorossa',
        yourTurn: 'Sinun vuorosi',
        result: 'Lopputulos',
        continue: 'Jatka',
        cancel: 'Peruuta',
        swapped: 'Kortti vaihdettu.',
        nobody: 'Kukaan ei saanut pisteitä',
        winner: 'Voittaja',
        winners: 'Voittajat',
        and: ' ja ',
        ranOut: 'Kortit loppuivat ennen tavoitetta.',
        thanks: 'Kiitos, ilmoitus lähetetty.',
        sendFailed: 'Lähetys epäonnistui.',
        playerN: n => `Pelaaja ${n}`,
        changeLook: n => `Vaihda pelaajan ${n} hahmo`,
        pts: n => `${n} p`,
        leads: name => `${name} johtaa`,
        tie: n => `Tasatilanne, ${n} p`,
        roundInfo: (n, area) => `Kierros ${n} · ${area}`,
        goal: (n, area) => `Tavoite ${n} p · ${area}`,
        tookLead: name => `${name} siirtyi johtoon!`,
        passBank: n => `Passaa ja talleta ${n} p`,
        right: name => `${name}: oikein!`,
        wrong: name => `${name}: väärin.`,
        passed: name => `${name} passasi.`,
        answers: name => `${name} vastaa`,
        lasted: n => `Peli kesti ${n} ${n === 1 ? 'kierroksen' : 'kierrosta'}.`,
        youGot: n => `Sait ${n} p`,
        soloDone: (t, n) => `${t} pistettä täyttyi ${n} kierroksella.`,
        first: 'Tämä on ensimmäinen tuloksesi.',
        record: n => `Uusi ennätys! Edellinen ennätys oli ${n}.`,
        best: n => `Ennätyksesi on ${n}.`,
    },
    en: {
        back: 'Home',
        lead: 'One phone, 1–8 players. Answer or pass.',
        players: 'Players',
        addPlayer: '+ Add player',
        pickAreas: 'Pick at least 2 topics',
        target: 'How many points to win?',
        start: 'Start game',
        startSolo: 'Start solo game',
        scores: 'Scores',
        rate: 'Rate the card: 1 poor – 5 great',
        pass: 'Pass',
        backToGame: 'Back to the game',
        prev: 'Previous card',
        next: 'Next card',
        swap: 'Swap card',
        report: 'Report a mistake',
        reportLabel: 'What is wrong with the card?',
        send: 'Send',
        again: 'New game',
        answer: 'Answer',
        removePlayer: 'Remove player',
        loadError: 'Could not load the cards. Reload the page.',
        true: 'True',
        false: 'False',
        sayTrue: 'True!',
        leading: 'in the lead',
        noPoints: 'No points yet',
        playedCard: 'Played card',
        targetDone: 'Target reached',
        roundDone: 'Round over',
        turnOf: 'Turn',
        yourTurn: 'Your turn',
        result: 'Final result',
        continue: 'Continue',
        cancel: 'Cancel',
        swapped: 'Card swapped.',
        nobody: 'Nobody scored a point',
        winner: 'Winner',
        winners: 'Winners',
        and: ' and ',
        ranOut: 'The cards ran out before the target.',
        thanks: 'Thanks, the report was sent.',
        sendFailed: 'Sending failed.',
        playerN: n => `Player ${n}`,
        changeLook: n => `Change the character of player ${n}`,
        pts: n => `${n} pts`,
        leads: name => `${name} leads`,
        tie: n => `Tied at ${n} pts`,
        roundInfo: (n, area) => `Round ${n} · ${area}`,
        goal: (n, area) => `Target ${n} pts · ${area}`,
        tookLead: name => `${name} takes the lead!`,
        passBank: n => `Pass and bank ${n} pts`,
        right: name => `${name}: correct!`,
        wrong: name => `${name}: wrong.`,
        passed: name => `${name} passed.`,
        answers: name => `${name} answers`,
        lasted: n => `The game took ${n} ${n === 1 ? 'round' : 'rounds'}.`,
        youGot: n => `You got ${n} pts`,
        soloDone: (t, n) => `${t} points in ${n} ${n === 1 ? 'round' : 'rounds'}.`,
        first: 'This is your first result.',
        record: n => `New record! The old record was ${n}.`,
        best: n => `Your record is ${n}.`,
    },
};
let lang = 'fi';
try { if (localStorage.getItem(LANG_KEY) === 'en') lang = 'en'; } catch { /* private mode */ }
let t = TEXT[lang];
let wantedLang = lang;
let translations = null; // English cards, fetched when first needed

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
const deck = () => lang === 'en' ? Rules.localize(cards, translations ?? {}) : cards;
const playable = () => deck().filter(c => !readList(HIDDEN_KEY).includes(c.id));
const areaNames = () => lang === 'en' ? Rules.AREAS_EN : Rules.AREAS;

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

/** At the start this is round one, at the end the number of rounds played. */
const logGame = type => logEvent(type, { areas: gameAreas, rounds: Math.min(state.round + 1, 100), players: state.players.length });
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
const areaName = card => areaNames()[areaOf(card)];
const nameInputs = () => [...document.querySelectorAll('#names input')];
const names = () => nameInputs().map(i => i.value.trim().slice(0, 16)).filter(Boolean);

/** The picture of a player: a hero that brings its own colour. */
function icon(look, mood) {
    const avatar = Heroes.element(look, mood);
    avatar.classList.add(`look-${look}`);
    avatar.setAttribute('aria-hidden', 'true');
    return avatar;
}
const lookOf = player => player.look ?? state.players.indexOf(player);

/** The next hero after this one that no other player has. */
function freeLook(from) {
    const taken = [...document.querySelectorAll('.q-seat')].map(b => Number(b.dataset.look));
    for (let step = 1; step <= Heroes.count; step++) {
        const look = (from + step) % Heroes.count;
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
    remove.setAttribute('aria-label', t.removePlayer);
    remove.addEventListener('click', () => { row.remove(); numberRows(); updateSetup(); });
    row.append(seat, input, remove);
    $('names').append(row);
    numberRows();
    return input;
}

function numberRows() {
    const inputs = nameInputs();
    inputs.forEach((input, i) => {
        input.placeholder = t.playerN(i + 1);
        input.setAttribute('aria-label', t.playerN(i + 1));
        input.previousElementSibling.setAttribute('aria-label', t.changeLook(i + 1));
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
    const available = playable().some(c => Rules.inAreas(c, checkedAreas()));
    const players = names().length;
    // An empty second row must not start a solo game unnoticed.
    $('startBtn').textContent = players === 1 ? t.startSolo : t.start;
    $('startBtn').disabled = !(checkedAreas().length >= 2 && players >= 1 && players <= 8 && available);
}

async function init() {
    const saved = readList(NAMES_KEY);
    const stored = readList(LOOKS_KEY).filter(n => Number.isInteger(n) && n >= 0 && n < Heroes.count);
    // Saved pictures count only as a full set of different ones.
    const looks = stored.length === saved.length && new Set(stored).size === stored.length ? stored : [];
    (saved.length >= 1 ? saved.slice(0, 8) : ['', '']).forEach((name, i) => addNameRow(name, looks[i]));
    $('areas').append(...Object.entries(areaNames()).map(([value, text]) => toggle('checkbox', 'area', value, text, false)));
    try {
        const response = await fetch('tietovisa-cards.json');
        if (!response.ok) throw new Error(response.status);
        cards = await response.json();
    } catch (err) {
        console.error('Could not load cards:', err);
        $('setupError').textContent = t.loadError;
    }
    $('targets').append(...TARGETS.map(n => toggle('radio', 'target', n, t.pts(n), n === 20)));
    await setLanguage(lang);
    flushRatings();
}

/** Relabels the setup screen; the language cannot change during a game. */
async function setLanguage(next) {
    wantedLang = next;
    let failed = false;
    if (next === 'en' && !translations) {
        try {
            const response = await fetch('tietovisa-en.json');
            if (!response.ok) throw new Error(response.status);
            translations = await response.json();
        } catch (err) {
            console.error('Could not load translations:', err);
            failed = true;
        }
        if (wantedLang !== next) return; // a later tap decides
    }
    // Without its cards English cannot be played; the saved choice stays for the next visit.
    lang = failed ? 'fi' : next;
    t = TEXT[lang];
    if (!failed) try { localStorage.setItem(LANG_KEY, lang); } catch { /* private mode */ }
    $('setupError').textContent = failed || !cards.length ? t.loadError : '';
    document.documentElement.lang = lang;
    for (const node of document.querySelectorAll('[data-t]')) node.textContent = t[node.dataset.t];
    for (const node of document.querySelectorAll('[data-t-label]')) node.setAttribute('aria-label', t[node.dataset.tLabel]);
    for (const input of document.querySelectorAll('#areas input')) input.nextElementSibling.textContent = areaNames()[input.value];
    for (const input of document.querySelectorAll('#targets input')) input.nextElementSibling.textContent = t.pts(input.value);
    for (const b of nameInputs()) b.nextElementSibling.setAttribute('aria-label', t.removePlayer);
    for (const b of document.querySelectorAll('#langs button')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
    numberRows();
    updateSetup();
}

$('langs').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) setLanguage(button.dataset.lang);
});

$('addPlayer').addEventListener('click', () => { addNameRow().focus(); updateSetup(); });
$('setupForm').addEventListener('input', updateSetup);
$('setupForm').addEventListener('submit', event => {
    event.preventDefault();
    if ($('startBtn').disabled) return;
    const target = Number(document.querySelector('#targets input:checked').value);
    store(NAMES_KEY, names());
    gameAreas = checkedAreas();
    state = Rules.newGame(names(), Rules.pickCards(playable(), gameAreas, 1, readList(PLAYED_KEY)), Math.random, target);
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
    $('langs').classList.toggle('hidden', id !== 'setup');
    window.scrollTo(0, 0);
}

// ── Game ───────────────────────────────────────────────────────────────
function answerText(card, option) {
    if (card.type === 'truefalse') return option.answer ? t.true : t.false;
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
    document.body.style.setProperty('--drawing', `url("images/areas/${areaOf(card)}.svg")`);
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const animate = (node, frames, ms, delay = 0) => {
    if (!calm.matches) node.animate(frames, { duration: ms, delay, fill: 'backwards', easing: 'cubic-bezier(.2, .8, .3, 1)' });
};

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
        const news = lead && !lastLeaders.includes(p);
        item.append(icon(lookOf(p), news ? 'lead' : undefined), el('span', { textContent: mark + p.name }), el('b', { textContent: `${p.total}${extra}` }));
        if (lead) item.append(el('span', { className: 'q-sr', textContent: t.leading }));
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
    if (state.players.length === 1) return t.pts(state.players[0].total);
    if (!leaders.length) return t.noPoints;
    return leaders.length === 1 ? t.leads(leaders[0].name) : t.tie(leaders[0].total);
}

/** Shows an earlier card of this game with its answers. Nothing can be played there. */
function renderOld() {
    const { card, opened } = state.history[viewing];
    $('roundInfo').textContent = t.roundInfo(viewing + 1, areaName(card));
    showQuestion(card);
    showStatus('', t.playedCard);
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

/** A card for the next round, or in place of this one: from the chosen areas and not yet in this game. */
const spareCard = () => Rules.pickCards(
    playable().filter(c => !state.cards.some(used => used.id === c.id)), gameAreas, 1, readList(PLAYED_KEY))[0];

let lastMessage = '';
function render(message = '') {
    const { card, opened, roundOver } = state;
    viewing = null;
    selected = null;
    closeSheet();
    $('roundInfo').textContent = t.goal(state.target, areaName(card));
    showQuestion(card);
    // Only one new leader is news; the first bank of a game counts too.
    const [leader, tied] = Rules.leaders(state);
    const news = leader && !tied && state.players.length > 1 && !(lastLeaders.length === 1 && lastLeaders[0] === leader);
    if (news && !roundOver) message = t.tookLead(leader.name);
    lastMessage = message;
    showScores();
    if (roundOver) {
        showStatus(Rules.targetReached(state) ? t.targetDone : t.roundDone, standing(), Rules.leaders(state).length === 1 ? leader : null);
        lastTurn = null;
    } else {
        const player = state.players[state.turn];
        const solo = state.players.length === 1;
        showStatus(solo ? message : `${message} ${t.turnOf}`.trim(), solo ? t.yourTurn : player.name, player);
        if (lastTurn !== player && !solo) announceTurn();
        lastTurn = player;
    }
    $('tiles').replaceChildren(...card.options.map((option, i) => tileFor(card, option, i, opened, roundOver)));
    $('swapBtn').classList.toggle('hidden', !Rules.untouched(state) || !spareCard());
    renderNav();
    $('roundEnd').classList.toggle('hidden', !roundOver);
    $('passBtn').classList.toggle('hidden', roundOver);
    const points = roundOver ? 0 : state.players[state.turn].points;
    $('passBtn').textContent = points ? t.passBank(points) : t.pass;
    $('nextBtn').classList.toggle('hidden', !roundOver);
    $('nextBtn').textContent = !Rules.targetReached(state) && spareCard() ? t.next : t.result;
}

function play(index, value) {
    const name = state.players[state.turn].name;
    const data = { ...turnData(), option: state.card.options[index].key ?? state.card.options[index].text };
    const seat = state.turn;
    const correct = Rules.guess(state, index, value);
    if (correct === null) return;
    logEvent('answer', { ...data, correct });
    turnStart = performance.now();
    markPlayed(state.card.id);
    const message = correct ? t.right(name) : t.wrong(name);
    showAnswer(state.card.options[index], value, correct, message, seat);
}

/** An answer is on the sheet and the game waits to go on: nothing cancels it. */
let answered = false;

/** Marks the tapped answer on the sheet and lets the player's hero react where
    it was waiting. A wrong choice stays until it is read; anything else goes on
    by itself once the hero has played. */
function showAnswer(option, value, correct, message, seat) {
    const sheet = $('answer').firstElementChild;
    const avatar = icon(lookOf(state.players[seat]), correct ? 'right' : 'wrong');
    const type = state.card.type;
    const read = !correct && type === 'choice';
    answered = true;
    const tapped = type === 'order' ? `${value}.` : type === 'truefalse' ? t.sayTrue : value;
    for (const b of sheet.querySelectorAll('.q-choice')) {
        b.disabled = true;
        if (type === 'number') continue;
        if (b.textContent === tapped) b.classList.add(correct ? 'right' : 'wrong');
        if (type === 'choice' && b.textContent === option.answer) b.classList.add('right');
    }
    for (const input of sheet.querySelectorAll('input')) input.disabled = true;
    sheet.querySelector('.q-link')?.remove();
    // Closed answers are not struck through, as used places are while choosing.
    sheet.querySelector('.q-choices').classList.add('done');
    sheet.querySelector('.avatar').replaceWith(avatar);
    sheet.querySelector('.q-hint').textContent = message;
    const next = el('button', { type: 'button', className: 'q-primary', textContent: t.continue });
    const goOn = () => {
        // The button is gone if the game has moved on by other means.
        if (!answered || !next.isConnected) return;
        answered = false;
        turnStart = performance.now();
        render(message);
    };
    next.addEventListener('click', goOn);
    sheet.append(next);
    next.focus();
    if (!read) setTimeout(goOn, 1800);
}

function closeSheet() {
    answered = false;
    $('answer').classList.add('hidden');
    $('quiz').inert = false;
    document.querySelectorAll('#tiles button').forEach(b => b.classList.remove('selected'));
}

/** Seeing the answers of a choice card is a commitment: there is no way back.
    The other types can be cancelled, so a stray tap costs nothing. */
const canCancel = () => !answered && state.card.type !== 'choice';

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
        choices.append(button(t.sayTrue, () => play(selected)));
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
        input.setAttribute('aria-label', t.answer);
        input.addEventListener('keydown', e => { if (e.key !== 'Enter') return;
            // The same Enter would press the Continue button that takes the focus.
            e.preventDefault();
            play(selected, input.value);
        });
        choices.append(input, button(t.answer, () => play(selected, input.value)));
    }
    const player = state.players[state.turn];
    $('answer').firstElementChild.className = `q-sheet look-${lookOf(player)}`;
    $('answer').firstElementChild.replaceChildren(
        icon(lookOf(player), 'excited'),
        el('p', { className: 'q-hint', textContent: t.answers(player.name) }),
        el('h3', { textContent: card.options[index].text }),
        choices,
        ...(canCancel() ? [button(t.cancel, closeSheet, 'q-link')] : []),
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
    render(t.passed(name));
});

$('swapBtn').addEventListener('click', () => {
    const old = state.card.id;
    if (!Rules.swapCard(state, spareCard())) return;
    markPlayed(old);
    logEvent('swap', { cardId: old });
    showCard();
    resetReport();
    render(t.swapped);
    window.scrollTo(0, 0);
});
$('prevCard').addEventListener('click', () => turnCard(-1));
$('nextCard').addEventListener('click', () => turnCard(1));
$('backBtn').addEventListener('click', () => turnCard(state.history.length - viewing));

$('nextBtn').addEventListener('click', () => {
    saveRating(state.card.id);
    showRating();
    Rules.nextRound(state, spareCard());
    resetReport();
    if (!state.over) {
        showCard();
        render();
        window.scrollTo(0, 0);
        return;
    }
    logGame('finish');
    show('final');
    showResult();
});

const joinNames = list => [list.slice(0, -1).join(', '), list.at(-1)].filter(Boolean).join(t.and);

function showResult() {
    const rounds = state.round + 1;
    const places = Rules.standings(state);
    const scored = places[0].player.total > 0;
    let celebrate = scored;
    if (state.players.length === 1) {
        celebrate = showSoloResult(state.players[0].total, rounds);
    } else {
        const winners = Rules.winners(state).map(p => p.name);
        $('winner').textContent = !celebrate ? t.nobody
            : `${winners.length > 1 ? t.winners : t.winner}: ${joinNames(winners)}`;
        $('best').textContent = t.lasted(rounds);
    }
    // Without a single point there is nobody to put on the podium.
    const onPodium = p => scored && p.place <= 3;
    $('podium').classList.toggle('hidden', !scored);
    $('standings').replaceChildren(...places.filter(p => !onPodium(p)).map(({ player, place }) => {
        const item = el('li');
        item.append(el('span', { textContent: `${place}.` }), icon(lookOf(player)),
            el('span', { textContent: player.name }), el('b', { textContent: t.pts(player.total) }));
        return item;
    }));
    if (scored) showPodium(places.filter(onPodium), celebrate);
}

/** First in the middle, the others in turn on its left and right. */
function showPodium(places, celebrate) {
    $('podium').replaceChildren(...places.map(({ player, place }, i) => {
        const column = el('li', { className: `look-${lookOf(player)} place-${place}` });
        column.style.order = i % 2 ? -i : i;
        // Which way the middle is: the others glance at the winner.
        column.style.setProperty('--toward', i % 2 ? 1 : -1);
        const step = el('div', { className: 'q-step' });
        step.append(el('strong', { textContent: `${place}.` }), el('span', { textContent: t.pts(player.total) }),
            el('span', { className: 'q-podium-name', textContent: player.name }));
        const won = place === 1 && celebrate;
        if (won) column.append(el('span', { className: 'q-halo' }));
        column.append(icon(lookOf(player), won ? 'win' : 'stand'), step);
        return column;
    }));
    if (!calm.matches) raisePodium(places);
}

/** One slow movement: the steps glide up from the floor line, the last place
    first. Then the winner lifts a hand, the shades and the crown settle, light
    comes up behind and a glint crosses the step. Times are in milliseconds. */
function raisePodium(places) {
    const play = (node, frames, duration, delay, easing = 'cubic-bezier(.16, 1, .3, 1)') =>
        node?.animate(frames, { duration, delay, easing, fill: 'backwards' });
    const from = (transform, opacity = 0) => [{ transform, opacity }, { transform: 'none', opacity: 1 }];
    const last = Math.max(...places.map(p => p.place));
    const reveal = 150 + (last - 1) * 260 + 750;
    [...$('podium').children].forEach((column, i) => {
        const wait = 150 + (last - places[i].place) * 260;
        const step = column.querySelector('.q-step');
        play(column, from(`translateY(${step.offsetHeight}px)`, 1), 1400, wait);
        play(column.querySelector('.avatar'), from('none'), 600, wait, 'ease-out');
        for (const text of step.children) play(text, from('none'), 700, wait + 450, 'ease-out');
        if (!column.querySelector('.mood-win')) return;
        play(column.querySelector('.m-arm-r'), from('rotate(100deg)', 1), 1100, reveal);
        play(column.querySelector('.m-shades'), from('translateY(-16px)'), 900, reveal + 200);
        play(column.querySelector('.m-crown'), from('translateY(-14px)'), 1100, reveal + 450);
        play(column.querySelector('.q-halo'), from('scale(.7)'), 1800, reveal + 200);
        const glint = step.appendChild(el('i', { className: 'q-glint' }));
        play(glint, [{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], 1200, reveal + 700, 'ease-in-out').onfinish = () => glint.remove();
    });
    for (const text of [$('winner'), $('best')]) play(text, from('none'), 900, reveal, 'ease-out');
    [...$('standings').children].forEach((row, i) => play(row, from('translateY(8px)'), 800, reveal + 300 + i * 70));
}

/** One player tries to reach the target in as few rounds as possible.
    Returns whether there is something to celebrate. */
function showSoloResult(total, rounds) {
    $('winner').textContent = t.youGot(total);
    if (!Rules.targetReached(state)) {
        $('best').textContent = t.ranOut;
        return false;
    }
    let best = {};
    try { best = JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { /* start over */ }
    const previous = best[state.target];
    const result = t.soloDone(state.target, rounds);
    if (previous === undefined || rounds < previous) store(BEST_KEY, { ...best, [state.target]: rounds });
    if (previous === undefined) $('best').textContent = `${result} ${t.first}`;
    else if (rounds < previous) $('best').textContent = `${result} ${t.record(previous)}`;
    else $('best').textContent = `${result} ${t.best(previous)}`;
    return true;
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
            body: JSON.stringify({ cardId, message: lang === 'en' ? `[EN] ${message}`.slice(0, 300) : message }),
        });
        if (!response.ok) throw new Error(response.status);
        resetReport();
        $('reportStatus').textContent = t.thanks;
    } catch (err) {
        console.error('Report failed:', err);
        $('reportStatus').textContent = t.sendFailed;
    }
});

showRating();
init();
