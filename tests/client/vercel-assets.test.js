import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';

// The static Vercel site only publishes what the build command copies, and
// answers anything else with index.html.
const root = new URL('../../', import.meta.url);
const { buildCommand } = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8'));
const copied = buildCommand.split('cp -r ')[1].split(' ');
const published = file => copied.includes(file) || copied.includes(`*.${file.split('.').pop()}`);

describe('Vercel build', () => {
    const pages = readdirSync(root).filter(name => name.endsWith('.html'));

    it('keeps the build command within the length Vercel accepts', () => {
        expect(buildCommand.length).toBeLessThanOrEqual(256);
    });

    it.each(pages)('publishes every script and stylesheet %s loads', page => {
        const html = readFileSync(new URL(page, root), 'utf8');
        const assets = [...html.matchAll(/(?:src|href)="([^":?#]+\.(?:js|css))/g)].map(m => m[1]);
        expect(assets.filter(asset => !published(asset))).toEqual([]);
    });
});
