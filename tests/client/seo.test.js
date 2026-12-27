import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';

const root = new URL('../../', import.meta.url);
const SITE = 'https://bogglewarriors.vercel.app';
const read = file => readFileSync(new URL(file, root), 'utf8');
const vercel = JSON.parse(read('vercel.json'));
const copied = vercel.buildCommand.split('cp -r ')[1].split(' ');
const published = file => copied.includes(file)
    || copied.includes(file.split('/')[0])
    || copied.includes(`*.${file.split('.').pop()}`);

describe('crawling the static site', () => {
    it('answers unknown addresses with a 404, not the home page', () => {
        const [daily, files, home, rest] = vercel.routes;
        const dailyPath = new RegExp(`^${daily.src}$`);
        expect(['/daily', '/daily/2026-12-27'].every(p => dailyPath.test(p))).toBe(true);
        expect(dailyPath.test('/daily/abc')).toBe(false);
        expect(files).toEqual({ handle: 'filesystem' });
        expect(home).toEqual({ src: '/', dest: '/index.html' });
        expect(rest).toEqual({ src: '/(.*)', status: 404, dest: '/404.html' });
        expect(existsSync(new URL('404.html', root))).toBe(true);
    });

    it('loads Daily assets from the site root, so /daily/<date> works', () => {
        expect(read('daily.html')).toContain('<base href="/">');
    });

    it('publishes robots.txt and a sitemap of the home and Daily pages', () => {
        expect(published('robots.txt') && published('sitemap.xml')).toBe(true);
        expect(read('robots.txt')).toContain(`Sitemap: ${SITE}/sitemap.xml`);
        const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
        expect(urls).toEqual([`${SITE}/`, `${SITE}/daily`]);
    });
});

describe('search snippets and share previews', () => {
    const PAGES = [
        ['index.html', '/', 'Boggle Warriors – ilmainen sanapeli suomeksi'],
        ['daily.html', '/daily', 'Päivän sanapeli – Boggle Warriors'],
        ['multiplayer.html', '/multiplayer.html', 'Moninpeli kavereiden kanssa – Boggle Warriors'],
    ];
    const meta = (html, key) =>
        html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]+)"`))?.[1];

    it.each(PAGES)('%s has a title, description, canonical address and preview image', (page, path, title) => {
        const html = read(page);
        expect(html).toContain(`<title>${title}</title>`);
        expect(meta(html, 'description')?.length).toBeGreaterThan(50);
        expect(html).toContain(`<link rel="canonical" href="${SITE}${path}">`);
        expect(meta(html, 'og:title')).toBe(title);
        expect(meta(html, 'og:description')).toBe(meta(html, 'description'));
        expect(meta(html, 'og:image')).toBe(`${SITE}/images/share.png`);
        expect(meta(html, 'twitter:card')).toBe('summary_large_image');
    });

    // Width and height sit at bytes 16–23 of a PNG
    const pngDimensions = file => {
        const png = readFileSync(new URL(file, root));
        return [png.readUInt32BE(16), png.readUInt32BE(20)];
    };

    it('ships the preview image and icons at the sizes they are declared as', () => {
        expect(pngDimensions('images/share.png')).toEqual([1200, 630]);
        expect(pngDimensions('images/apple-touch-icon.png')).toEqual([180, 180]);
        expect(published('images/share.png') && published('favicon.ico')).toBe(true);
        expect(existsSync(new URL('favicon.ico', root))).toBe(true);
        for (const [page] of PAGES) {
            expect(read(page)).toContain('<link rel="apple-touch-icon" href="images/apple-touch-icon.png">');
        }
    });

    it('describes the game as structured data on the home page', () => {
        const json = read('index.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
        expect(JSON.parse(json)).toMatchObject({
            '@type': ['VideoGame', 'WebApplication'], name: 'Boggle Warriors', url: `${SITE}/`,
        });
    });
});
