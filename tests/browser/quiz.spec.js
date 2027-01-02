// The cards played here are made up, so a failing run never shows a real answer.
import { test, expect } from './fixtures.js';

const CARD = {
    id: 'test-1',
    areas: ['suomi'],
    type: 'truefalse',
    question: 'Onko tämä testi?',
    options: Array.from({ length: 12 }, (_, i) => ({
        text: i < 7 ? `Tosi ${i}` : `Väärä ${i}`, answer: i < 7, source: 'https://example.com',
    })),
};

async function startGame(page) {
    await page.goto('/tietovisa.html');
    await page.locator('#names input').first().fill('Testaaja');
    // The inputs are hidden; players tap the labels.
    await page.locator('#areas label', { hasText: 'Suomi' }).click();
    await page.locator('#areas label', { hasText: 'Historia' }).click();
    await page.locator('#startBtn').click();
}

test('opens a Stupid 10 card, scores a right answer and ends the round on a wrong one', async ({ page }) => {
    await page.route('**/tietovisa-cards.json', route => route.fulfill({ json: [CARD] }));
    await startGame(page);
    await expect(page.locator('#question')).toHaveText(CARD.question);
    await expect(page.locator('#tiles button')).toHaveCount(10);

    await page.locator('#tiles button', { hasText: 'Tosi' }).first().click();
    await page.getByRole('button', { name: 'Totta!' }).click();
    await expect(page.locator('#tiles .right')).toHaveCount(1);
    await expect(page.locator('#scores')).toContainText('+1');

    await page.locator('#tiles button', { hasText: 'Väärä' }).first().click();
    await page.getByRole('button', { name: 'Totta!' }).click();
    await expect(page.locator('#roundEnd')).toBeVisible();
    await expect(page.locator('#scores')).not.toContainText('+1');
});

test('deals a card from the real card file', async ({ page }) => {
    await startGame(page);
    await expect(page.locator('#tiles button')).toHaveCount(10);
});
