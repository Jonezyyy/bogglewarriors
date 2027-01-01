// Original player pictures, drawn as small SVGs: twelve gladiators for the
// multiplayer game (window.Avatars) and ten heroes for the quiz (window.Heroes).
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

    // ── Heroes ─────────────────────────────────────────────────────────────
    // Ten larger portraits for the quiz: thick outlines, shading and gear. All
    // original characters. The first rect is the backdrop, which a page may
    // recolour. The drawings use no ids, so one page can hold many copies.
    const EDGE = '#1d1a2b';
    const path = (d, fill, width = 3) => `<path d="${d}" fill="${fill}" stroke="${EDGE}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const oval = (x, y, rx, ry, fill, width = 3) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${width ? ` stroke="${EDGE}" stroke-width="${width}"` : ''}/>`;
    const stroke = (d, colour = EDGE, width = 3) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const shade = (d, strength = 0.2) => `<path d="${d}" fill="#1d1a2b" opacity="${strength}"/>`;
    const shine = (d, strength = 0.45) => `<path d="${d}" fill="#fff" opacity="${strength}"/>`;
    /** An eye looking slightly inwards; `lid` covers its top for attitude. */
    const eye = (x, y, r, iris, look = 0, lid = '') => oval(x, y, r, r * 1.15, '#fff', 2.5)
        + oval(x + look, y + 1, r * 0.62, r * 0.75, iris, 0) + oval(x + look, y + 1, r * 0.34, r * 0.45, EDGE, 0)
        + oval(x + look - r * 0.25, y - r * 0.3, r * 0.22, r * 0.22, '#fff', 0) + lid;
    const RAYS = `<path d="M50 50L-10 20V-10H8zM50 50L30-10H56zM50 50L78-10h32v8zM50 50l60-28v26zM50 50l60 20v26zM50 50l34 60H58zM50 50L36 110H8zM50 50L-10 88V60z" fill="#fff" opacity=".13"/>`;

    /** A named piece of a drawing: a page can move it, a mood can swap it. */
    const part = (name, art) => `<g class="m-${name}">${art}</g>`;

    const HEROES = [
        ['Sauna major', '#3f5f9e',
            part('torso', path('M14 104q2-22 22-25h28q20 3 22 25z', '#f3ece0') + stroke('M30 82l8 20M70 82l-8 20', '#c9bda6', 3))
            + path('M22 50q-9-1-8 7t10 7zM78 50q9-1 8 7t-10 7z', '#e89a72')
            + path('M22 44q0-18 28-18t28 18v18q-2 24-28 24T22 62z', '#f4b38c')
            + oval(31, 62, 6, 4, '#e8705a', 0) + oval(69, 62, 6, 4, '#e8705a', 0)
            + path('M20 56q6 4 10 9 8-6 20-3 12-3 20 3 4-5 10-9 4 30-14 38-8 5-16 5t-16-5Q16 86 20 56z', '#c9502a')
            + shade('M22 72q6 20 28 22 22-2 28-22 0 16-12 22-8 5-16 5t-16-5Q22 88 22 72z')
            + stroke('M34 78q2 8 6 12M50 80v12M66 78q-2 8-6 12', '#8f3216', 2.5)
            + part('mouth', path('M40 73q10 7 20 0-2 8-10 8t-10-8z', '#7a1f1f', 2.5)) + path('M50 66q-10-6-18 5 10 4 18-1 8 5 18 1-8-11-18-5z', '#e06a35', 2.5)
            + part('eyes', eye(39, 52, 7, '#3b7fb5', 1) + eye(61, 52, 7, '#3b7fb5', -1)
            + stroke('M29 43l14 3M71 43l-14 3', '#a83c1c', 5))
            + path('M46 56q4-4 8 0l2 7q-6 4-12 0z', '#ee9a74', 2.5)
            + path('M14 42Q20 6 50 4q30 2 36 38-36-12-72 0z', '#b9b4a6') + shade('M66 8q16 8 20 34-8-3-16-4 4-16-4-30z')
            + path('M12 40q38-14 76 0l1 8q-39-14-78 0z', '#8f8a7d') + shine('M26 28q4-12 14-17-6 9-7 17z', 0.4)
            + path('M50 12l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z', '#f5c234', 2.5)],
        ['Robot', '#8a6212',
            part('torso', path('M18 104q0-18 14-20h36q14 2 14 20z', '#3b8f96') + oval(50, 96, 7, 7, '#ff6a4d') + shine('M46 92q3-3 6-2-3 2-4 5z', 0.7)
            + path('M42 78h16v9H42z', '#5a6472'))
            + stroke('M50 20V8', EDGE, 6) + stroke('M50 20V8', '#9aa7b5', 2.5) + oval(50, 7, 5.5, 5.5, '#ff6a4d') + shine('M47 5q2-2 4-1-2 1-2 3z', 0.8)
            + path('M10 40h10v24H10q-4 0-4-5V45q0-5 4-5zM90 40H80v24h10q4 0 4-5V45q0-5-4-5z', '#f2a93b')
            + path('M26 18h48q10 0 10 10v42q0 10-10 10H26q-10 0-10-10V28q0-10 10-10z', '#4fb3b8')
            + shade('M74 18q10 0 10 10v42q0 10-10 10H26q-7 0-9-6h50q9 0 9-9V19z') + shine('M24 22h22l-4 4H26q-4 0-4 4v10l-3 4V28q0-6 5-6z', 0.55)
            + path('M30 30h40q6 0 6 6v26q0 6-6 6H30q-6 0-6-6V36q0-6 6-6z', '#142b3a')
            + stroke('M27 38h46M27 45h46M27 52h46M27 59h46', '#1d4055', 1.5)
            + part('eyes', path('M34 40h9v11h-9zM57 40h9v11h-9z', '#7ff5e0', 0) + path('M36 42h3v4h-3zM59 42h3v4h-3z', '#fff', 0))
            + part('mouth', stroke('M36 58l5 4 5-4 4 4 5-4 5 4 5-4', '#7ff5e0', 3))
            + part('eyes', stroke('M31 36l12 2M69 36l-12 2', '#7ff5e0', 3)) + shine('M58 31h10l-14 36H44z', 0.12)
            + oval(21, 24, 1.8, 1.8, '#1d6a70', 0) + oval(79, 24, 1.8, 1.8, '#1d6a70', 0) + oval(21, 74, 1.8, 1.8, '#1d6a70', 0) + oval(79, 74, 1.8, 1.8, '#1d6a70', 0)
            + path('M64 72l8-3 5 6-8 3z', '#f7e3a1', 2)],
        ['Owl wizard', '#7b4a86',
            part('torso', path('M12 104q2-22 20-26h36q18 4 20 26z', '#3f4fa8') + path('M40 82l10 12 10-12-4 22H44z', '#f0cf6a', 2.5))
            + path('M20 40q-6 32 8 42 10 7 22 7t22-7q14-10 8-42z', '#9a6a43') + shade('M80 42q6 30-8 40-10 7-22 7 20-8 22-46z')
            + path('M28 66q2 18 22 20 20-2 22-20-10 8-22 6-12 2-22-6z', '#ecd3a4', 2.5)
            + stroke('M38 77l3 3 3-3M47 79l3 3 3-3M56 77l3 3 3-3', '#b98d57', 2)
            + oval(35, 55, 15, 15, '#ecd3a4') + oval(65, 55, 15, 15, '#ecd3a4')
            + part('eyes', eye(36, 55, 10, '#f5a623', 1) + eye(64, 55, 10, '#f5a623', -1))
            + stroke('M20 55a15 15 0 0 1 30 0a15 15 0 0 1-30 0M50 55a15 15 0 0 1 30 0a15 15 0 0 1-30 0', '#f0cf6a', 2)
            + part('mouth', path('M50 60l6 6-6 11-6-11z', '#f2952e') + shine('M49 63l-3 3 3 5z', 0.6))
            + path('M22 40q2-6 10-8L58 0q6-4 12 2 8 8 14 6-6 8-12 6l6 26z', '#4a5cc4') + shade('M60 2q6-4 10 0 8 8 14 6-6 8-12 6l6 26H62q6-20-2-38z')
            + path('M10 42q40-18 80 0 2 5-2 6-38-15-76 0-4-1-2-6z', '#33408f')
            + path('M50 14l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z', '#f5d14b', 2) + oval(64, 26, 2.5, 2.5, '#f5d14b', 0) + oval(40, 30, 2, 2, '#f5d14b', 0) + oval(64, 10, 1.8, 1.8, '#f5d14b', 0)],
        ['Ninja fox', '#1f7078',
            part('torso', path('M14 104q2-20 22-22h28q20 2 22 22z', '#2c2f45') + path('M32 84l18 14 18-14-6 20H38z', '#d8413c', 2.5))
            + path('M80 34l18-8-5 11 6 8-17-2z', '#d8413c', 2.5)
            + path('M18 48Q8 20 14 4q18 6 26 22zM82 48Q92 20 86 4 68 10 60 26z', '#ee7a2c') + path('M21 34q-4-12-3-20 8 5 13 13zM79 34q4-12 3-20-8 5-13 13z', '#3a2530', 2)
            + path('M14 52q2-30 36-30t36 30q0 12-14 24-10 14-22 14T28 76Q14 64 14 52z', '#f58a35') + shade('M72 30q14 8 14 22 0 12-14 24-10 14-22 14 24-18 22-60z', 0.16)
            + path('M14 54q12 2 20 10 6 8 16 8t16-8q8-8 20-10-2 12-14 23-10 13-22 13T28 77Q16 66 14 54z', '#fff3e0', 2.5)
            + path('M22 67q12 4 18 1 10 5 20 0 6 3 18-1-4 8-10 13-8 11-18 11T32 80q-6-5-10-13z', '#2c2f45', 2.5) + stroke('M34 76q16 7 32 0M38 83q12 5 24 0', '#474b6b', 2)
            + part('mouth', '')
            + part('eyes', eye(35, 52, 8, '#3fae5a', 1.5, path('M25 46q10-4 20 5l1-7q-10-8-21-4z', '#f58a35', 0) + stroke('M25 45q11-2 20 6', EDGE, 4))
            + eye(65, 52, 8, '#3fae5a', -1.5, path('M75 46q-10-4-20 5l-1-7q10-8 21-4z', '#f58a35', 0) + stroke('M75 45q-11-2-20 6', EDGE, 4)))
            + path('M15 40q35-20 70 0l-1-9q-34-19-68 0z', '#d8413c', 2.5) + path('M36 25q14-4 28 0v11q-14-4-28 0z', '#b9c4cc', 2.5) + stroke('M44 30l4-2 4 4 4-3', '#5a6472', 2) + shine('M38 26l7-1-3 9-4 1z', 0.6)
            + path('M45 62h10l-5 6z', EDGE, 2) + stroke('M68 58l6 9M74 58l-5 6', '#c2562f', 2)],
        ['Space frog', '#a3456b',
            part('torso', path('M10 104q2-20 22-23h36q20 3 22 23z', '#e8edf2') + path('M34 84h32v16H34z', '#5b6b80', 2.5) + oval(42, 92, 3, 3, '#ff6a4d', 1.5) + oval(51, 92, 3, 3, '#f5c234', 1.5) + stroke('M58 90h5M58 95h5', '#8df0c8', 2))
            + oval(50, 46, 43, 42, '#dff3fb') + shade('M86 26q16 40-22 60-14 4-26 0 40-10 48-60z', 0.13)
            + path('M18 58q0-20 14-24h36q14 4 14 24 0 24-32 24T18 58z', '#5fbf4a') + shade('M76 40q6 6 6 18 0 24-32 24 30-8 26-42z', 0.18)
            + oval(32, 32, 14, 14, '#5fbf4a') + oval(68, 32, 14, 14, '#5fbf4a') + path('M30 45h40v8H30z', '#5fbf4a', 0)
            + part('eyes', eye(33, 32, 9.5, '#e89a1c', 1.5) + eye(67, 32, 9.5, '#e89a1c', -1.5))
            + part('mouth', path('M27 62q23 9 46 0-3 15-23 15T27 62z', '#7a1f3a') + path('M38 73q10-9 24 0-10 5-24 0z', '#f0708a', 0) + path('M27 62q23 9 46 0l-1 4q-22 7-44 0z', '#fff', 2))
            + oval(46, 54, 1.6, 1.6, EDGE, 0) + oval(54, 54, 1.6, 1.6, EDGE, 0) + oval(24, 58, 3, 2.5, '#3f9a35', 0) + oval(77, 57, 3, 2.5, '#3f9a35', 0) + oval(71, 50, 2, 2, '#3f9a35', 0)
            + stroke('M50 4a43 42 0 1 0 .1 0z', '#ffffff', 3) + stroke('M50 2a45 44 0 1 0 .1 0z', EDGE, 2.5)
            + shine('M14 40q4-22 24-29 4 2 0 5-14 7-18 25-3 4-6-1z', 0.85) + shine('M80 66q-4 8-10 12-3-1-1-4 5-4 7-9 3-2 4 1z', 0.7)],
        ['Chef octopus', '#55606e',
            part('torso', path('M2 90q8-14 18-4 6 6 14 0l2 16H4zM98 90q-8-14-18-4-6 6-14 0l-2 16h32z', '#e0628f') + oval(14, 94, 3, 3, '#ffd0de', 1.5) + oval(86, 94, 3, 3, '#ffd0de', 1.5)
            + path('M26 104q0-16 12-18h24q12 2 12 18z', '#fbfbf6') + path('M36 84q14 8 28 0l-4 9-10-3-10 3z', '#d8413c', 2.5))
            + path('M16 56q0-30 34-30t34 30q0 34-34 34T16 56z', '#f27ba6') + shade('M76 38q8 8 8 18 0 34-34 34 34-14 26-52z', 0.17) + oval(25, 70, 3.5, 3, '#d9527f', 0) + oval(76, 71, 3, 2.5, '#d9527f', 0) + oval(22, 60, 2, 2, '#d9527f', 0)
            + part('eyes', eye(36, 54, 9.5, '#6a48b5', 1.5) + eye(64, 54, 9.5, '#6a48b5', -1.5)
            + stroke('M25 40q8-6 18-1M75 40q-8-6-18-1', '#8f2f56', 4.5))
            + part('mouth', path('M42 76q8 6 16 0-1 8-8 8t-8-8z', '#7a1f3a', 2.5))
            + path('M50 68q-6-5-13 0-7 5-13-1 1 12 13 11 9 0 13-6 4 6 13 6 12 1 13-11-6 6-13 1-7-5-13 0z', '#4a2a22', 2.5) + stroke('M32 73q6 2 11-2M68 73q-6 2-11-2', '#7a4a3a', 2)
            + path('M24 32q-14-2-12-14Q14 6 28 8q6-10 22-8 16-2 22 8 14-2 16 10 2 12-12 14l-1 8q-25-9-50 0z', '#fdfdf8') + shade('M72 8q14-2 16 10 2 12-12 14l-1 8-9-2q14-12 6-30z', 0.12) + stroke('M36 16q1 8 4 12M64 16q-1 8-4 12M50 14v13', '#cfcabb', 2.5)
            + path('M25 32q25-9 50 0v9q-25-9-50 0z', '#e9e5d8', 2.5)],
        ['Racer', '#5b54a8',
            part('torso', path('M14 104q2-18 22-21h28q20 3 22 21z', '#e0483e') + path('M44 83h12v21H44z', '#fff', 2) + path('M44 86h6v6h-6zM50 92h6v6h-6zM44 98h6v6h-6z', EDGE, 0))
            + path('M10 54Q8 10 50 8t40 46q0 26-14 34H24Q10 80 10 54z', '#f7b92e') + shade('M70 14q20 10 20 40 0 26-14 34H62q22-30 8-74z', 0.18)
            + path('M43 9q7-1 14 0l2 20H41z', '#fff', 2) + path('M43 9h7v7h-7.500zM50 16h8v7h-8zM42 23h8v6h-8.500z', EDGE, 0)
            + path('M22 58q0-18 28-18t28 18q0 30-28 30T22 58z', '#c98a5e') + shade('M72 46q6 4 6 12 0 30-28 30 26-10 22-42z', 0.16)
            + path('M22 58q2-14 14-17-2 8-10 12zM78 58q-2-14-14-17 2 8 10 12z', '#4a2a4f', 2)
            + part('eyes', eye(38, 60, 7.5, '#8a4a1c', 1) + eye(62, 60, 7.5, '#8a4a1c', -1) + stroke('M28 55l-4-3M72 55l4-3M30 49l12 1M70 49l-12 1', EDGE, 3))
            + oval(30, 70, 1.4, 1.4, '#8f5430', 0) + oval(34, 73, 1.4, 1.4, '#8f5430', 0) + oval(70, 70, 1.4, 1.4, '#8f5430', 0) + oval(66, 73, 1.4, 1.4, '#8f5430', 0)
            + path('M60 76l10-7 4 5-10 7z', '#f7e3c4', 2) + stroke('M66 73l3 4', '#c9a878', 2) + stroke('M48 68q2 2 4 0', '#8f5430', 2.5)
            + part('mouth', oval(47, 79, 8, 7.5, '#ff7fb0') + shine('M42 77q2-4 5-4-3 2-3 5z', 0.85))
            + path('M12 34q38-14 76 0l-1 9q-37-13-74 0z', '#3b3f55', 2.5) + path('M20 24q15-9 28 0l1 13q-14 8-28 3zM80 24q-15-9-28 0l-1 13q14 8 28 3z', '#3b3f55') + path('M25 27q11-6 19 0v7q-9 5-19 1zM75 27q-11-6-19 0v7q9 5 19 1z', '#6fe0f0', 2) + shine('M28 27q6-3 9-1l-6 9h-4zM61 26q5-3 8-1l-6 10-4-1z', 0.75)],
        ['Hacker cat', '#7a5a42',
            path('M12 104q2-20 24-22h28q22 2 24 22z', '#2f3a4d') + stroke('M38 84l-3 14M62 84l3 14', '#7ff5e0', 3)
            + path('M18 44Q12 18 18 6q16 6 24 20zM82 44Q88 18 82 6 66 12 58 26z', '#8d93a8') + path('M23 32q-3-10-1-17 8 4 12 11zM77 32q3-10 1-17-8 4-12 11z', '#f2a0b5', 2)
            + path('M16 54q0-32 34-32t34 32q0 34-34 34T16 54z', '#a9afc4') + shade('M76 34q8 8 8 20 0 34-34 34 32-14 26-54z', 0.18)
            + stroke('M42 25l2 9M50 23v11M58 25l-2 9', '#6c7288', 4)
            + path('M32 70q0-9 18-9t18 9q0 16-18 16T32 70z', '#eef0f6', 2.5) + path('M45 63h10l-5 6z', '#f2788f', 2) + stroke('M50 69v4q-5 5-9 1M50 73q5 5 9 1', EDGE, 2.5) + path('M55 76l2 5 2-6z', '#fff', 1.5)
            + stroke('M30 70l-16-3M30 75l-15 3M70 70l16-3M70 75l15 3', EDGE, 2)
            + path('M18 42q32-9 64 0l-2 14q-4 6-13 6-10 0-14-7h-6q-4 7-14 7-9 0-13-6z', '#1f2638') + path('M23 45q12-4 23-3l-1 9q-4 7-12 7-7 0-9-5zM77 45q-12-4-23-3l1 9q4 7 12 7 7 0 9-5z', '#2be0d0', 2)
            + stroke('M29 50h6M31 54h7M62 50h7M62 54h4', '#0c6f6a', 2) + shine('M27 45l8-2-7 11-3-2zM60 43h7l-8 12-2-4z', 0.6)
            + stroke('M14 52Q10 10 50 10t36 42', EDGE, 8) + stroke('M14 52Q10 10 50 10t36 42', '#ff6a4d', 4) + path('M8 46h9q4 0 4 5v13q0 5-4 5H8q-5 0-5-6V52q0-6 5-6zM92 46h-9q-4 0-4 5v13q0 5 4 5h9q5 0 5-6V52q0-6-5-6z', '#ff6a4d') + shine('M8 49h5v5q-6 2-7 8v-9q0-4 2-4z', 0.5)],
        ['Shield maiden', '#9c5210',
            part('torso', path('M10 104q2-20 24-23h32q22 3 24 23z', '#7f8b99') + path('M12 98q4-16 22-17l-2 12q-12 0-20 5zM88 98q-4-16-22-17l2 12q12 0 20 5z', '#e8dcc4', 2.5))
            + path('M18 28Q-2 22 2 0q10 14 24 14zM82 28Q102 22 98 0 88 14 74 14z', '#f7ecd2') + shade('M4 8q8 10 18 10l-2 9Q4 22 4 8zM96 8q-8 10-18 10l2 9Q96 22 96 8z', 0.14)
            + path('M18 44q-8 26-2 50 10 6 16 0 2-26-2-46zM82 44q8 26 2 50-10 6-16 0-2-26 2-46z', '#f5cf55') + stroke('M17 58l13 5M15 69l15 5M83 58l-13 5M85 69l-15 5', '#c08a1e', 3) + path('M14 80q8 5 18 1v7q-9 4-18 0zM86 80q-8 5-18 1v7q9 4 18 0z', '#d8413c', 2.5)
            + path('M24 46q0-16 26-16t26 16v14q-2 28-26 28T24 60z', '#f8d0ae') + shade('M70 40q6 2 6 20-2 28-26 28 24-12 20-48z', 0.13)
            + path('M26 57q8 1 16 8l-3 7q-8-5-13-6zM74 57q-8 1-16 8l3 7q8-5 13-6z', '#3b9bd9', 0)
            + part('eyes', eye(38, 56, 8, '#2f8f5b', 1) + eye(62, 56, 8, '#2f8f5b', -1) + stroke('M27 47l16 3M73 47l-16 3', '#b57f16', 4.5))
            + stroke('M47 67q3 2 6 0', '#c98a5e', 2.5) + part('mouth', path('M40 74q10 3 20-1-1 10-10 10-8 0-10-9z', '#7a1f1f', 2.5) + path('M42 75q9 2 16-1l-1 4q-7 2-14 0z', '#fff', 0))
            + path('M18 42Q18 8 50 8t32 34q-32-12-64 0z', '#aab6c2') + shade('M66 12q16 8 16 30-6-2-13-4 3-14-3-26z', 0.2) + shine('M26 32q2-12 12-17-4 8-4 15z', 0.65)
            + path('M45 9h10l2 28 -7 14-7-14z', '#e0a92e', 2.5) + path('M16 40q34-14 68 0l1 8q-35-14-70 0z', '#e0a92e', 2.5) + oval(28, 41, 2, 2, EDGE, 0) + oval(72, 41, 2, 2, EDGE, 0) + oval(50, 20, 3.5, 3.5, '#d8413c', 2)],
        ['Hockey moose', '#4f6a24',
            part('torso', path('M8 104q2-20 24-23h36q22 3 24 23z', '#2f62b0') + path('M34 82l16 13 16-13 4 7-20 14-20-14z', '#fff', 2.5) + stroke('M12 96q4-6 10-8M88 96q-4-6-10-8', '#fff', 3))
            + path('M26 30Q14 32 6 24q-6-8-2-20 5 2 7 8 0-8 4-11 5 4 5 11 2-6 6-7 4 6 2 14zM74 30q12 2 20-6 6-8 2-20-5 2-7 8 0-8-4-11-5 4-5 11-2-6-6-7-4 6-2 14z', '#d9b37a')
            + path('M22 46Q8 42 4 50q8 10 20 8zM78 46q14-4 18 4-8 10-20 8z', '#7d5233')
            + path('M22 46q0-20 28-20t28 20q0 10-4 18 4 6 4 12 0 15-28 15T22 76q0-6 4-12-4-8-4-18z', '#97663f') + shade('M74 34q4 5 4 12 0 10-4 18 4 6 4 12 0 15-28 15 26-8 20-26 6-14 4-31z', 0.17)
            + path('M25 74q0-13 25-13t25 13q0 17-25 17T25 74z', '#c99a6b', 2.5) + oval(40, 69, 3.5, 2.8, EDGE, 0) + oval(60, 69, 3.5, 2.8, EDGE, 0)
            + part('mouth', path('M36 77q14 5 28 0-2 10-14 10t-14-10z', '#6a1f1f', 2.5) + path('M41 78.500h7v5h-7zM55 78.500l6-1-1 4h-5z', '#fff', 1.5))
            + part('eyes', eye(38, 51, 8, '#5a3419', 1.5) + eye(62, 51, 8, '#5a3419', -1.5) + stroke('M28 43q8-4 15 1M72 43q-8-4-15 1', '#4a2a18', 4.5))
            + path('M22 40Q20 8 50 8t28 32l-6 1q-22-9-44 0z', '#d8413c') + shade('M66 13q14 8 12 27l-6 1-8-3q6-12 2-25z', 0.2) + shine('M29 28q3-9 11-13-4 7-4 13z', 0.55)
            + path('M46 8h8v29h-8z', '#fff', 2) + oval(36, 21, 1.8, 3, '#8c1f1c', 0) + oval(64, 21, 1.8, 3, '#8c1f1c', 0)
            + stroke('M23 40v20q2 5 7 5M77 40v20q-2 5-7 5', '#2b2b35', 2.5) + path('M28 62l8-5 4 6-8 5z', '#f7e3c4', 2)],
    ];

    // ── Moods ──────────────────────────────────────────────────────────────
    // Every hero has poses. Win and lose show the whole body, for the podium;
    // lead, right, wrong and excited are icons for during the game. The
    // movement is CSS (tietovisa.css); the drawing already holds the pose.
    const WHOLE = ['win', 'lose'];
    /** Parts are matched as text, so none of them may hold another group. */
    const TORSO = /<g class="m-torso">.*?<\/g>/;
    const SAD = ['lose', 'wrong'];
    const star = (x, y) => path(`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`, '#ffd95a', 1.5);
    const drop = (x, y) => path(`M${x} ${y}q6 9 0 12-6-3 0-12z`, '#7fd4ff', 2);
    const puff = (x, y, r) => oval(x, y, r, r * 0.8, '#d9d4c9', 2);
    const bit = (x, y, colour, turn) => `<rect x="${x}" y="${y}" width="5" height="8" rx="1.5" fill="${colour}" transform="rotate(${turn} ${x} ${y})"/>`;

    /** Where each hero's face is, in portrait units: eye centres, eye height
        and size, mouth. `ink` draws closed and crossed eyes, `lips` a closed mouth. */
    const FACE = [
        { l: 39, r: 61, y: 52, s: 7, mx: 50, my: 75 },
        { l: 38.5, r: 61.5, y: 45.5, s: 6, mx: 50, my: 59, ink: '#7ff5e0', lips: '#7ff5e0' },
        { l: 36, r: 64, y: 55, s: 9, mx: 50, my: 66, beak: true },
        { l: 35, r: 65, y: 52, s: 7, mx: 50, my: 73, lips: '#fff3e0' },
        { l: 33, r: 67, y: 32, s: 9, mx: 50, my: 68 },
        { l: 36, r: 64, y: 54, s: 9, mx: 50, my: 79 },
        { l: 38, r: 62, y: 60, s: 7, mx: 50, my: 78 },
        { l: 36, r: 64, y: 55, s: 8.5, mx: 50, my: 75 },
        { l: 38, r: 62, y: 56, s: 7, mx: 50, my: 76 },
        { l: 38, r: 62, y: 51, s: 7, mx: 50, my: 80 },
    ];
    const CAT = 7, ROBOT = 1;

    function eyesFor(mood, f, iris) {
        const ink = f.ink ?? EDGE, { l, r, y, s } = f;
        const both = draw => draw(l, 1) + draw(r, -1);
        if (mood === 'win' || mood === 'lead' || mood === 'right') {
            return both(x => stroke(`M${x - s} ${y + 2}q${s} -${s * 1.5} ${s * 2} 0`, ink, 4.5) + oval(x - f.s * 0.6, y + s + 2, 5, 3, '#f2788f', 0));
        }
        if (mood === 'wrong') return both(x => stroke(`M${x - s} ${y - s}l${s * 2} ${s * 2}M${x + s} ${y - s}l-${s * 2} ${s * 2}`, ink, 4.5));
        if (mood === 'excited') {
            return both(x => oval(x, y, s * 1.25, s * 1.35, '#fff', 3) + oval(x, y + 1, s * 0.9, s, iris, 0) + oval(x, y + 1, s * 0.55, s * 0.65, EDGE, 0)
                + oval(x - s * 0.35, y - s * 0.35, s * 0.35, s * 0.35, '#fff', 0) + oval(x + s * 0.35, y + s * 0.5, s * 0.18, s * 0.18, '#fff', 0));
        }
        return both((x, side) => eye(x, y, s, iris) + stroke(`M${x - side * s} ${y - s - 1}l${side * s * 2} -6`, ink, 3.5));
    }

    function mouthFor(mood, f) {
        const { mx: x, my: y } = f;
        const sad = SAD.includes(mood);
        if (f.beak) {
            return sad ? path(`M${x} ${y - 5}l6 9-6 3-6-3z`, '#f2952e')
                : path(`M${x - 5} ${y + 4}l5 11 5-11z`, '#c2661c', 2.5) + path(`M${x} ${y - 8}l8 7-8 5-8-5z`, '#f2952e');
        }
        if (mood === 'lose') return stroke(`M${x - 9} ${y + 5}q9-10 18 0`, f.lips ?? EDGE, 3.5);
        if (mood === 'wrong') return stroke(`M${x - 10} ${y + 2}q3-5 7 0t7 0 7 0`, f.lips ?? EDGE, 3);
        return path(`M${x - 11} ${y - 3}q11 3 22 0-1 13-11 13t-11-13z`, '#7a1f3a', 2.5) + path(`M${x - 5} ${y + 6}q5-4 10 0-5 4-10 0z`, '#f0708a', 0);
    }

    function extrasFor(mood, f) {
        if (mood === 'win') return part('stars', star(12, 24) + star(88, 20) + star(92, 78));
        if (mood === 'right') return part('stars', star(10, 24) + star(90, 24) + star(88, 80) + star(12, 80));
        if (mood === 'excited') return part('stars', star(10, 22) + star(90, 22));
        if (mood === 'lead') return part('crown', path('M34 20l-3-18 11 9 8-11 8 11 11-9-3 18z', '#f5c234', 2.5)) + part('stars', star(10, 30) + star(90, 30));
        return part('tear', mood === 'lose' ? drop(f.l - 5, f.y + 7) : drop(82, 26));
    }

    // The Hacker cat has a drawing of its own for moods: ears that move and
    // goggles pushed up, off the eyes.
    const FUR = '#a9afc4';
    function catHead(mood) {
        const f = FACE[CAT];
        const ears = part('ear-l', path('M18 44Q12 18 18 6q16 6 24 20z', '#8d93a8') + path('M23 32q-3-10-1-17 8 4 12 11z', '#f2a0b5', 2))
            + part('ear-r', path('M82 44Q88 18 82 6 66 12 58 26z', '#8d93a8') + path('M77 32q3-10 1-17-8 4-12 11z', '#f2a0b5', 2));
        const face = path('M16 54q0-32 34-32t34 32q0 34-34 34T16 54z', FUR) + shade('M76 34q8 8 8 20 0 34-34 34 32-14 26-54z', 0.18)
            + stroke('M42 25l2 9M50 23v11M58 25l-2 9', '#6c7288', 4)
            + path('M32 70q0-9 18-9t18 9q0 16-18 16T32 70z', '#eef0f6', 2.5) + path('M45 63h10l-5 6z', '#f2788f', 2)
            + stroke('M30 70l-16-3M30 75l-15 3M70 70l16-3M70 75l15 3', EDGE, 2);
        const visor = path('M18 42q32-9 64 0l-2 14q-4 6-13 6-10 0-14-7h-6q-4 7-14 7-9 0-13-6z', '#1f2638')
            + path('M23 45q12-4 23-3l-1 9q-4 7-12 7-7 0-9-5zM77 45q-12-4-23-3l1 9q4 7 12 7 7 0 9-5z', '#2be0d0', 2)
            + shine('M27 45l8-2-7 11-3-2zM60 43h7l-8 12-2-4z', 0.6);
        const phones = stroke('M14 52Q10 10 50 10t36 42', EDGE, 8) + stroke('M14 52Q10 10 50 10t36 42', '#ff6a4d', 4)
            + path('M8 46h9q4 0 4 5v13q0 5-4 5H8q-5 0-5-6V52q0-6 5-6zM92 46h-9q-4 0-4 5v13q0 5 4 5h9q5 0 5-6V52q0-6-5-6z', '#ff6a4d');
        const tilt = SAD.includes(mood) ? 'translate(-2 -17) rotate(-9 50 50)' : 'translate(0 -17)';
        return ears + face + eyesFor(mood, f, '#3b7fb5') + mouthFor(mood, f) + `<g transform="${tilt}">${part('visor', visor)}</g>` + phones + extrasFor(mood, f);
    }

    /** A hero's portrait with the mood's eyes and mouth in place of its own. */
    function moodyArt(i, mood) {
        if (i === CAT) return catHead(mood);
        const f = FACE[i];
        const art = HEROES[i][2];
        const eyes = eyesFor(mood, f, i === ROBOT ? '#2be0d0' : '#3b7fb5');
        const swap = (svg, name, next) => svg.replace(new RegExp(`<g class="m-${name}">.*?</g>`, 'g'), () => {
            const put = next;
            next = '';
            return put;
        });
        return swap(swap(art, 'eyes', eyes), 'mouth', mouthFor(mood, f)) + extrasFor(mood, f);
    }

    /** An icon's drawing, its head grouped so that a mood can shake it. */
    function iconArt(i, mood) {
        const art = moodyArt(i, mood);
        const torso = art.match(TORSO)?.[0] ?? '';
        return torso + part('head', art.replace(TORSO, ''));
    }

    // ── Whole bodies ───────────────────────────────────────────────────────
    /** `suit` clothes, `hand` paws, `legs`, `shoe`, and what is on the chest. */
    const BODY = [
        { suit: '#f3ece0', hand: '#f4b38c', legs: '#f4b38c', shoe: '#8f3216', chest: stroke('M38 76l6 28M62 76l-6 28', '#c9bda6', 4) + path('M30 100h40v10H30z', '#3f5f9e', 2) },
        { suit: '#3b8f96', hand: '#f2a93b', legs: '#5a6472', shoe: '#4fb3b8', chest: oval(50, 92, 8, 8, '#ff6a4d') + stroke('M40 106h20', '#7ff5e0', 3) },
        { suit: '#3f4fa8', hand: '#9a6a43', legs: '#f2952e', shoe: '#f2952e', chest: path('M40 70l10 16 10-16-4 40H44z', '#f0cf6a', 2.5) },
        { suit: '#2c2f45', hand: '#fff3e0', legs: '#2c2f45', shoe: '#d8413c', chest: path('M32 78l18 14 18-14-4 10-14 9-14-9z', '#d8413c', 2) + path('M30 98h40v8H30z', '#d8413c', 2), tail: ['#ee7a2c', '#fff3e0'] },
        { suit: '#e8edf2', hand: '#5fbf4a', legs: '#e8edf2', shoe: '#5b6b80', chest: path('M36 86h28v18H36z', '#5b6b80', 2.5) + oval(43, 95, 3, 3, '#ff6a4d', 1.5) + oval(54, 95, 3, 3, '#f5c234', 1.5) },
        { suit: '#fbfbf6', hand: '#f27ba6', legs: '#f27ba6', shoe: '#e0628f', chest: path('M38 72q12 10 24 0l-4 11-8-3-8 3z', '#d8413c', 2) + oval(44, 92, 2, 2, EDGE, 0) + oval(44, 102, 2, 2, EDGE, 0) + oval(56, 92, 2, 2, EDGE, 0) + oval(56, 102, 2, 2, EDGE, 0) },
        { suit: '#e0483e', hand: '#3b3f55', legs: '#e0483e', shoe: '#3b3f55', chest: path('M44 72h12v38H44z', '#fff', 2) + path('M44 76h6v6h-6zM50 84h6v6h-6zM44 92h6v6h-6zM50 100h6v6h-6z', EDGE, 0) },
        { suit: '#2f3a4d', hand: FUR, legs: '#3b4257', shoe: '#ff6a4d', chest: stroke('M44 74l-2 16M56 74l2 16', '#7ff5e0', 3) + path('M36 94h28l4 12H32z', '#263043', 2), tail: ['#8d93a8', '#8d93a8'] },
        { suit: '#7f8b99', hand: '#f8d0ae', legs: '#5b4a3a', shoe: '#c08a1e', chest: path('M30 98h40v8H30z', '#e0a92e', 2) + oval(50, 86, 7, 7, '#e0a92e', 2) },
        { suit: '#2f62b0', hand: '#97663f', legs: '#243b66', shoe: '#2b2b35', chest: path('M34 76l16 12 16-12 2 7-18 13-18-13z', '#fff', 2) + path('M29 102h42v6H29z', '#fff', 0) },
    ];

    /** An arm from the shoulder to a paw, outlined like the rest. */
    const arm = (b, d, x, y) => stroke(d, EDGE, 15) + stroke(d, b.suit, 10) + oval(x, y, 7.5, 7.5, b.hand)
        + stroke(`M${x - 2.5} ${y - 4}v4M${x + 2.5} ${y - 4}v4`, EDGE, 1.5);
    const leg = (b, x) => path(`M${x - 7} 106h14v22h-14z`, b.legs) + path(`M${x - 10} 134q0-10 10-10t10 10z`, b.shoe) + stroke(`M${x - 8} 134h16`, '#fff', 2);

    /** Everything in one dark colour: a hero after lightning has struck. */
    const soot = art => art.replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${EDGE}"`).replace(/ class="[^"]*"/g, '');

    /** Props around the winner: paper that bursts out and dust under the feet. */
    const party = () => part('burst', [[14, 30, '#ff6a4d', -35], [84, 26, '#2be0d0', 30], [4, 66, '#ffd95a', -70], [94, 64, '#f2a0b5', 70],
        [26, 6, '#7bd66f', -15], [70, 4, '#ffd95a', 20], [10, 104, '#2be0d0', -100], [88, 106, '#ff6a4d', 100]].map(p => bit(...p)).join('')
        + star(2, 40) + star(98, 38)) + part('dust', puff(18, 132, 9) + puff(82, 132, 9) + puff(7, 134, 5) + puff(93, 134, 5));
    /** Props around the loser: a private rain cloud and what comes out of it. */
    const weather = () => part('cloud', part('rain', [28, 42, 58, 72].map((x, i) => drop(x, i % 2 ? 2 : -4)).join(''))
        + path('M24 0q-14 0-13-11 2-9 12-7 1-14 16-13 9 0 13 7 14-8 20 5 14-2 15 9 0 11-14 10z', '#7d8597'))
        + part('bolt', path('M54 -2L38 24h10l-8 24 24-33H52l10-17z', '#ffe14d', 2.5));

    /** The whole hero, 100 × 140, standing on y = 134 with no backdrop. */
    function wholeBody(i, mood) {
        const b = BODY[i], f = FACE[i];
        const won = mood === 'win';
        const tailLine = won ? 'M64 108q30 4 28-22-1-12 6-16' : 'M62 112q14 22 34 20';
        const tail = b.tail ? part('tail', stroke(tailLine, EDGE, 13) + stroke(tailLine, b.tail[0], 8)
            + (b.tail[1] !== b.tail[0] ? oval(won ? 98 : 96, won ? 70 : 132, 5, 5, b.tail[1], 2) : '')) : '';
        const arms = won
            ? part('arm-l', arm(b, 'M32 76Q14 70 11 48', 11, 45)) + part('arm-r', arm(b, 'M68 76q18-6 21-28', 89, 45))
            : part('arm-l', arm(b, 'M32 76q-12 10-11 32', 21, 110)) + part('arm-r', arm(b, 'M68 76q12 10 11 32', 79, 110));
        const torso = path('M28 110q-4-42 22-42t22 42q-22 8-44 0z', b.suit) + b.chest;
        const small = art => `<g transform="translate(12.5 0) scale(.75)">${art}</g>`;
        const limbs = tail + part('legs', leg(b, 38) + leg(b, 62)) + part('body', torso) + arms;
        // The portrait without its own shoulders is the head.
        const head = part('head', moodyArt(i, mood).replace(TORSO, ''));
        // The cat has goggles; the others get shades from above.
        const shades = i === CAT ? '' : part('shades', path(`M${f.l - 13} ${f.y - 7}h${f.r - f.l + 26}v5q-2 12-13 12t-12-11h-${f.r - f.l - 24 > 0 ? f.r - f.l - 24 : 2}q-1 11-12 11t-13-12z`, '#1f2638', 2.5)
            + shine(`M${f.l - 8} ${f.y - 4}h6l-6 9h-3zM${f.r - 3} ${f.y - 4}h6l-6 9h-3z`, 0.6));
        const cat = limbs + small(head + (won ? shades + part('crown', path('M32 14l-4-24 13 11 9-15 9 15 13-11-4 24z', '#f5c234', 2.5)) : ''));
        const ex = x => 12.5 + x * 0.75, ey = f.y * 0.75;
        const zapped = () => part('soot', soot(limbs + small(head))
            + [f.l, f.r].map((x, n) => oval(ex(x), ey, 6, 7, '#fff', 0) + oval(ex(x) + (n ? -1 : 1), ey + 1, 1.8, 1.8, EDGE, 0)).join('')
            + path(`M${ex(f.mx) - 7} ${f.my * 0.75}h15l-2 5h-11z`, '#fff', 0) + stroke('M28 10l-8-9M50 3V-9M72 10l8-9M14 40L3 36M86 40l11-4', EDGE, 3));
        return part('shadow', oval(50, 135, 28, 4, 'rgba(29,26,43,0.18)', 0))
            + (won ? party() : '')
            + part('all', part('flip', cat) + (won ? '' : zapped()))
            + (won ? '' : weather() + part('smoke', puff(34, 22, 10) + puff(64, 14, 12) + puff(50, 2, 8)));
    }

    /** @returns {HTMLSpanElement} */
    function portrait(name, svg) {
        const span = document.createElement('span');
        span.className = 'avatar';
        span.setAttribute('role', 'img');
        span.setAttribute('aria-label', name);
        span.innerHTML = svg;
        return span;
    }

    root.Avatars = {
        count: WARRIORS.length,
        name: i => WARRIORS[i]?.[0] ?? WARRIORS[0][0],
        element(i) {
            const [name, colour, art] = WARRIORS[i] ?? WARRIORS[0];
            return portrait(name, `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="${colour}"/>${art}</svg>`);
        },
    };

    root.Heroes = {
        count: HEROES.length,
        /** `mood` poses the hero: 'win' and 'lose' show the whole body,
            'lead', 'right', 'wrong' and 'excited' stay icon sized. */
        element(i, mood) {
            const n = HEROES[i] ? i : 0;
            const [name, colour, art] = HEROES[n];
            const whole = WHOLE.includes(mood);
            const drawing = whole ? wholeBody(n, mood)
                : `<rect width="100" height="100" fill="${colour}"/>${RAYS}${mood ? part('all', iconArt(n, mood)) : art}`;
            const node = portrait(name, `<svg viewBox="0 0 100 ${whole ? 140 : 100}">${drawing}</svg>`);
            if (mood) node.classList.add(`mood-${mood}`);
            if (whole) node.classList.add('full');
            return node;
        },
    };
})(window);
