import { describe, it, expect } from 'vitest';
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
