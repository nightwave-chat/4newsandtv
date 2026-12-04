# Phase 2 build notes (Nightwave-Live)

Live now: https://nightwave-chat.github.io/nightwave-live/ (phase 1 deployed: cams fixed, direct HLS per channel, 60s refresh).
Repo: /downloads/nightwave-live (index.html single page, hls.min.js bundled locally). Push:
`cd /downloads/nightwave-live && git add -A && git -c user.name='nightwave-chat' -c user.email='emanoera2@proton.me' commit -m '...' && GIT_SSH_COMMAND="ssh -i /tmp/ghkey -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=/tmp/known_hosts" git push git@github.com:nightwave-chat/nightwave-live.git main`
Pages rebuild takes ~40-60s. Verify served build with `curl -s https://nightwave-chat.github.io/nightwave-live/ | grep -c <marker>`.

## Parent's phase 2 brief
1. Map view, news pinned by country/city. Prefer inline SVG world map with plotted dots (no CDN map lib). Click a pin shows that story.
2. Markets strip: major indices, oil, gold, bitcoin, a few currencies, live. Free keyless sources; verify from hosted page in a real browser. If blocked by CORS/paid, say so and show compact fallback.
3. Topic categories: conflict, politics, economy, energy, technology + Middle East regional filter.
4. Arabic sources alongside English: Al Jazeera Arabic, Al Arabiya, BBC Arabic, Sky News Arabia, DW Arabic, France 24 Arabic, Al Hadath. Only list sources that actually return items.
5. Top-stories brief: most covered stories last few hours, deduped across sources.
6. Flights layer from free ADS-B (adsb.lol, airplanes.live, OpenSky). Only ship if it returns aircraft and draws them.
7. Ships: only if genuinely free keyless AIS answers from browser; else skip and say so.
Constraints: one static page, no build step, no paid APIs, no proxies, avoid new CDNs, verify phone width AND fix desktop layout, deploy same repo/URL.

## Verified from the deployed origin in the cloud browser (2026-12-04)
Arabic RSS through rss2json (existing loader: rss2json -> allorigins -> direct):
- OK: Al Jazeera Arabic `https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9` (5 items)
- OK: BBC Arabic `https://feeds.bbci.co.uk/arabic/rss.xml`
- OK: DW Arabic `https://rss.dw.com/rdf/rss-ar-all`
- OK: France 24 Arabic `https://www.france24.com/ar/rss`
- FAILED via rss2json: Al Arabiya `https://www.alarabiya.net/.mrss/ar.xml`, Al Hadath `https://www.alarabiya.net/.mrss/ar/alhadath.xml`, Sky News Arabia `https://www.skynewsarabia.com/web/rss/95.xml` -> retry via allorigins/direct and try alternates (`https://www.alarabiya.net/feed`, `https://www.skynewsarabia.com/rss`); if none work, drop them and report.
English feeds already in page: Al Jazeera, BBC, DW (direct), France 24, Sky News.

Markets (browser fetch from hosted page, all HTTP 200):
- bitcoin/ethereum: `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd` (CORS *)
- gold/silver: `https://api.gold-api.com/price/XAU` and `/XAG` (CORS *)
- currencies: `https://open.er-api.com/v6/latest/USD` (CORS *, includes EGP)
- indices (S&P, Nasdaq, DAX) and oil: NO keyless CORS-open source found. Yahoo chart API 200 but no ACAO; stooq 404/no CORS; alphavantage demo key only IBM; twelvedata demo 401. -> show compact fallback (BTC, gold, silver, FX) and state plainly that indices/oil need a paid key.

Flights:
- adsb.lol returns aircraft server-side but sends no ACAO -> browser fetch fails ("Failed to fetch") from the hosted page.
- airplanes.live: 403. OpenSky: ACAO restricted to its own origin, anonymous rate-limited.
- adsb.fi /point 404, adsb.one 403.
=> flights layer not shippable; report plainly unless a new CORS-open feed is found.

Ships: no free keyless AIS source attempted yet; expect to skip and say so.

## Build plan
- Keep index.html single file. Tabs: NEWS | MAP | TV | JERUSALEM. News tab gets: top-stories brief, category chips (all/conflict/politics/economy/energy/tech + Middle East), markets strip, source chips (incl. Arabic), headline list.
- Category classification: keyword lists on title+description (Arabic + English terms), assign primary category, allow ME flag by country keywords.
- Top stories: cluster last N hours items by title token overlap (normalize, drop stopwords, Jaccard >= 0.35), rank by source count then recency, show top 3-5 with source count.
- Map: inline SVG world outline (simplified path set embedded in the file, no CDN), plot dots at country/city coords from a small lat/lon table for countries appearing in headlines; click dot -> filter list to that country / show story.
- Markets strip: CoinGecko + gold-api + er-api, refresh 60s, compact scrollable row, hide entries that fail.
- Desktop layout: add max-width container + grid so chips do not become tall columns (current bug at wide widths).
- Verify at 390x844 and 1280x720; screenshots of map, markets, brief; then report.
