import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        // tests/browser belongs to Playwright.
        include: ['tests/{client,server}/**/*.test.js'],
        environment: 'node',
        testTimeout: 10000,
        env: {
            VITEST: '1',
            SCORES_DB_PATH: ':memory:',
        },
    },
});
