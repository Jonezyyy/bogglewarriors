// Twelve original warrior avatars, drawn as small SVGs. Exposes window.Avatars.
(function (root) {
    const eyes = '<circle cx="25" cy="36" r="3" fill="#1c2b30"/><circle cx="39" cy="36" r="3" fill="#1c2b30"/>';
    const smile = '<path d="M26 46q6 5 12 0" fill="none" stroke="#1c2b30" stroke-width="2.5" stroke-linecap="round"/>';
    const face = (skin = '#f4c49a') => `<circle cx="32" cy="37" r="19" fill="${skin}"/>${eyes}${smile}`;
    const horn = (d) => `<path d="${d}" fill="#f3ead2" stroke="#8d7f5c" stroke-width="1.5"/>`;

    const WARRIORS = [
        ['Knight', '#4b7bd8', `${face()}<path d="M12 33a20 20 0 0 1 40 0v-2H12z" fill="#b9c4cc"/><path d="M13 32a19 19 0 0 1 38 0z" fill="#b9c4cc"/><rect x="29" y="28" width="6" height="15" rx="2" fill="#8c99a3"/><path d="M32 14q10-12 18-6-10 1-12 9z" fill="#e0483e"/>`],
        ['Viking', '#c2562f', `${face()}<path d="M13 30a19 19 0 0 1 38 0z" fill="#8c99a3"/>${horn('M15 27Q3 22 6 8q4 12 15 12z')}${horn('M49 27q12-5 9-19-4 12-15 12z')}<path d="M18 45q14 24 28 0-6 6-14 2-8 4-14-2z" fill="#d98a2b"/>`],
        ['Samurai', '#a8324a', `${face('#eeb98c')}<path d="M10 31Q14 13 32 13t22 18q-22-9-44 0z" fill="#2c3440"/><path d="M32 22L20 6q10 8 12 8t12-8z" fill="#ffd95a"/>`],
        ['Archer', '#2f8f5b', `${face()}<path d="M9 44Q6 10 32 9t23 35q-4-24-23-24T9 44z" fill="#1f6b43"/><path d="M44 12l12-7-4 13z" fill="#e0483e"/>`],
        ['Wizard', '#6a48b5', `${face()}<path d="M10 27L35 2l15 25q-20-7-40 0z" fill="#3c2a7a"/><circle cx="33" cy="15" r="3" fill="#ffd95a"/><path d="M19 47q13 26 26 0-6 5-13 2-7 3-13-2z" fill="#f1f1f1"/>`],
        ['Ninja', '#2f3b45', `<circle cx="32" cy="37" r="19" fill="#1e262e"/><rect x="15" y="29" width="34" height="13" rx="6" fill="#f4c49a"/>${eyes}<path d="M48 24l13-6-6 12z" fill="#e0483e"/><rect x="14" y="21" width="36" height="6" rx="3" fill="#e0483e"/>`],
        ['Spartan', '#b8860b', `${face('#e3a877')}<path d="M12 40V30a20 20 0 0 1 40 0v10l-8-4v-8H20v8z" fill="#caa13a"/><rect x="30" y="27" width="4" height="14" fill="#caa13a"/><path d="M14 17q18-22 36 0-18-9-36 0z" fill="#e0483e"/>`],
        ['Valkyrie', '#3aa6c4', `<path d="M13 30q-4 22 4 30h8zM51 30q4 22-4 30h-8z" fill="#f2c14e"/>${face()}<path d="M14 29a18 18 0 0 1 36 0z" fill="#dfe6ea"/><path d="M15 26Q1 24 3 8q4 6 8 6-2 4 8 8zM49 26q14-2 12-18-4 6-8 6 2 4-8 8z" fill="#fff"/>`],
        ['Berserker', '#7a5230', `<circle cx="16" cy="18" r="8" fill="#5a3b22"/><circle cx="48" cy="18" r="8" fill="#5a3b22"/><circle cx="32" cy="35" r="23" fill="#7b5231"/>${face('#f4c49a')}<path d="M19 27q13-9 26 0l-6 1-3-4-4 4-4-4-3 4z" fill="#f3ead2"/><path d="M20 33l9 2M44 33l-9 2" stroke="#1c2b30" stroke-width="2.5" stroke-linecap="round"/>`],
        ['Pirate', '#1f6f7a', `${face()}<path d="M13 28q19-22 38 0z" fill="#c0392b"/><circle cx="24" cy="22" r="2" fill="#fff"/><circle cx="36" cy="19" r="2" fill="#fff"/><circle cx="39" cy="36" r="6" fill="#1c2b30"/><path d="M14 28l36 12" stroke="#1c2b30" stroke-width="2"/>`],
        ['Gladiator', '#8c6d46', `${face('#d99a6c')}<path d="M13 30a19 19 0 0 1 38 0z" fill="#9aa5ad"/><rect x="28" y="6" width="8" height="12" rx="3" fill="#ffd95a"/><path d="M13 30h38M22 30v18M42 30v18M32 30v8" stroke="#6d777e" stroke-width="3"/>`],
        ['Dragon', '#d98200', `${horn('M20 20L10 4l18 11z')}${horn('M44 20L54 4 36 15z')}<circle cx="32" cy="36" r="21" fill="#3f9e5a"/><ellipse cx="32" cy="46" rx="13" ry="9" fill="#8fd08a"/>${eyes}<circle cx="27" cy="44" r="2" fill="#1c2b30"/><circle cx="37" cy="44" r="2" fill="#1c2b30"/><path d="M26 50q6 4 12 0" fill="none" stroke="#1c2b30" stroke-width="2.5" stroke-linecap="round"/>`],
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
