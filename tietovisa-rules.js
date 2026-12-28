// Quiz rules without any DOM or network. A classic script for the browser that
// Node can also import for side effects, so there is no separate mirror to sync.
(function (root) {
    const active = state => state.players.filter(p => p.status === 'in');

    function shuffle(list, random = Math.random) {
        const out = [...list];
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
    }

    /** Unplayed cards come first; no card repeats within a game. */
    function pickCards(cards, areas, count, played = [], random = Math.random) {
        const pool = shuffle(cards.filter(c => areas.includes(c.area)), random);
        const seen = new Set(played);
        pool.sort((a, b) => seen.has(a.id) - seen.has(b.id));
        return shuffle(pool.slice(0, count), random);
    }

    const TILES = 10;
    const CHOICES = 8;
    const TRUE_COUNTS = [5, 6, 7];

    /** A truefalse card may hold more options than fit; the number of true ones
        varies, so players cannot count their way to the end. */
    function dealOptions(card, random = Math.random) {
        if (card.type !== 'truefalse') return shuffle(card.options, random);
        const right = shuffle(card.options.filter(o => o.answer), random);
        const wrong = shuffle(card.options.filter(o => !o.answer), random);
        const counts = TRUE_COUNTS.filter(n => n <= right.length && TILES - n <= wrong.length);
        if (!counts.length) return shuffle(card.options, random);
        const count = counts[Math.floor(random() * counts.length)];
        return shuffle([...right.slice(0, count), ...wrong.slice(0, TILES - count)], random);
    }

    /** The right answer and random wrong ones from the card's list, in
        alphabetical order so that the order gives nothing away. */
    function choicesFor(card, index, random = Math.random) {
        const { answer } = card.options[index];
        const wrong = shuffle(card.choices.filter(c => c !== answer), random);
        return [answer, ...wrong.slice(0, CHOICES - 1)].sort((a, b) => a.localeCompare(b, 'fi', { numeric: true }));
    }

    function startRound(state) {
        state.card = state.cards[state.round];
        state.card = { ...state.card, options: dealOptions(state.card, state.random) };
        state.opened = {};
        state.roundOver = false;
        for (const p of state.players) Object.assign(p, { status: 'in', points: 0 });
        state.turn = state.round % state.players.length;
    }

    function newGame(names, cards, random = Math.random) {
        const state = { players: names.map(name => ({ name, total: 0 })), cards, round: 0, random, over: false };
        startRound(state);
        return state;
    }

    function bank(player, status) {
        player.total += player.points;
        player.status = status;
    }

    function advance(state) {
        // With every option opened, whoever is still in keeps their points.
        if (Object.keys(state.opened).length === state.card.options.length) {
            for (const p of active(state)) bank(p, 'passed');
        }
        if (active(state).length === 0) {
            state.roundOver = true;
            return;
        }
        do {
            state.turn = (state.turn + 1) % state.players.length;
        } while (state.players[state.turn].status !== 'in');
    }

    /** In a truefalse card choosing an option claims that it is true. */
    function guess(state, index, value) {
        const option = state.card.options[index];
        if (state.roundOver || !option || state.opened[index] !== undefined) return null;
        const given = state.card.type === 'truefalse' ? true : value;
        if (given === undefined || given === null || given === '') return null;
        const correct = state.card.type === 'number' || state.card.type === 'order'
            ? Number(given) === option.answer
            : given === option.answer;
        const player = state.players[state.turn];
        state.opened[index] = correct;
        if (correct) player.points += 1;
        else Object.assign(player, { points: 0, status: 'out' });
        advance(state);
        return correct;
    }

    function pass(state) {
        if (state.roundOver) return;
        bank(state.players[state.turn], 'passed');
        advance(state);
    }

    function nextRound(state) {
        if (!state.roundOver || state.over) return;
        if (state.round + 1 >= state.cards.length) {
            state.over = true;
            return;
        }
        state.round += 1;
        startRound(state);
    }

    function winners(state) {
        const best = Math.max(...state.players.map(p => p.total));
        return state.players.filter(p => p.total === best);
    }

    root.TietovisaRules = { pickCards, dealOptions, choicesFor, newGame, guess, pass, nextRound, winners };
})(globalThis);
