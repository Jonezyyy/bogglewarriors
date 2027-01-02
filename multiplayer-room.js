// Multiplayer room and match rules. No sockets, no HTTP, no database:
// multiplayer-server.js feeds it player actions and sends out its snapshots.
//
// Phases: lobby -> countdown -> playing -> scoring -> results -> (next round | final)

import { calculateScore } from './game-utils.js';
import { FINNISH_DICE, ENGLISH_DICE } from './dice-sets.js';
import { rollDice } from './game-utils.js';
import { BOARD_NEIGHBORS, countOwnersByNormalizedWord, annotateWords } from './server-utils.js';

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;
export const TOTAL_ROUNDS = 3;
export const COUNTDOWN_MS = 3000;
export const FORCE_AFTER_MS = 60000; // then the host may stop waiting
export const LOBBY_DROP_MS = 30000;
export const BONUS_POINTS = 3;
export const REACTION_COOLDOWN_MS = 1500;
export const DURATIONS = [60, 90, 120];
export const LANGUAGES = ['fi', 'en'];
export const AVATAR_COUNT = 12;
export const REACTIONS = ['🤡', '🙃', '🥱', '🤓', '💅', '🫠', '👏', '💀', '🥁', '🏹', '🍆', '💦'];

/** True when the word can be traced on the board without reusing a tile. */
export function isOnBoard(word, letters) {
    if (word.length > letters.length) return false;
    const used = new Array(letters.length).fill(false);
    const walk = (tile, at) => {
        if (letters[tile] !== word[at]) return false;
        if (at === word.length - 1) return true;
        used[tile] = true;
        const found = BOARD_NEIGHBORS[tile].some(n => !used[n] && walk(n, at + 1));
        used[tile] = false;
        return found;
    };
    return letters.some((_, tile) => walk(tile, 0));
}

export function cleanName(name) {
    // Removing control characters is the point here, so the rule against them doesn't apply.
    // eslint-disable-next-line no-control-regex
    return String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16);
}

export class Room {
    /**
     * @param {object} options
     * @param {string} options.code
     * @param {(word: string, lang: string) => Promise<boolean>} options.isWord  dictionary lookup; rejects if unavailable
     * @param {Map<string,string>} [options.singularByPlural]  Finnish plural -> singular
     * @param {() => void} options.onChange  called whenever players should get a new snapshot
     * @param {(dice: string[]) => string[]} [options.roll]
     */
    constructor({ code, isWord, singularByPlural = new Map(), onChange, roll = rollDice }) {
        this.code = code;
        this.isWord = isWord;
        this.singularByPlural = singularByPlural;
        this.onChange = onChange;
        this.roll = roll;
        this.players = new Map(); // id -> player, in join order
        this.hostId = null;
        this.ownerId = null; // the rightful host, who gets the role back after a dropout
        this.banned = new Set(); // client ids the host has removed
        this.settings = { lang: 'fi', duration: 120 };
        this.nextId = 1;
        this.timer = null;
        this.deadline = 0;
        this.resetMatch();
    }

    resetMatch() {
        this.clearTimer();
        this.phase = 'lobby';
        this.round = 0;
        this.board = null;
        this.results = null;
        this.resultsAt = 0;
        this.history = []; // the results of every finished round, bonuses included
        this.winners = [];
        this.pending = new Set();
        for (const p of this.players.values()) {
            Object.assign(p, { ready: false, total: 0, longest: 0, words: [] });
        }
    }

    clearTimer() {
        clearTimeout(this.timer);
        this.timer = null;
        this.deadline = 0;
    }

    schedule(ms, fn) {
        this.clearTimer();
        this.deadline = Date.now() + ms;
        this.timer = setTimeout(fn, ms);
    }

    destroy() {
        this.clearTimer();
        for (const p of this.players.values()) clearTimeout(p.dropTimer);
    }

    connected() {
        return [...this.players.values()].filter(p => p.connected);
    }

    // ── Membership ─────────────────────────────────────────────────────────

    join(name, avatar, clientId = null) {
        const clean = cleanName(name);
        if (!clean) return { error: 'Choose a nickname' };
        if (clientId && this.banned.has(clientId)) return { error: 'The host removed you from that room' };
        if (this.phase !== 'lobby') return { error: 'That match has already started' };
        if (this.players.size >= MAX_PLAYERS) return { error: 'That room is full' };

        const player = {
            id: this.nextId++,
            clientId,
            name: clean,
            avatar: Number.isInteger(avatar) && avatar >= 0 && avatar < AVATAR_COUNT ? avatar : 0,
            connected: true,
            ready: false,
            total: 0,
            longest: 0,
            words: [],
            reactedAt: 0,
            dropTimer: null,
        };
        this.players.set(player.id, player);
        this.electHost();
        this.onChange();
        return { player };
    }

    disconnect(id) {
        const player = this.players.get(id);
        if (!player) return;
        player.connected = false;
        player.ready = false;
        this.electHost();
        // In the lobby a vanished player only holds a seat for a short while.
        if (this.phase === 'lobby') {
            player.dropTimer = setTimeout(() => this.remove(id), LOBBY_DROP_MS);
        }
        this.advanceIfReady();
        this.onChange();
    }

    reconnect(id) {
        const player = this.players.get(id);
        if (!player) return false;
        clearTimeout(player.dropTimer);
        player.connected = true;
        this.electHost();
        this.onChange();
        return true;
    }

    remove(id) {
        const player = this.players.get(id);
        if (!player) return;
        clearTimeout(player.dropTimer);
        // Once the last round is played, a leaver's scorecard stays for the others.
        const played = this.phase === 'final' || (this.phase === 'results' && this.round === TOTAL_ROUNDS);
        if (played) Object.assign(player, { left: true, connected: false, ready: false });
        else this.players.delete(id);
        this.electHost();
        this.advanceIfReady();
        this.onChange();
    }

    /**
     * The owner hosts whenever connected; otherwise someone present stands in.
     * Ownership only moves on once the owner has lost their seat.
     */
    electHost() {
        const present = this.connected()[0];
        if (!this.players.has(this.ownerId)) {
            this.ownerId = (present ?? this.players.values().next().value)?.id ?? null;
        }
        if (this.players.get(this.ownerId)?.connected) this.hostId = this.ownerId;
        else if (!this.players.get(this.hostId)?.connected) this.hostId = present?.id ?? this.ownerId;
    }

    // ── Lobby and ready-up ─────────────────────────────────────────────────

    configure(id, { lang, duration } = {}) {
        if (id !== this.hostId || this.phase !== 'lobby') return;
        if (LANGUAGES.includes(lang)) this.settings.lang = lang;
        if (DURATIONS.includes(duration)) this.settings.duration = duration;
        for (const p of this.players.values()) if (p.id !== id) p.ready = false;
        this.onChange();
    }

    kick(id, targetId) {
        if (id !== this.hostId || id === targetId || this.phase !== 'lobby') return false;
        const target = this.players.get(targetId);
        if (!target) return false;
        if (target.clientId) this.banned.add(target.clientId);
        this.remove(targetId);
        return true;
    }

    setReady(id, ready) {
        const player = this.players.get(id);
        if (!player || (this.phase !== 'lobby' && this.phase !== 'results')) return;
        player.ready = !!ready;
        this.advanceIfReady();
        this.onChange();
    }

    advanceIfReady() {
        const players = this.connected();
        if (players.length === 0 || !players.every(p => p.ready)) return;
        if (this.phase === 'lobby' && players.length >= MIN_PLAYERS) this.startCountdown();
        else if (this.phase === 'results') this.closeResults();
    }

    // ── Rounds ─────────────────────────────────────────────────────────────

    startCountdown() {
        this.phase = 'countdown';
        this.round += 1;
        // The last results stay until the round starts, so bonuses can be shown.
        for (const p of this.players.values()) {
            clearTimeout(p.dropTimer);
            p.ready = false;
            p.words = [];
        }
        this.schedule(COUNTDOWN_MS, () => this.startRound());
    }

    startRound() {
        const dice = this.settings.lang === 'en' ? ENGLISH_DICE : FINNISH_DICE;
        this.board = this.roll(dice).map(l => l.toLowerCase());
        this.phase = 'playing';
        this.results = null;
        this.schedule(this.settings.duration * 1000, () => this.endRound());
        this.onChange();
    }

    /** @returns {Promise<{word: string, ok: boolean, reason?: string}>} */
    async submit(id, raw) {
        const player = this.players.get(id);
        const word = String(raw ?? '').toLowerCase();
        const reject = reason => ({ word, ok: false, reason });
        if (!player || this.phase !== 'playing') return reject('closed');
        if (word.length < 3) return reject('short');
        if (player.words.includes(word)) return reject('duplicate');
        if (!isOnBoard(word, this.board)) return reject('unknown');

        const round = this.round;
        const words = player.words;
        const lookup = this.isWord(word, this.settings.lang);
        this.pending.add(lookup);
        let exists;
        try {
            exists = await lookup;
        } catch {
            return reject('unavailable');
        } finally {
            this.pending.delete(lookup);
        }
        if (this.round !== round || player.words !== words) return reject('closed');
        if (!exists) return reject('unknown');
        if (words.includes(word)) return reject('duplicate');
        // As in the solo game: no singular once its plural is in.
        if (this.settings.lang === 'fi' && words.some(w => this.singularByPlural.get(w) === word)) {
            return reject('plural');
        }
        words.push(word);
        this.onChange();
        return { word, ok: true };
    }

    async endRound() {
        this.clearTimer();
        this.phase = 'scoring';
        this.onChange();
        const round = this.round;
        // Words sent before the bell still count, even if the lookup is slow.
        await Promise.allSettled([...this.pending]);
        // Let the submit() continuations record their words first.
        await null;
        if (this.phase !== 'scoring' || this.round !== round) return;
        this.scoreRound();
    }

    scoreRound() {
        const plurals = this.settings.lang === 'fi' ? this.singularByPlural : new Map();
        const players = [...this.players.values()];
        const owners = countOwnersByNormalizedWord(players.map(p => ({ found_words: p.words })), plurals);

        this.results = players.map(p => {
            const words = annotateWords(p.words, owners, plurals).map(a => ({
                word: a.word,
                status: a.isSuperseded ? 'superseded' : a.isUnique ? 'unique' : 'shared',
                points: a.isUnique ? calculateScore(a.word) : 0,
                tagged: false,
                votes: new Map(), // voter id -> boolean
                awarded: false,
            }));
            const points = words.reduce((sum, w) => sum + w.points, 0);
            p.total += points;
            p.longest = Math.max(p.longest, ...words.filter(w => w.points).map(w => w.word.length), 0);
            p.ready = false;
            return { id: p.id, points, bonus: 0, words };
        });

        // No countdown: the match moves on when everyone is ready.
        this.phase = 'results';
        this.resultsAt = Date.now();
        this.onChange();
    }

    // ── Eggplant bonus ─────────────────────────────────────────────────────

    findWord(ownerId, word) {
        return this.results?.find(r => r.id === ownerId)?.words.find(w => w.word === word);
    }

    tag(id, word, tagged) {
        if (this.phase !== 'results') return;
        const entry = this.findWord(id, word);
        if (!entry || entry.status !== 'unique' || entry.tagged === !!tagged) return;
        entry.tagged = !!tagged;
        entry.votes.clear();
        // A new tag needs everyone's vote, so it takes back earlier "ready" presses.
        if (entry.tagged) {
            for (const p of this.players.values()) if (p.id !== id) p.ready = false;
        }
        this.onChange();
    }

    vote(id, ownerId, word, agree) {
        if (this.phase !== 'results' || id === ownerId || !this.players.has(id)) return;
        const entry = this.findWord(ownerId, word);
        if (!entry?.tagged) return;
        entry.votes.set(id, !!agree);
        this.onChange();
    }

    /** The bonus needs a yes from every other player who is still connected. */
    awardBonuses() {
        for (const result of this.results) {
            const owner = this.players.get(result.id);
            const voters = this.connected().filter(p => p.id !== result.id);
            if (!owner || voters.length === 0) continue;
            for (const entry of result.words) {
                if (!entry.tagged || !voters.every(v => entry.votes.get(v.id) === true)) continue;
                entry.awarded = true;
                result.bonus += BONUS_POINTS;
                owner.total += BONUS_POINTS;
            }
        }
    }

    /** How long until the host may stop waiting for the others. */
    forceInMs() {
        return this.phase === 'results' ? Math.max(0, this.resultsAt + FORCE_AFTER_MS - Date.now()) : 0;
    }

    forceContinue(id) {
        if (id !== this.hostId || this.phase !== 'results' || this.forceInMs() > 0) return;
        this.closeResults();
    }

    closeResults() {
        if (this.phase !== 'results') return;
        this.clearTimer();
        this.awardBonuses();
        this.history.push(this.results);
        if (this.round < TOTAL_ROUNDS) this.startCountdown();
        else this.finish();
        this.onChange();
    }

    finish() {
        this.phase = 'final';
        const players = [...this.players.values()];
        const best = Math.max(...players.map(p => p.total));
        const tied = players.filter(p => p.total === best);
        const longest = Math.max(...tied.map(p => p.longest));
        this.winners = tied.filter(p => p.longest === longest).map(p => p.id);
    }

    playAgain(id) {
        if (this.phase !== 'final' || !this.players.has(id)) return;
        for (const p of [...this.players.values()]) {
            if (!p.connected) this.players.delete(p.id);
        }
        this.electHost();
        this.resetMatch();
        this.onChange();
    }

    /** @returns {boolean} whether the reaction may be shown */
    react(id, emoji) {
        const player = this.players.get(id);
        if (!player || (this.phase !== 'results' && this.phase !== 'final')) return false;
        if (!REACTIONS.includes(emoji) || Date.now() - player.reactedAt < REACTION_COOLDOWN_MS) return false;
        player.reactedAt = Date.now();
        return true;
    }

    // ── Snapshot ───────────────────────────────────────────────────────────

    /** What one player is allowed to see. */
    snapshot(id) {
        const showResults = !!this.results && this.phase !== 'playing';
        const plain = results => results.map(r => ({
            ...r,
            words: r.words.map(w => ({ ...w, votes: Object.fromEntries(w.votes) })),
        }));
        return {
            type: 'state',
            you: id,
            code: this.code,
            phase: this.phase,
            hostId: this.hostId,
            settings: { ...this.settings },
            round: this.round,
            totalRounds: TOTAL_ROUNDS,
            remainingMs: this.deadline ? Math.max(0, this.deadline - Date.now()) : 0,
            forceInMs: this.forceInMs(),
            players: [...this.players.values()].map(p => ({
                id: p.id, name: p.name, avatar: p.avatar, connected: p.connected, left: !!p.left,
                ready: p.ready, total: p.total, longest: p.longest,
            })),
            board: this.phase === 'playing' ? this.board : null,
            myWords: this.phase === 'playing' ? [...(this.players.get(id)?.words ?? [])] : [],
            results: showResults ? plain(this.results) : null,
            history: this.phase === 'final' ? this.history.map(plain) : [],
            winners: this.phase === 'final' ? this.winners : [],
        };
    }
}
