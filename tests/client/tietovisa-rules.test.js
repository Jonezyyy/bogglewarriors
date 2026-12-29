import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import '../../tietovisa-rules.js';

const R = globalThis.TietovisaRules;
const card = (id = 'a', area = 'suomi', type = 'number') => ({
    id, area, type, question: 'q',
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
        const areas = ['suomi', 'maantiede', 'historia', 'luonto', 'tiede', 'kulttuuri', 'musiikki', 'pop', 'ruoka', 'kieli', 'myytit', 'urheilu'];
        expect(broken(c => areas.includes(c.area))).toEqual([]);
        expect(areas.map(a => cards.filter(c => c.area === a).length)).toEqual(areas.map(() => 40));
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
