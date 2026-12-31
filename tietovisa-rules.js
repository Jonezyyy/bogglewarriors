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

    const AREAS = { suomi: 'Suomi', maantiede: 'Maantiede', historia: 'Historia', luonto: 'Luonto', tiede: 'Tiede', kulttuuri: 'Kulttuuri', musiikki: 'Musiikki', pop: 'Pop', elokuvat: 'Elokuvat', pelit: 'Pelit', ruoka: 'Ruoka ja juoma', kieli: 'Kieli ja sanat', myytit: 'Myytit ja uskonnot', urheilu: 'Urheilu', autot: 'Autot', ysari: '90-luku' };

    const AREAS_EN = { suomi: 'Finland', maantiede: 'Geography', historia: 'History', luonto: 'Nature', tiede: 'Science', kulttuuri: 'Culture', musiikki: 'Music', pop: 'Pop', elokuvat: 'Films', pelit: 'Games', ruoka: 'Food and drink', kieli: 'Language and words', myytit: 'Myths and religions', urheilu: 'Sport', autot: 'Cars', ysari: 'The 90s' };

    /** The cards in another language. `key` keeps the original option text for the
        statistics; a card without a translation is left out. */
    function localize(cards, translations) {
        return cards.flatMap(card => {
            const tr = translations[card.id];
            if (!tr) return [];
            const t = value => typeof value === 'string' ? tr.t[value] ?? value : value;
            const options = card.options.map(o => ({ ...o, key: o.text, text: t(o.text), answer: t(o.answer) }));
            return [{ ...card, question: tr.q, options, ...(card.choices && { choices: card.choices.map(t) }) }];
        });
    }

    const inAreas = (card, areas) => card.areas.some(a => areas.includes(a));

    /** Unplayed cards come first, then the ones played longest ago (`played` is
        oldest first). A card may sit in several areas but is drawn only once. */
    function pickCards(cards, areas, count, played = [], random = Math.random) {
        const pool = shuffle(cards.filter(c => inAreas(c, areas)), random);
        const age = new Map(played.map((id, i) => [id, i]));
        const rank = c => age.get(c.id) ?? -1;
        pool.sort((a, b) => rank(a) - rank(b));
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
        alphabetical order so that the order gives nothing away. An answer the
        players have already seen is left out, because everyone can rule it out.
        Answers that fit several options stay, or their absence would tell that
        none are left; short lists, such as the continents, always show whole. */
    function choicesFor(card, index, opened = {}, random = Math.random) {
        const { answer } = card.options[index];
        const uses = value => card.options.filter(o => o.answer === value).length;
        const spent = new Set(card.choices.length <= CHOICES ? [] : Object.keys(opened)
            .map(i => card.options[i].answer).filter(a => uses(a) === 1));
        const wrong = shuffle(card.choices.filter(c => c !== answer && !spent.has(c)), random);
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

    /** Played until someone has `target` banked points at the end of a round. */
    function newGame(names, cards, random = Math.random, target = Infinity) {
        const state = { players: names.map(name => ({ name, total: 0 })), cards: [...cards], round: 0, target, random, over: false, history: [] };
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

    /** True until someone answers or passes. */
    const untouched = state => !state.roundOver && Object.keys(state.opened).length === 0
        && state.players.every(p => p.status === 'in');

    /** Replaces the card on the table with another one; the same player starts. */
    function swapCard(state, card) {
        if (!card || !untouched(state)) return false;
        state.cards[state.round] = card;
        startRound(state);
        return true;
    }

    /** The round is played to its end, so everyone gets the same chance. */
    const targetReached = state => state.roundOver && state.players.some(p => p.total >= state.target);

    /** Goes on with the given card, or with the next one already in the game. */
    function nextRound(state, card = null) {
        if (!state.roundOver || state.over) return;
        state.history.push({ card: state.card, opened: state.opened });
        if (card && !targetReached(state)) state.cards.push(card);
        if (targetReached(state) || state.round + 1 >= state.cards.length) {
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

    /** The players from first to last with their places; equal points share one. */
    function standings(state) {
        return [...state.players].sort((a, b) => b.total - a.total)
            .map(player => ({ player, place: 1 + state.players.filter(p => p.total > player.total).length }));
    }

    /** Who is ahead on banked points; nobody before the first ones. */
    const leaders = state => winners(state).filter(p => p.total > 0);

    root.TietovisaRules = { AREAS, AREAS_EN, localize, inAreas, pickCards, dealOptions, choicesFor, newGame, guess, pass, untouched, swapCard, targetReached, nextRound, winners, standings, leaders };
})(globalThis);
