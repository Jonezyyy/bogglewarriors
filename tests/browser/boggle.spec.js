import { test, expect, findWord, swipe } from './fixtures.js';

// The pages run on a fake clock, so a 90-second game takes a moment.
const START_MS = 5000;
const GAME_MS = 91000;

// A retry meets the results of the first try, so each run has its own player.
const newName = () => `Tester ${Math.random().toString(36).slice(2, 8)}`;

test('plays a Timed game and saves the score to the leaderboard', async ({ page }) => {
    const name = newName();
    await page.clock.install();
    await page.goto('/');
    await page.getByRole('button', { name: 'Play Classic in Finnish' }).click();
    await page.clock.runFor(START_MS);
    const { word, path } = await findWord(page);
    await swipe(page, path);
    await expect(page.locator('#foundWordsHeading')).toHaveText('Found Words: 1');
    await expect(page.locator('#foundWordsContainer')).toContainText(word);
    const score = await page.locator('#totalScore').textContent();

    await page.clock.runFor(GAME_MS);
    await page.locator('#nicknameInput').fill(name);
    await page.locator('#nicknameSubmit').click();
    await expect(page.locator('#nicknameOverlay')).toHaveAttribute('aria-hidden', 'true');

    await page.locator('#leaderboardBtn').click();
    const row = page.locator('.lb-row', { hasText: name });
    await expect(row.locator('.lb-score')).toHaveText(`${score}p`);
});

test('finishes a Daily, which cannot be played twice', async ({ page }) => {
    const name = newName();
    await page.clock.install();
    await page.goto('/daily');
    await page.locator('#nicknameInput').fill(name);
    const board = page.waitForResponse(r => r.url().includes('/daily/board?') || r.url().endsWith('/daily/board'));
    await page.locator('#nicknameSubmit').click();
    await (await board).finished();
    await page.clock.runFor(START_MS);
    const { word, path } = await findWord(page);
    await swipe(page, path);
    await expect(page.locator('#foundWordsHeading')).toContainText('1');

    await page.clock.runFor(GAME_MS);
    const me = page.locator('.player-card.is-self');
    await expect(me).toContainText(name);
    await expect(me).toContainText(word);

    await page.reload();
    await expect(page.locator('#selected-word')).toHaveText('Already played');
});

test('joins a friend\'s room by link and plays the same board', async ({ page, friend }) => {
    await page.goto('/multiplayer.html');
    await page.locator('#nicknameInput').fill('Host');
    await page.locator('#createBtn').click();
    await expect(page.locator('#roomCode')).toHaveText(/^[A-Z0-9]{5}$/);

    await friend.goto(page.url());
    await friend.locator('#nicknameInput').fill('Friend');
    await friend.locator('#joinForm button').click();
    await expect(page.locator('#lobbyPlayers')).toContainText('Friend');

    await page.locator('#readyBtn').click();
    await friend.locator('#readyBtn').click();
    await expect(page.locator('#game')).toBeVisible({ timeout: 10000 });
    await expect(friend.locator('#game')).toBeVisible();
    const letters = await page.locator('#board .tile').allTextContents();
    expect(await friend.locator('#board .tile').allTextContents()).toEqual(letters);

    const { word, path } = await findWord(page);
    for (const player of [page, friend]) {
        await swipe(player, path);
        await expect(player.locator('#myWords')).toHaveText(word);
    }
});
