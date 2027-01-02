// Browser tests of the real pages, run with `npm run test:browser`.
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
    testDir: 'tests/browser',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    // About one random board in a thousand has no Finnish word to play.
    retries: 1,
    reporter: 'list',
    use: {
        ...devices['Pixel 7'],
        baseURL: `http://localhost:${PORT}`,
        launchOptions: {
            // Nothing but this computer can be reached, whatever a page tries.
            args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'],
        },
    },
    webServer: {
        command: 'node dev-server.js',
        env: { PORT: String(PORT) },
        url: `http://localhost:${PORT}/db-version`,
        // Always a fresh one: an open dev server could be running older code.
        reuseExistingServer: false,
    },
});
