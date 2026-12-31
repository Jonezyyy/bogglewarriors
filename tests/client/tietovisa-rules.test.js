import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import '../../tietovisa-rules.js';

const R = globalThis.TietovisaRules;
const card = (id = 'a', area = 'suomi', type = 'number') => ({
    id, areas: [area].flat(), type, question: 'q',
    options: Array.from({ length: 10 }, (_, i) => ({ text: `t${i}`, answer: type === 'truefalse' ? i < 5 : i + 1 })),
});
const game = (names, cards = [card()]) => R.newGame(names, cards, () => 0.999999);

describe('quiz rules', () => {
    it('scores a correct answer and passes the turn', () => {
        const s = game(['A', 'B']);
        expect(R.guess(s, 0, '1')).toBe(true);
        expect([s.players[0].points, s.turn]).toEqual([1, 1]);
    });

    it('loses the round points on a wrong answer and banks them on a pass', () => {
        const s = game(['A', 'B']);
        R.guess(s, 0, 1);
        R.guess(s, 1, 2);
        R.guess(s, 2, 99); // A is out
        R.pass(s);         // B banks
        expect(s.players.map(p => [p.total, p.status])).toEqual([[0, 'out'], [1, 'passed']]);
        expect(s.roundOver).toBe(true);
    });

    it('ends after the round in which someone reaches the target', () => {
        const s = R.newGame(['A', 'B'], [card()], () => 0.999999, 2);
        R.guess(s, 0, 1);
        R.pass(s);
        R.pass(s);
        expect(R.targetReached(s)).toBe(false);
        R.nextRound(s, card('b')); // B starts
        expect([s.over, s.round, s.card.id]).toEqual([false, 1, 'b']);
        R.guess(s, 0, 1);
        R.guess(s, 1, 2);
        R.pass(s);
        R.pass(s);
        expect(R.targetReached(s)).toBe(true);
        R.nextRound(s, card('c'));
        expect([s.over, s.cards.length, R.winners(s).map(p => p.name)]).toEqual([true, 2, ['A']]);
    });

    it('goes on past the target until the round is over', () => {
        const s = R.newGame(['A', 'B'], [card()], () => 0.999999, 1);
        R.guess(s, 0, 1);
        R.guess(s, 1, 2);
        R.pass(s);
        expect([s.players[0].total, s.roundOver, R.targetReached(s)]).toEqual([1, false, false]);
    });

    it('ends when the cards run out', () => {
        const s = R.newGame(['A'], [card()], () => 0.999999, 30);
        R.pass(s);
        R.nextRound(s);
        expect([s.over, R.targetReached(s)]).toEqual([true, false]);
    });

    it('gives equal points the same place', () => {
        const s = game(['A', 'B', 'C', 'D']);
        [3, 7, 7, 1].forEach((total, i) => { s.players[i].total = total; });
        expect(R.standings(s).map(x => [x.player.name, x.place])).toEqual([['B', 1], ['C', 1], ['A', 3], ['D', 4]]);
    });

    it('names the leaders only once someone has banked points', () => {
        const s = game(['A', 'B']);
        R.guess(s, 0, 1);
        expect(R.leaders(s)).toEqual([]);
        R.guess(s, 1, 2);
        R.pass(s);
        expect(R.leaders(s).map(p => p.name)).toEqual(['A']);
        R.pass(s);
        expect(R.leaders(s).map(p => p.name)).toEqual(['A', 'B']);
    });

    it('has a background drawing for every area', () => {
        for (const area of Object.keys(R.AREAS)) {
            expect(readFileSync(`images/areas/${area}.svg`, 'utf8')).toContain('<svg');
        }
    });

    it('banks for everyone still in once all options are open', () => {
        const s = game(['A', 'B']);
        for (let i = 0; i < 10; i++) R.guess(s, i, i + 1);
        expect(s.players.map(p => p.total)).toEqual([5, 5]);
        expect(s.roundOver).toBe(true);
    });

    it('treats choosing an option on a truefalse card as claiming it is true', () => {
        const s = game(['A', 'B'], [card('a', 'suomi', 'truefalse')]);
        expect(R.guess(s, 0)).toBe(true);
        expect(R.guess(s, 9)).toBe(false);
    });

    it('ignores an empty answer and an already opened option', () => {
        const s = game(['A', 'B']);
        expect(R.guess(s, 0, '')).toBeNull();
        R.guess(s, 0, 1);
        expect(R.guess(s, 0, 1)).toBeNull();
    });

    it('rotates the starter and ends after the last card', () => {
        const s = game(['A', 'B'], [card('a'), card('b')]);
        R.pass(s); R.pass(s);
        R.nextRound(s);
        expect(s.turn).toBe(1);
        R.pass(s); R.pass(s);
        R.nextRound(s);
        expect(s.over).toBe(true);
    });

    it('picks unplayed cards first from the chosen areas only', () => {
        const cards = [card('a'), card('b'), card('c', 'historia')];
        expect(R.pickCards(cards, ['suomi'], 1, ['a']).map(c => c.id)).toEqual(['b']);
    });

    it('draws a card shared by two chosen areas only once', () => {
        const cards = [card('a', ['urheilu', 'pelit']), card('b', 'urheilu'), card('c', 'pelit')];
        const ids = areas => R.pickCards(cards, areas, 5).map(c => c.id).sort();
        expect(ids(['urheilu', 'pelit'])).toEqual(['a', 'b', 'c']);
        expect(ids(['pelit'])).toEqual(['a', 'c']);
    });
});

describe('dealing a card', () => {
    const truefalse = (right, wrong) => ({
        type: 'truefalse',
        options: Array.from({ length: right + wrong }, (_, i) => ({ text: `t${i}`, answer: i < right })),
    });

    it('deals ten options with 5, 6 or 7 true ones', () => {
        const seen = new Set();
        for (let i = 0; i < 300; i++) {
            const options = R.dealOptions(truefalse(7, 5));
            expect(new Set(options.map(o => o.text)).size).toBe(10);
            seen.add(options.filter(o => o.answer).length);
        }
        expect([...seen].sort()).toEqual([5, 6, 7]);
    });

    it('offers the right answer among eight different ones', () => {
        const choices = Array.from({ length: 13 }, (_, i) => `v${i}`);
        const c = { choices, options: [{ text: 'a', answer: 'v3' }] };
        const lists = Array.from({ length: 50 }, () => R.choicesFor(c, 0));
        for (const list of lists) {
            expect(new Set(list).size).toBe(8);
            expect(list).toContain('v3');
        }
        expect(new Set(lists.map(String)).size).toBeGreaterThan(1);
    });

    const choiceCard = (answers, extras) => ({
        id: 'c', type: 'choice', choices: [...new Set(answers), ...extras],
        options: answers.map((answer, i) => ({ text: `t${i}`, answer })),
    });
    const letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    const openedUpTo = n => Object.fromEntries(letters.slice(0, n).map((_, i) => [i, true]));

    it('leaves out answers already seen on the card', () => {
        const c = choiceCard(letters, ['w', 'x', 'y', 'z']);
        expect(R.choicesFor(c, 9, openedUpTo(9))).toEqual(['j', 'w', 'x', 'y', 'z']);
        expect(R.choicesFor(c, 8, openedUpTo(8))).toEqual(['i', 'j', 'w', 'x', 'y', 'z']);
    });

    it('keeps an answer that fits several options, and short lists whole', () => {
        const repeated = choiceCard(['a', 'a', ...letters.slice(2)], ['w', 'x', 'y', 'z']);
        expect(R.choicesFor(repeated, 9, openedUpTo(9))).toContain('a');
        const short = choiceCard(['a', 'b', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'c'], ['x', 'y']);
        expect(R.choicesFor(short, 9, openedUpTo(9))).toEqual(['a', 'b', 'c', 'x', 'y']);
    });

    it('swaps a card only before anyone has answered or passed', () => {
        const s = game(['A', 'B'], [card('a'), card('b')]);
        expect(R.swapCard(s, card('c'))).toBe(true);
        expect([s.card.id, s.turn, s.cards.length]).toEqual(['c', 0, 2]);
        R.pass(s);
        expect(R.swapCard(s, card('d'))).toBe(false);
        expect(s.card.id).toBe('c');
    });

    it('remembers finished cards', () => {
        const s = game(['A'], [card('a'), card('b')]);
        R.guess(s, 3, 4);
        R.pass(s);
        R.nextRound(s);
        expect(s.history.map(h => [h.card.id, h.opened])).toEqual([['a', { 3: true }]]);
        expect(s.opened).toEqual({});
    });

    it('brings back the longest unseen card first', () => {
        expect(R.pickCards([card('a'), card('b'), card('c')], ['suomi'], 1, ['b', 'c', 'a'])[0].id).toBe('b');
    });

    it('lets one player play a whole game', () => {
        const s = game(['A'], [card('a'), card('b')]);
        R.guess(s, 0, 1);
        expect(s.turn).toBe(0);
        R.pass(s);
        R.nextRound(s);
        R.guess(s, 0, 99);
        R.nextRound(s);
        expect([s.over, s.players[0].total]).toEqual([true, 1]);
    });
});

// Messages name the card only, so a failing run does not reveal answers.
describe('card file', () => {
    const cards = JSON.parse(readFileSync(new URL('../../tietovisa-cards.json', import.meta.url)));
    const broken = test => cards.filter(c => !test(c)).map(c => c.id);

    it('has unique ids, known areas and short, sourced options', () => {
        expect(new Set(cards.map(c => c.id)).size).toBe(cards.length);
        const areas = ['suomi', 'maantiede', 'historia', 'luonto', 'tiede', 'kulttuuri', 'musiikki', 'pop', 'ruoka', 'kieli', 'myytit', 'urheilu', 'elokuvat', 'pelit', 'autot', 'ysari'];
        expect(broken(c => c.areas.length > 0 && new Set(c.areas).size === c.areas.length && c.areas.every(a => areas.includes(a)))).toEqual([]);
        expect(areas.filter(a => cards.filter(c => c.areas.includes(a)).length < (a === 'kieli' ? 30 : 40))).toEqual([]);
        expect(broken(c => new Set(c.options.map(o => o.text)).size === c.options.length)).toEqual([]);
        expect(broken(c => c.options.every(o => o.text.length <= 24 && /^https?:/.test(o.source)))).toEqual([]);
    });

    it('can deal every card', () => {
        expect(broken(c => R.dealOptions(c).length === 10)).toEqual([]);
        expect(broken(c => c.type !== 'choice' || c.options.every(o => c.choices.includes(o.answer)))).toEqual([]);
        expect(broken(c => c.type !== 'order'
            || String(c.options.map(o => o.answer).sort((a, b) => a - b)) === '1,2,3,4,5,6,7,8,9,10')).toEqual([]);
    });
});

describe('English cards', () => {
    const read = name => JSON.parse(readFileSync(new URL(`../../${name}`, import.meta.url)));
    const cards = read('tietovisa-cards.json');
    const translations = read('tietovisa-en.json');
    // About the Finnish language, or given away by their own English names.
    const finnishOnly = ['kieli-12', 'kieli-14', 'kieli-16', 'kieli-17', 'kieli-22', 'kieli-31',
        'myytit-24', 'ruoka-35', 'suomi-40'];

    it('covers every card except the Finnish-only ones, and only real strings', () => {
        expect(cards.filter(c => !translations[c.id]).map(c => c.id).sort()).toEqual(finnishOnly);
        const unknown = Object.entries(translations).flatMap(([id, { t }]) => {
            const card = cards.find(c => c.id === id);
            const strings = [...(card?.options.map(o => o.text) ?? []), ...(card?.choices ?? [])];
            return Object.keys(t).filter(key => !strings.includes(key)).map(key => `${id} ${key}`);
        });
        expect(unknown).toEqual([]);
    });

    it('keeps options apart, answers reachable and the Finnish text as the key', () => {
        const english = R.localize(cards, translations);
        const broken = english.filter(c => new Set(c.options.map(o => o.text)).size !== c.options.length
            || (c.choices && (new Set(c.choices).size !== c.choices.length
                || c.options.some(o => c.type === 'choice' && !c.choices.includes(o.answer))))).map(c => c.id);
        expect(broken).toEqual([]);
        const original = cards.find(c => c.id === 'suomi-12');
        expect(english.find(c => c.id === 'suomi-12').options.map(o => o.key)).toEqual(original.options.map(o => o.text));
    });
});
