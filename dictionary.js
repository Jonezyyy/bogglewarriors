// Dictionary module: is this a word, and what is its plural? Used by the solo
// and Daily word check, board analysis, the dated boards and the rooms.
//
// Interface
//   loadDictionary(file)                  -> dictionary; throws if the word list cannot be read
//   createDictionary({ entries, fetch })  -> dictionary
//       entries: { [word]: { plural?: string } }, the contents of the word list
//   dictionary:
//       lookup(word, lang)    -> Promise<{ exists, nominativePlural?, isNominativePlural? }>
//                                Rejects when the lookup itself fails, so "could not
//                                check" is never mistaken for "not a word".
//       analyzeBoard(letters) -> { words, totalWords, maxScore }, Finnish only
//       singularByPlural      -> Map, Finnish nominative plural -> singular
//
// Finnish comes from the Sanakirja list in memory, English from
// dictionaryapi.dev over the network, which knows no plurals.

import { readFileSync } from 'fs';
import { analyzeFinnishBoard, MAX_WORD_LENGTH } from './server-utils.js';

const ENGLISH_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const ENGLISH_TIMEOUT_MS = 4000;

const isWordShaped = word => word.length >= 3 && word.length <= MAX_WORD_LENGTH && /^[a-zäö]+$/.test(word);

export function loadDictionary(file) {
    let entries;
    try {
        entries = JSON.parse(readFileSync(file, 'utf8'));
    } catch (err) {
        throw new Error(`Could not load the Finnish word list ${file}: ${err.message}`, { cause: err });
    }
    return createDictionary({ entries });
}

export function createDictionary({ entries, fetch = globalThis.fetch }) {
    const metadataByWord = new Map();
    const prefixes = new Set();

    const addWord = (word, meta) => {
        metadataByWord.set(word, meta);
        for (let i = 1; i <= word.length; i++) prefixes.add(word.slice(0, i));
    };

    // Some plurals are also base words of their own: the later entry wins.
    for (const [baseWord, data] of Object.entries(entries)) {
        // A capital letter marks a proper noun.
        if (baseWord[0] !== baseWord[0]?.toLowerCase()) continue;
        const word = baseWord.toLowerCase();
        if (!isWordShaped(word)) continue;

        const plural = data.plural?.toLowerCase() ?? '';
        const nominativePlural = isWordShaped(plural) ? plural : null;
        addWord(word, { nominativePlural, isNominativePlural: false });
        if (nominativePlural) addWord(nominativePlural, { nominativePlural: null, isNominativePlural: true });
    }

    const singularByPlural = new Map();
    for (const [word, { nominativePlural }] of metadataByWord) {
        if (nominativePlural) singularByPlural.set(nominativePlural, word);
    }

    async function lookupEnglish(word) {
        const response = await fetch(ENGLISH_URL + encodeURIComponent(word), {
            signal: AbortSignal.timeout(ENGLISH_TIMEOUT_MS),
        });
        if (response.status === 404) return { exists: false };
        if (!response.ok) throw new Error(`English dictionary answered ${response.status}`);
        const data = await response.json();
        return { exists: Array.isArray(data) && !!data[0]?.meanings };
    }

    return {
        async lookup(raw, lang) {
            const word = raw.toLowerCase();
            if (!isWordShaped(word)) return { exists: false };
            if (lang === 'en') return lookupEnglish(word);
            const meta = metadataByWord.get(word);
            return meta ? { exists: true, ...meta } : { exists: false };
        },
        analyzeBoard: letters => analyzeFinnishBoard(letters, { metadataByWord, prefixes }),
        singularByPlural,
    };
}
