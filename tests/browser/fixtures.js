// Shared by the browser tests: a guard around every page, and a finger that
// swipes words on a board.
import { test as base, expect } from '@playwright/test';
import { BOARD_NEIGHBORS } from '../../server-utils.js';

export { expect };

/** Notes every page error, and every call to a server other than the local one. */
function watch(context, problems) {
    const check = url => {
        const { protocol, hostname } = new URL(url);
        if (/^(http|ws)s?:$/.test(protocol) && hostname !== 'localhost') problems.push(`Called ${url}`);
    };
    context.on('request', request => check(request.url()));
    context.on('weberror', error => problems.push(`Page error: ${error.error().message}`));
    context.on('page', page => page.on('websocket', socket => check(socket.url())));
}

export const test = base.extend({
    problems: async ({}, use) => { // eslint-disable-line no-empty-pattern -- Playwright requires the braces
        const problems = [];
        await use(problems);
        expect(problems).toEqual([]);
    },
    context: async ({ context, problems }, use) => {
        watch(context, problems);
        await use(context);
    },
    /** A page in a second browser, for another player. */
    friend: async ({ browser, problems }, use) => {
        const context = await browser.newContext();
        watch(context, problems);
        await use(await context.newPage());
        await context.close();
    },
});

/** Tile indices that spell the word, or null if the board does not have it. */
function pathOf(word, letters) {
    const extend = path => {
        if (path.length === word.length) return path;
        const next = path.length ? BOARD_NEIGHBORS[path.at(-1)] : letters.keys();
        for (const i of next) {
            if (path.includes(i) || letters[i] !== word[path.length]) continue;
            const found = extend([...path, i]);
            if (found) return found;
        }
        return null;
    };
    return extend([]);
}

/** A Finnish word on the board the page shows now, with its tiles. */
export async function findWord(page) {
    const letters = (await page.locator('#board .tile').allTextContents()).map(l => l.trim().toLowerCase());
    const response = await page.request.post('/board-analysis', { data: { letters, lang: 'fi' } });
    const [entry] = (await response.json()).words;
    expect(entry, 'the board has a Finnish word').toBeTruthy();
    return { word: entry.word, path: pathOf(entry.word, letters) };
}

/** Draws a finger across the tiles, as a player does on a phone. */
export async function swipe(page, path) {
    const tiles = page.locator('#board .tile');
    const points = [];
    for (const i of path) {
        const box = await tiles.nth(i).boundingBox();
        points.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    const session = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [points[0]]);
    for (const point of points.slice(1)) await touch('touchMove', [point]);
    await touch('touchEnd', []);
    await session.detach();
}
