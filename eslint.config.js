// Lint rules for docs/coding-standards.md. Run with `npm run lint`.
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import globals from 'globals';

// Classic scripts loaded with <script src>. Everything else is an ES module.
const BROWSER_FILES = [
    'avatars.js', 'board-input.js', 'daily.js', 'dice-sets.browser.js', 'game-utils.browser.js', 'log.js',
    'multiplayer.js', 'script.js', 'seat.js', 'sounds.js', 'tietovisa.js', 'tietovisa-rules.js',
];

// What those scripts add to window for each other.
const PAGE_GLOBALS = {
    Avatars: 'readonly', BoardInput: 'readonly', DiceSets: 'readonly', GameUtils: 'readonly', Heroes: 'readonly',
    PlayLog: 'readonly', Seat: 'readonly', Sounds: 'readonly', TietovisaRules: 'readonly',
};

export default [
    { ignores: ['node_modules/', 'public/'] },
    js.configs.recommended,
    {
        files: ['**/*.js'],
        plugins: { '@stylistic': stylistic },
        languageOptions: { sourceType: 'module', globals: globals.node },
        rules: {
            'no-var': 'error',
            'prefer-const': ['error', { destructuring: 'all' }],
            eqeqeq: 'error',
            'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
            '@stylistic/semi': 'error',
            '@stylistic/quotes': ['error', 'single', { avoidEscape: true, allowTemplateLiterals: 'always' }],
            '@stylistic/indent': ['error', 4, { SwitchCase: 1 }],
            '@stylistic/no-tabs': 'error',
            '@stylistic/no-trailing-spaces': 'error',
        },
    },
    {
        files: BROWSER_FILES,
        languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...PAGE_GLOBALS } },
    },
    {
        files: ['script.js'],
        rules: { '@stylistic/quotes': ['error', 'double', { avoidEscape: true, allowTemplateLiterals: 'always' }] },
    },
    {
        files: ['server.js', '*-server.js', 'server-*.js', 'boggle-stats.js'],
        rules: {
            'no-restricted-syntax': ['error', {
                selector: "CallExpression[callee.property.name='json'] Property[key.name='error'] > MemberExpression[property.name='message']",
                message: 'Log the error and answer with a fixed text, so internals do not reach the browser.',
            }],
        },
    },
];
