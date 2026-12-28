// Quiz page. Rules live in tietovisa-rules.js (window.TietovisaRules).
const Rules = window.TietovisaRules;
const API = 'https://bogglewarriors-production.up.railway.app';
const AREAS = { suomi: 'Suomi', maantiede: 'Maantiede', historia: 'Historia', luonto: 'Luonto ja tiede', kulttuuri: 'Kulttuuri ja urheilu' };
const LENGTHS = [5, 10, 15];
const PLAYED_KEY = 'bw_quiz_played';

const $ = id => document.getElementById(id);
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
let cards = [];
let state = null;
let selected = null;

function readPlayed() {
    try { return JSON.parse(localStorage.getItem(PLAYED_KEY)) || []; } catch { return []; }
}

function markPlayed(id) {
    try { localStorage.setItem(PLAYED_KEY, JSON.stringify([...new Set([...readPlayed(), id])])); } catch { /* private mode */ }
}

// ── Setup ──────────────────────────────────────────────────────────────
const checkedAreas = () => [...document.querySelectorAll('#areas input:checked')].map(i => i.value);
const names = () => $('names').value.split('\n').map(n => n.trim().slice(0, 16)).filter(Boolean);

function updateSetup() {
    const available = cards.filter(c => checkedAreas().includes(c.area)).length;
    // A small card set still allows one game with everything in the chosen areas.
    const lengths = LENGTHS.filter(n => n <= available);
    if (lengths.length === 0 && available > 0) lengths.push(available);
    const chosen = Number(document.querySelector('#lengths input:checked')?.value);
    $('lengths').querySelectorAll('label').forEach(l => l.remove());
    for (const n of lengths) {
        const label = el('label', { textContent: ` ${n}` });
        label.prepend(el('input', { type: 'radio', name: 'length', value: n, checked: n === chosen || (!lengths.includes(chosen) && n === lengths[0]) }));
        $('lengths').append(label);
    }
    const players = names().length;
    $('startBtn').disabled = !(checkedAreas().length >= 2 && players >= 2 && players <= 8 && lengths.length);
}

async function init() {
    for (const [value, text] of Object.entries(AREAS)) {
        const label = el('label', { textContent: ` ${text}` });
        label.prepend(el('input', { type: 'checkbox', value, checked: true }));
        $('areas').append(label);
    }
    try {
        const response = await fetch('tietovisa-cards.json');
        if (!response.ok) throw new Error(response.status);
        cards = await response.json();
    } catch (err) {
        console.error('Could not load cards:', err);
        $('setupError').textContent = 'Korttien lataus epäonnistui. Lataa sivu uudelleen.';
    }
    updateSetup();
}

$('setupForm').addEventListener('input', updateSetup);
$('setupForm').addEventListener('submit', event => {
    event.preventDefault();
    const count = Number(document.querySelector('#lengths input:checked').value);
    state = Rules.newGame(names(), Rules.pickCards(cards, checkedAreas(), count, readPlayed()));
    $('setup').classList.add('hidden');
    $('game').classList.remove('hidden');
    render();
});

// ── Game ───────────────────────────────────────────────────────────────
function answerText(card, option) {
    if (card.type === 'truefalse') return option.answer ? 'Totta' : 'Ei';
    if (card.type === 'order') return `${option.answer}.`;
    return String(option.answer);
}

function render(message = '') {
    const { card, opened, roundOver } = state;
    selected = null;
    $('answer').classList.add('hidden');
    $('roundInfo').textContent = `Kierros ${state.round + 1}/${state.cards.length} · ${AREAS[card.area]}`;
    $('question').textContent = card.question;
    $('scores').replaceChildren(...state.players.map((p, i) => el('li', {
        textContent: `${p.name} ${p.total}${p.status === 'in' && p.points ? ` (+${p.points})` : ''}${p.status === 'out' ? ' ✕' : p.status === 'passed' ? ' ✓' : ''}`,
        className: !roundOver && i === state.turn ? 'turn' : p.status,
    })));
    const turn = roundOver ? 'Kierros päättyi.' : `Vuorossa ${state.players[state.turn].name}.`;
    $('status').textContent = `${message} ${turn}`.trim();
    $('tiles').replaceChildren(...card.options.map((option, i) => {
        const tile = el('button', { type: 'button', textContent: option.text });
        const isOpen = opened[i] !== undefined;
        if (isOpen || roundOver) {
            tile.disabled = true;
            tile.className = isOpen ? (opened[i] ? 'right' : 'wrong') : 'unopened';
            tile.append(el('small', { textContent: answerText(card, option) }));
        }
        tile.addEventListener('click', () => choose(i, tile));
        return tile;
    }));
    $('passBtn').classList.toggle('hidden', roundOver);
    $('nextBtn').classList.toggle('hidden', !roundOver);
    $('nextBtn').textContent = state.round + 1 < state.cards.length ? 'Seuraava kortti' : 'Lopputulos';
}

function play(index, value) {
    const name = state.players[state.turn].name;
    const correct = Rules.guess(state, index, value);
    if (correct === null) return;
    render(correct ? `${name}: oikein!` : `${name}: väärin.`);
}

/** Every answer is confirmed, so a stray tap on a shared phone costs nothing. */
function choose(index, tile) {
    const { card, opened } = state;
    selected = index;
    document.querySelectorAll('#tiles button').forEach(b => b.classList.toggle('selected', b === tile));
    const panel = $('answer');
    const button = (textContent, onClick) => {
        const b = el('button', { type: 'button', textContent });
        b.addEventListener('click', onClick);
        return b;
    };
    const items = [el('p', { textContent: card.options[index].text })];
    if (card.type === 'truefalse') {
        items.push(button('Totta!', () => play(selected)));
    } else if (card.type === 'choice') {
        items.push(...card.choices.map(c => button(c, () => play(selected, c))));
    } else if (card.type === 'order') {
        const used = new Set(Object.keys(opened).map(i => card.options[i].answer));
        card.options.forEach((_, i) => {
            if (!used.has(i + 1)) items.push(button(`${i + 1}.`, () => play(selected, i + 1)));
        });
    } else {
        const input = el('input', { type: 'number', inputMode: 'numeric' });
        input.setAttribute('aria-label', 'Vastaus');
        input.addEventListener('keydown', e => { if (e.key === 'Enter') play(selected, input.value); });
        items.push(input, button('Vastaa', () => play(selected, input.value)));
    }
    const cancel = button('Peruuta', () => render());
    cancel.className = 'cancel';
    panel.replaceChildren(...items, cancel);
    panel.classList.remove('hidden');
    panel.querySelector('input')?.focus();
}

function resetReport() {
    $('reportForm').classList.add('hidden');
    $('reportText').value = '';
    $('reportStatus').textContent = '';
}

$('passBtn').addEventListener('click', () => {
    const name = state.players[state.turn].name;
    Rules.pass(state);
    render(`${name} passasi.`);
});

$('nextBtn').addEventListener('click', () => {
    markPlayed(state.card.id);
    Rules.nextRound(state);
    resetReport();
    if (!state.over) {
        render();
        window.scrollTo(0, 0);
        return;
    }
    $('game').classList.add('hidden');
    $('final').classList.remove('hidden');
    $('winner').textContent = `Voittaja: ${Rules.winners(state).map(p => p.name).join(' ja ')}`;
    $('standings').replaceChildren(...[...state.players].sort((a, b) => b.total - a.total)
        .map(p => el('li', { textContent: `${p.name} – ${p.total} p` })));
});

$('againBtn').addEventListener('click', () => {
    $('final').classList.add('hidden');
    $('setup').classList.remove('hidden');
    updateSetup();
});

// ── Error reports ──────────────────────────────────────────────────────
$('reportBtn').addEventListener('click', () => $('reportForm').classList.toggle('hidden'));
$('reportForm').addEventListener('submit', async event => {
    event.preventDefault();
    const message = $('reportText').value.trim();
    if (!message) return;
    const cardId = state.card.id;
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

init();
