import { describe, it, expect, vi } from 'vitest';
import { createDictionary, loadDictionary } from '../../dictionary.js';

const ENTRIES = {
    koira: { plural: 'koirat' },
    Helsinki: { plural: 'Helsingit' },
    yö: { plural: 'yöt' },
    'tv-ohjelma': {},
    vesi: {},
};

const answer = (status, body) => vi.fn(async () => ({ status, ok: status < 400, json: async () => body }));
const english = fetch => createDictionary({ entries: {}, fetch });

describe('Finnish lookup', () => {
    const { lookup } = createDictionary({ entries: ENTRIES });

    it('knows words and their plurals, whatever the case', async () => {
        expect(await lookup('Koira', 'fi')).toEqual({ exists: true, nominativePlural: 'koirat', isNominativePlural: false });
        expect(await lookup('koirat', 'fi')).toEqual({ exists: true, nominativePlural: null, isNominativePlural: true });
        expect(await lookup('vesi')).toEqual({ exists: true, nominativePlural: null, isNominativePlural: false });
    });

    it.each(['kissa', 'helsinki', 'helsingit', 'yö', 'yöt', 'tv-ohjelma', ''])('does not know "%s"', async word => {
        expect(await lookup(word, 'fi')).toEqual({ exists: false });
    });

    it('maps plurals to singulars', () => {
        const { singularByPlural } = createDictionary({ entries: ENTRIES });
        expect([...singularByPlural]).toEqual([['koirat', 'koira']]);
    });
});

describe('English lookup', () => {
    it('accepts a word that has meanings', async () => {
        const fetch = answer(200, [{ meanings: [{}] }]);
        expect(await english(fetch).lookup('HOUSE', 'en')).toEqual({ exists: true });
        expect(fetch.mock.calls[0][0]).toMatch(/\/en\/house$/);
    });

    it('takes a 404 to mean that there is no such word', async () => {
        expect(await english(answer(404)).lookup('hxq', 'en')).toEqual({ exists: false });
    });

    it.each([
        ['an error status', answer(500)],
        ['too many requests', answer(429)],
        ['no connection', vi.fn(async () => { throw new Error('offline'); })],
    ])('rejects on %s instead of refusing the word', async (_, fetch) => {
        await expect(english(fetch).lookup('house', 'en')).rejects.toThrow();
    });

    it('does not ask about something that cannot be a word', async () => {
        const fetch = answer(200, [{ meanings: [{}] }]);
        expect(await english(fetch).lookup('../x', 'en')).toEqual({ exists: false });
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe('analyzeBoard', () => {
    it('finds the words on the board and scores only the plural of a pair', () => {
        const board = 'koiratalosonmepv'.split('');
        const { words, totalWords, maxScore } = createDictionary({ entries: ENTRIES }).analyzeBoard(board);
        expect(words.map(w => w.word)).toEqual(['koira', 'koirat']);
        expect([totalWords, maxScore]).toEqual([2, 3]);
    });
});

describe('loadDictionary', () => {
    it('fails with the file name when the word list is missing', () => {
        expect(() => loadDictionary('no-such-list.json')).toThrow(/word list no-such-list\.json/);
    });
});
