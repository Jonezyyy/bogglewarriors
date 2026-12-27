// Twelve original gladiator avatars, drawn as small SVGs. Exposes window.Avatars.
(function (root) {
    const INK = '#1c2b30';
    const eyes = (colour = INK) => `<circle cx="25" cy="36" r="3" fill="${colour}"/><circle cx="39" cy="36" r="3" fill="${colour}"/>`;
    const line = (d, colour = INK, width = 2.5) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
    const smile = line('M26 46q6 5 12 0');
    const head = (skin) => `<circle cx="32" cy="37" r="19" fill="${skin}"/>`;
    const face = (skin = '#f4c49a') => head(skin) + eyes() + smile;
    const brows = line('M20 29l9 3M44 29l-9 3', INK, 3);
    const tusks = shape('M24 50l3-9 3 9zM34 50l3-9 3 9z', '#fff');
    const ears = (fill, tipX = 3, tipY = 24) => shape(`M16 30L${tipX} ${tipY}l13 18zM48 30l${16 - tipX} ${tipY - 30}-13 18z`, fill);

    // Races follow the gladiator line-up of the Areena games; the art is our own.
    const WARRIORS = [
        ['Knight', '#4b7bd8', face() + shape('M13 32a19 19 0 0 1 38 0z', '#b9c4cc') + '<rect x="29" y="28" width="6" height="15" rx="2" fill="#8c99a3"/>' + shape('M32 14q10-12 18-6-10 1-12 9z', '#e0483e')],
        ['Amazon', '#2f8f5b', shape('M12 56Q6 14 32 14t20 42l-9-6V30H21v20z', '#5a3419') + face('#c98a5e') + shape('M13 29q19-12 38 0l-2-7q-17-9-34 0z', '#ffd95a') + shape('M30 19q-4-14 8-17 2 10-3 17z', '#e0483e') + line('M17 43l6 2M47 43l-6 2', '#fff')],
        ['Barbarian', '#c2562f', shape('M9 50Q2 8 32 10t23 40l-8-8H17z', '#d98a2b') + face('#eeb98c') + shape('M13 29q19-9 38 0v-4q-19-10-38 0z', '#8c2f22') + brows + line('M37 24l6 18', '#a8503c', 2)],
        ['Elf', '#3aa6c4', ears('#f7d2ac', 2, 20) + face('#f7d2ac') + shape('M13 34Q10 14 32 14t19 20q-6-12-22-13-8 8-16 13z', '#f2d36b') + '<circle cx="32" cy="24" r="3" fill="#2f8f5b"/>'],
        ['Dwarf', '#6a48b5', head('#eeb98c') + eyes() + shape('M12 30a20 20 0 0 1 40 0z', '#8c99a3') + shape('M12 30h40v4H12z', '#ffd95a') + shape('M14 40q-4 22 18 23 22-1 18-23-8 6-18 2-10 4-18-2z', '#c2561f') + '<circle cx="32" cy="41" r="4" fill="#e3a070"/>' + line('M27 48q5 3 10 0', '#7a2f0c')],
        ['Orc', '#7a5230', ears('#6f9e45') + head('#6f9e45') + eyes('#3a0d0d') + brows + line('M23 49q9-5 18 0') + tusks + shape('M27 19q2-14 10-13-3 5-1 13z', INK)],
        ['Goblin', '#a8324a', ears('#9ccc4e', 0, 14) + '<circle cx="32" cy="38" r="17" fill="#9ccc4e"/><circle cx="25" cy="35" r="5" fill="#ffe14d"/><circle cx="39" cy="35" r="5" fill="#ffe14d"/><circle cx="26" cy="36" r="2" fill="#1c2b30"/><circle cx="38" cy="36" r="2" fill="#1c2b30"/>' + shape('M22 45q10 12 20 0z', INK) + shape('M25 45l3 4 3-4zM35 45l3 4 2-4z', '#fff')],
        ['Minotaur', '#b8860b', shape('M17 26Q2 22 7 6q5 12 17 12zM47 26q15-4 10-20-5 12-17 12z', '#f3ead2') + '<circle cx="32" cy="35" r="20" fill="#6b4226"/>' + eyes('#ffd95a') + brows + '<ellipse cx="32" cy="49" rx="13" ry="10" fill="#c9946c"/><circle cx="27" cy="48" r="2.5" fill="#1c2b30"/><circle cx="37" cy="48" r="2.5" fill="#1c2b30"/>' + line('M28 55a5 5 0 1 0 8 0', '#ffd95a', 2)],
        ['Lizardman', '#1f6f7a', shape('M22 22l3-14 6 11 5-13 4 13 8-8-2 16z', '#e8862e') + '<circle cx="32" cy="36" r="20" fill="#3f9e5a"/><ellipse cx="32" cy="47" rx="13" ry="9" fill="#8fd08a"/><ellipse cx="24" cy="34" rx="5" ry="4" fill="#ffd95a"/><ellipse cx="40" cy="34" rx="5" ry="4" fill="#ffd95a"/>' + line('M24 31v6M40 31v6') + line('M24 49q8 5 16 0') + shape('M30 53l2 8 2-8z', '#e0483e')],
        ['Mummy', '#2f3b45', head('#e8dcb8') + '<rect x="17" y="31" width="30" height="10" rx="5" fill="#1c2b30"/>' + eyes('#7ef0c0') + line('M16 27q16-8 32-1M20 20q14 2 26 10M15 46q18 6 34-3M20 52q12-6 24 1', '#a8986c', 2)],
        ['Zombie', '#5b4a63', head('#9db88a') + '<circle cx="24" cy="35" r="5" fill="#fff"/><circle cx="24" cy="35" r="2" fill="#1c2b30"/><circle cx="40" cy="37" r="3" fill="#1c2b30"/>' + line('M23 49l4-3 4 3 4-3 5 3') + line('M36 20l8 9M37 26l4-4M40 29l4-4', '#4d6140', 2) + shape('M14 30q4-16 20-14-6 4-4 8-8-2-16 6z', '#3b3b2a')],
        ['Phoenix', '#8a1f2d', shape('M32 2q4 12 12 12 0-6 6-8 6 24 0 34-4 16-18 18-18-2-20-20-2-14 8-26 0 8 6 8 0-12 6-18z', '#f57c1f') + '<circle cx="32" cy="37" r="15" fill="#ffc43d"/>' + eyes() + shape('M26 43h12l-6 11z', '#c2410c')],
    ];

    root.Avatars = {
        count: WARRIORS.length,
        name: i => WARRIORS[i]?.[0] ?? WARRIORS[0][0],
        /** @returns {HTMLSpanElement} */
        element(i) {
            const [name, colour, art] = WARRIORS[i] ?? WARRIORS[0];
            const span = document.createElement('span');
            span.className = 'avatar';
            span.setAttribute('role', 'img');
            span.setAttribute('aria-label', name);
            span.innerHTML = `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="${colour}"/>${art}</svg>`;
            return span;
        },
    };
})(window);
