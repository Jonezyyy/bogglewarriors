# Boggle Warriors: SEO plan

## Goal
Be found for Finnish searches for a free, browser-based Boggle-style word game, and make shared links (invites, Daily) look worth tapping.

## Where the site is now (checked on the live site)
| Finding | Effect |
|---|---|
| No meta description, canonical or Open Graph tags on any page | Google writes its own snippet; shared links have no preview image |
| Titles are just "Boggle Warriors" (+ page name) | Nothing says word game, free or Finnish |
| Almost no readable text; the home H1 is screen-reader only | Little to rank for |
| Pages are `lang="en"` with English UI, though the main audience plays in Finnish | Weak signal for Finnish searches |
| Vercel answers `/robots.txt`, `/sitemap.xml` and any unknown URL with the home page (200) | No real robots file or sitemap; endless duplicate URLs |
| `/daily` on Vercel shows the home page | Wrong content for that address |
| Railway serves the whole site too | A second, duplicate copy |
| Only an SVG favicon | `/favicon.ico` returns HTML; no home-screen icon |

Not checked: whether Google has indexed the site, current traffic, page speed.

## Plan

### 1. Technical basics (first, about one change set)
- Add a real `robots.txt` and `sitemap.xml` (home and Daily), and add them to the file list in `vercel.json`.
- Return a real 404 for unknown URLs; send `/daily` to `daily.html`.
- Add a canonical tag on every page pointing at the Vercel (or new) domain. This covers the Railway copy.
- Add PNG/ICO favicons and an `apple-touch-icon`.

### 2. Snippets and sharing
Draft texts:

| Page | Title | Description |
|---|---|---|
| Home | Boggle Warriors – ilmainen sanapeli suomeksi | Etsi sanoja kirjainruudukosta selaimessa. Päivän haaste, yksinpeli ja moninpeli kavereiden kanssa. Ei rekisteröitymistä. |
| Daily | Päivän sanapeli – Boggle Warriors | Sama ruudukko kaikille joka päivä. Löydä sanat, joita muut eivät keksi. |
| Friends | Moninpeli kavereiden kanssa – Boggle Warriors | 2–8 pelaajaa, kukin omalla puhelimellaan. Jaa huonekoodi ja aloita. |

- Add Open Graph and Twitter tags with one 1200×630 image. Room invite links benefit at once.
- Add `VideoGame` / `WebApplication` structured data to the home page.

### 3. Content
- A short visible section below the menu in Finnish: how to play, scoring, the plural rule, the modes.
- A separate rules page ("Boggle säännöt suomeksi").
- An English page only if English players matter; pair the two with `hreflang`.

### 4. Measure
- Register the domain in Google Search Console and Bing Webmaster Tools and submit the sitemap.
- Turn on privacy-friendly analytics (for example Vercel Web Analytics).
- After 4–6 weeks, check which queries show the site and rewrite titles to match.

### 5. Off-site
- A custom domain before building links, so they are not tied to `vercel.app`.
- Share the Daily result as text with a link (needs a share button).
- List the game in Finnish game and puzzle directories and relevant communities.

## Keywords to test
`sanapeli netissä`, `ilmainen sanapeli`, `boggle suomeksi`, `boggle netissä`, `päivän sanapeli`, `sanapeli kavereiden kanssa`.
These are guesses: no search volume data was checked. One quick search turned up no Finnish Boggle site, but it was a US-only search, so confirm from Finland.

## Risk
"Boggle" is Hasbro's trademark. Using it in the name and domain could lead to a takedown request. Decide this before buying a domain; "sanapeli" can carry the search traffic either way.

## Success after 3 months
Home and Daily indexed, the site first for its own name, and impressions for Finnish word-game queries visible in Search Console.
