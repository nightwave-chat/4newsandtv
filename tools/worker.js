/* Nightwave live data Worker.
 * This file mirrors the script deployed as nightwave-live in production, byte for byte.
 * Deploy it with tools/deploy_worker.sh (or wrangler deploy --keep-vars, which keeps the
 * two secret bindings). Never push an older copy here: production also carries /sp/score,
 * the archive proxy and the secret-guarded routes that a stale file would silently drop.

 * This file mirrors the script deployed as nightwave-live in production, byte for byte.
 * Deploy it with tools/deploy_worker.sh (or wrangler deploy --keep-vars, which keeps the
 * two secret bindings). Never push an older copy here: production also carries /sp/score,
 * the archive proxy and the secret-guarded routes that a stale file would silently drop.

 * One cron trigger, round-robin tasks, one KV write per invocation.
 * Serves the same live.json shape as the GitHub data branch, with CORS:
 *   { gen, files: { "<name>.js": "<text>" }, status: {...}, health: { failed:[], consec:{}, sources:{} } }
 * Last good text per section is kept in KV, so a blocked source never blanks the site.
 */
import { connect } from 'cloudflare:sockets';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const STATE_KEY = 'state';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,HEAD,POST,OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Cache-Control': 'no-store',
};

const COUNTRIES = [
  ['EG','مصر'],['SA','السعودية'],['AE','الإمارات'],['KW','الكويت'],['QA','قطر'],['JO','الأردن'],
  ['LB','لبنان'],['IQ','العراق'],['PS','فلسطين'],['SY','سوريا'],['MA','المغرب'],['DZ','الجزائر'],
  ['TN','تونس'],['LY','ليبيا'],['TR','تركيا'],['IL','إسرائيل'],
  ['US','أمريكا'],['GB','بريطانيا'],['IN','الهند'],['DE','ألمانيا'],['FR','فرنسا'],['BR','البرازيل'],
  ['RU','روسيا'],['JP','اليابان'],['ID','إندونيسيا'],['NG','نيجيريا'],['ES','إسبانيا'],['IT','إيطاليا'],
  ['KR','كوريا'],['MX','المكسيك'],
];

/* ---------- small helpers (ported from tools/refresh_live.py) ---------- */
function stamp(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`;
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#8217': '’', '#8216': '‘', '#8220': '“', '#8221': '”', '#8230': '…', '#8211': '–', '#8212': '—' };
function strip(s) {
  if (!s) return '';
  let t = String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ');
  t = t.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, e) => {
    const k = e.toLowerCase();
    if (ENT[k] !== undefined) return ENT[k];
    if (k[0] === '#') {
      const code = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return m;
  });
  return t.replace(/\s+/g, ' ').trim();
}
function tag(body, name) {
  const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(body);
  return m ? m[1].trim() : '';
}
function items(xml) {
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1]);
}
function imgOf(body) {
  for (const pat of [/<media:content[^>]*url="([^"]+)"/, /<enclosure[^>]*url="([^"]+)"/, /<img[^>]+src="([^"]+)"/]) {
    const m = pat.exec(body || '');
    if (m) return m[1];
  }
  return '';
}
function iso(pub) {
  const d = new Date(String(pub || '').trim());
  return isNaN(d.getTime()) ? '' : d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
function clip(s, n) {
  s = String(s || '');
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 3);
  const sp = cut.lastIndexOf(' ');
  return (sp > 0 ? cut.slice(0, sp) : cut) + '…';
}
async function get(url, tries = 1) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en,ar;q=0.8' }, cf: { cacheTtl: 0 } });
      if (r.ok) return await r.text();
      const err = new Error('HTTP ' + r.status);
      err.status = r.status;
      // 429/503 is the source asking us to slow down: wait (Retry-After if it says), then try again
      if (r.status === 429 || r.status === 503) {
        err.rate = true;
        const ra = parseInt(r.headers.get('retry-after') || '', 10);
        const wait = Number.isFinite(ra) && ra > 0 ? Math.min(ra * 1000, 20000) : Math.min(1500 * Math.pow(2, i), 12000);
        if (i < tries - 1) { await new Promise(x => setTimeout(x, wait + Math.floor(Math.random() * 600))); }
        last = err; continue;
      }
      last = err;
      if (i < tries - 1) await new Promise(x => setTimeout(x, 700 * (i + 1)));
    } catch (e) { last = e; if (i < tries - 1) await new Promise(x => setTimeout(x, 700 * (i + 1))); }
  }
  throw last || new Error('fetch failed');
}

/* ---------- state ---------- */
async function loadState(env) {
  const raw = await env.NW.get(STATE_KEY, 'json');
  return raw || { gen: '', files: {}, status: {}, health: { failed: [], consec: {}, sources: {} }, kw: {}, x: null, g: null, turn: 0 };
}
function rebuildKw(state) {
  const data = {};
  for (const [geo] of COUNTRIES) if (state.kw[geo] && state.kw[geo].length) data[geo] = state.kw[geo];
  const meta = COUNTRIES.filter(([g]) => data[g]).map(([g, n]) => ({ g, n, f: '' }));
  return { text: kwText(meta, data, state.kwStamp || stamp()), count: Object.keys(data).length };
}
function kwText(meta, data, st) {
  return '/* أكتر البحث في كل بلد — Google Trends daily search RSS per country. Rewritten by the Cloudflare Worker. */\n'
    + `var KWSTAMP="${st}";\n`
    + `var KWCOUNTRIES=${JSON.stringify(meta)};\n`
    + `var KWDATA=${JSON.stringify(data)};\n`;
}

/* ---------- tasks ---------- */
const PAGAN_FEEDS = [['wildhunt', 'The Wild Hunt', 'https://wildhunt.org/feed'], ['paganfed', 'The Pagan Federation', 'https://www.paganfed.org/feed'], ['druidnet', 'The Druid Network', 'https://druidnetwork.org/feed/']];

const TASKS = {
  async sec(s, env, src) {
    const x = await get('https://feeds.feedburner.com/TheHackersNews');
    const out = [];
    for (const b of items(x)) {
      const t = strip(tag(b, 'title')), d = strip(tag(b, 'description')), l = strip(tag(b, 'link'));
      const cat = [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map(m => strip(m[1]));
      if (t && l) out.push({ t, d: clip(d, 320), u: l, ts: iso(strip(tag(b, 'pubDate'))), c: cat[0] || '' });
    }
    if (out.length < 5) throw new Error('too few items');
    out.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    const st = stamp();
    s.files['secnews.js'] = '/* أمن سيبراني — The Hacker News feed snapshot. Rewritten by the Cloudflare Worker. */\n'
      + `var SECSTAMP="${st}";\nvar SECNEWS=${JSON.stringify(out)};\n`;
    return out.length + ' items';
  },

  async pagan(s, env, src, idx) {
    const [sid, name, url] = PAGAN_FEEDS[idx];
    const x = await get(url);
    const fresh = [];
    for (const b of items(x)) {
      const t = strip(tag(b, 'title')), d = strip(tag(b, 'description')), l = strip(tag(b, 'link'));
      if (t && l) fresh.push({ t, d: clip(d, 300), u: l, ts: iso(strip(tag(b, 'pubDate'))), s: sid, sn: name });
    }
    if (fresh.length < 2) throw new Error('too few items');
    s.pagan = s.pagan || {};
    s.pagan[sid] = fresh;
    const seen = new Set(), all = [];
    for (const k of Object.keys(s.pagan)) for (const it of s.pagan[k]) { if (!seen.has(it.u)) { seen.add(it.u); all.push(it); } }
    all.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    if (all.length < 5) throw new Error('too few combined items');
    const st = stamp();
    s.files['pagannews.js'] = '/* بيجن وويتش كرافت — feed snapshots. Rewritten by the Cloudflare Worker. */\n'
      + `var PAGANSTAMP="${st}";\nvar PAGANNEWS=${JSON.stringify(all)};\n`;
    return fresh.length + ' items (' + all.length + ' combined)';
  },

  async halt(s, env, src) {
    const x = await get('https://haltaalam.info/feed/');
    const out = [];
    for (const b of items(x)) {
      const t = strip(tag(b, 'title')), d = strip(tag(b, 'description')), l = tag(b, 'link');
      if (!t || !l || !/[\u0600-\u06ff]/.test(t)) continue;
      const body = tag(b, 'content:encoded') || '';
      out.push({ t, d: clip(d, 260), u: strip(l), ts: iso(strip(tag(b, 'pubDate'))), i: imgOf(body) || imgOf(b) });
    }
    if (out.length < 5) throw new Error('too few items');
    out.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    const st = stamp();
    s.files['haltaalam.js'] = '/* هل تعلم — haltaalam.info feed snapshot. Rewritten by the Cloudflare Worker. */\n'
      + `var HALTSTAMP="${st}";\nvar HALTAALAM=${JSON.stringify(out)};\n`;
    return out.length + ' items';
  },

  async trendG(s, env, src) {
    const x = await get('https://trends.google.com/trending/rss?geo=EG', 3);
    const gt = [];
    for (const b of items(x)) {
      const t = strip(tag(b, 'title')), v = strip(tag(b, 'ht:approx_traffic'));
      if (t) gt.push({ t, v });
    }
    if (gt.length < 5) throw new Error('too few items');
    s.g = { rows: gt.slice(0, 30), at: stamp() };
    writeTrends(s);
    return gt.length + ' items';
  },

  async trendX(s, env, src) {
    const x = await get('https://getdaytrends.com/egypt/');
    const xs = [];
    const re = /<td class="main"><a class="string" href="[^"]*">([^<]+)<\/a>(?:<div class="desc"><span class="small text-muted">([^<]*))?/g;
    let m;
    while ((m = re.exec(x))) {
      const t = strip(m[1]), v = strip((m[2] || '').replace('tweets', ''));
      if (t && !xs.some(i => i.t === t)) xs.push({ t, v });
    }
    if (xs.length < 5) throw new Error('too few items');
    s.x = { rows: xs.slice(0, 30), at: stamp() };
    writeTrends(s);
    return xs.length + ' items';
  },

  async kw(s, env, src, idx) {
    const slice = COUNTRIES.slice(idx * 5, idx * 5 + 5);
    let ok = 0;
    for (const [geo] of slice) {
      try {
        const x = await get('https://trends.google.com/trending/rss?geo=' + geo, 2);
        const rows = [];
        for (const b of items(x)) {
          const t = strip(tag(b, 'title')), v = strip(tag(b, 'ht:approx_traffic'));
          if (t) rows.push({ t, v });
        }
        if (rows.length >= 3) { s.kw[geo] = rows.slice(0, 10); ok++; }
      } catch (e) { /* keep last good for this country */ }
      await new Promise(x => setTimeout(x, 600));
    }
    if (!ok) throw new Error('no country fetched');
    s.kwStamp = stamp();
    const built = rebuildKw(s);
    if (built.count < 5) throw new Error('only ' + built.count + ' countries');
    s.files['keywords.js'] = built.text;
    return ok + '/' + slice.length + ' countries, ' + built.count + ' total';
  },
};

function writeTrends(s) {
  const now = stamp();
  const xv = s.x ? JSON.stringify(s.x.rows) : null;
  const gv = s.g ? JSON.stringify(s.g.rows) : null;
  if (xv === null && gv === null) return;
  const prev = s.files['trends.js'] || '';
  const pick = (name, fallbackRe) => {
    const m = new RegExp(`var ${name}=([\\s\\S]*?);\\n`).exec(prev);
    return m ? m[1] : fallbackRe;
  };
  const xt = s.x ? s.x.at : pick('XSTAMP', `"${now}"`).replace(/^"|"$/g, '');
  const gt = s.g ? s.g.at : pick('GSTAMP', `"${now}"`).replace(/^"|"$/g, '');
  const xrows = xv !== null ? xv : pick('XTRENDS', '[]');
  const grows = gv !== null ? gv : pick('GTRENDS', '[]');
  s.files['trends.js'] = '/* تريند مصر — Rewritten by the Cloudflare Worker. XSTAMP and GSTAMP are when each list was last fetched successfully. */\n'
    + `var TRENDSTAMP="${now}";\nvar XSTAMP="${xt}";\nvar GSTAMP="${gt}";\nvar XTRENDS=${xrows};\nvar GTRENDS=${grows};\n`;
}

const PLAN = ['sec', 'kw0', 'halt', 'kw1', 'trendX', 'kw2', 'pagan0', 'kw3', 'trendG', 'kw4', 'pagan1', 'kw5', 'pagan2'];

async function runTask(name, s, env) {
  const src = {};
  try {
    let detail;
    if (name.startsWith('kw')) detail = await TASKS.kw(s, env, src, parseInt(name.slice(2), 10));
    else if (name.startsWith('pagan')) detail = await TASKS.pagan(s, env, src, parseInt(name.slice(5), 10));
    else detail = await TASKS[name](s, env, src);
    s.health.consec[name] = 0;
    if (s.cool) delete s.cool[name];
    if (s.health.rate && s.health.rate.task === name) delete s.health.rate;
    return detail;
  } catch (e) {
    s.health.consec[name] = (s.health.consec[name] || 0) + 1;
    if (e && e.rate) {
      // the source is rate limiting us: keep the last good data, stay out of health.failed,
      // and leave this task alone for a while instead of hammering it next turn
      s.health.failed = (s.health.failed || []).filter(x => x !== name);
      s.health.rate = { task: name, detail: String(e.message || e), at: stamp() };
      s.cool = s.cool || {};
      s.cool[name] = Date.now() + 45 * 60 * 1000;
    } else {
      s.health.failed = [...new Set([...(s.health.failed || []), name])];
    }
    throw e;
  }
}

async function refresh(env, how) {
  const s = await loadState(env);
  const turn = (s.turn || 0) + 1;
  const nowMs = Date.now();
  const cooled = n => !!(s.cool && s.cool[n] && s.cool[n] > nowMs);
  const failedNow = (s.health.failed || []).filter(n => (s.health.consec[n] || 0) <= 2 && PLAN.indexOf(n) >= 0 && !cooled(n));
  let name = failedNow.length ? failedNow[0] : PLAN[turn % PLAN.length];
  if (cooled(name)) {
    for (let k = 1; k <= PLAN.length; k++) {
      const cand = PLAN[(turn + k) % PLAN.length];
      if (!cooled(cand)) { name = cand; break; }
    }
  }
  const started = stamp();
  let detail = '', err = '';
  try { detail = await runTask(name, s, env); }
  catch (e) { err = String(e && e.message || e); }
  s.turn = turn;
  if (!err) s.health.failed = (s.health.failed || []).filter(x => x !== name);
  s.gen = stamp();
  s.health.last = { task: name, detail: detail || err, at: s.gen, how: how || 'cron' };
  await env.NW.put(STATE_KEY, JSON.stringify(s));
  return { gen: s.gen, task: name, ok: !err, detail: detail || err, started };
}


/* ---------- archive.org download proxy ----------
 * GET /dl?u=<archive.org file url>
 * Streams the file back with Content-Disposition: attachment so the browser saves it
 * without leaving the page. Only archive.org hosts are allowed, and upstream 401/403
 * (lending-library items) is passed through as 403, never worked around.
 */
const DL_ALLOW = /^https:\/\/([a-z0-9-]+\.)*archive\.org\//i;

async function proxyDownload(target) {
  if (!DL_ALLOW.test(target)) return new Response('not an archive.org url', { status: 400, headers: CORS });
  let r;
  try {
    r = await fetch(target, { headers: { 'User-Agent': UA, Accept: '*/*' }, redirect: 'follow' });
  } catch (e) {
    return new Response('upstream failed', { status: 502, headers: CORS });
  }
  if (!r.ok) {
    const code = (r.status === 401 || r.status === 403) ? 403 : 502;
    return new Response(code === 403 ? 'file is restricted on archive.org' : 'archive returned ' + r.status, { status: code, headers: CORS });
  }
  let name = 'download';
  try { name = decodeURIComponent(new URL(r.url).pathname.split('/').filter(Boolean).pop() || 'download'); } catch (e) {}
  const h = new Headers(CORS);
  h.set('Content-Type', r.headers.get('Content-Type') || 'application/octet-stream');
  const len = r.headers.get('Content-Length');
  if (len) h.set('Content-Length', len);
  h.set('Content-Disposition', 'attachment; filename="' + name.replace(/["\\\r\n]/g, '_') + '"');
  h.set('Cache-Control', 'public, max-age=3600');
  return new Response(r.body, { status: 200, headers: h });
}


/* ---------- archive.org media proxy (playback) ----------
 * GET /media?u=<archive.org file url>
 * Streams the file back so the player never talks to archive.org directly, and passes
 * Range requests straight through so seeking works without downloading the whole file.
 */
async function proxyMedia(target, req) {
  if (!DL_ALLOW.test(target)) return new Response('not an archive.org url', { status: 400, headers: CORS });
  const inH = { 'User-Agent': UA, Accept: '*/*' };
  const rng = req.headers.get('Range');
  if (rng) inH.Range = rng;
  let r;
  try {
    r = await fetch(target, { headers: inH, redirect: 'follow' });
  } catch (e) {
    return new Response('upstream failed', { status: 502, headers: CORS });
  }
  if (r.status === 401 || r.status === 403) return new Response('file is restricted on archive.org', { status: 403, headers: CORS });
  if (!r.ok && r.status !== 206) return new Response('archive returned ' + r.status, { status: 502, headers: CORS });
  const h = new Headers(CORS);
  ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified'].forEach(function (k) {
    const v = r.headers.get(k); if (v) h.set(k, v);
  });
  if (!h.get('Accept-Ranges')) h.set('Accept-Ranges', 'bytes');
  h.set('Cache-Control', 'public, max-age=86400');
  return new Response(r.body, { status: r.status === 206 ? 206 : 200, headers: h });
}


/* ---------- reddit public JSON proxy ----------
 * GET /reddit?p=/r/<sub>/new.json&limit=25
 * Reddit does not send CORS headers, so the page cannot read its JSON directly.
 * Only public listing and comment paths are allowed, nothing authenticated.
 */
const RD_PATH = /^\/(r\/[A-Za-z0-9_]{2,30}\/(new|hot|top|rising)\.json|r\/[A-Za-z0-9_]{2,30}\/comments\/[a-z0-9]{4,10}(\.json)?|search\.json)$/;

async function proxyReddit(url) {
  const p = url.searchParams.get('p') || '';
  if (!RD_PATH.test(p)) return new Response('bad path', { status: 400, headers: CORS });
  const qs = new URLSearchParams();
  ['limit', 'q', 'sort', 't', 'after', 'count', 'restrict_sr'].forEach(k => { const v = url.searchParams.get(k); if (v) qs.set(k, v); });
  qs.set('raw_json', '1');
  const target = 'https://www.reddit.com' + p + '?' + qs.toString();
  let r;
  try { r = await fetch(target, { headers: { 'User-Agent': 'nightwave-monitor/1.0', Accept: 'application/json' } }); }
  catch (e) { return new Response('upstream failed', { status: 502, headers: CORS }); }
  const h = new Headers(CORS);
  h.set('Content-Type', 'application/json; charset=utf-8');
  h.set('X-Reddit-Status', String(r.status));
  if (!r.ok) return new Response(JSON.stringify({ error: 'reddit ' + r.status }), { status: r.status === 403 ? 403 : 502, headers: h });
  const body = await r.text();
  h.set('Cache-Control', 'public, max-age=60');
  return new Response(body, { status: 200, headers: h });
}


/* ---------- music news feed proxy ----------
 * GET /feed?f=<key>  Fixed allowlist, no arbitrary URLs, so this is not an open proxy.
 */
const RSS_HOSTS = ['en.irna.ir','feeds.bbci.co.uk','feeds.npr.org','feeds.skynews.com','news.un.org','rss.dw.com','www.aa.com.tr','www.aljazeera.com','www.aljazeera.net','www.dostor.org','www.espn.com','www.france24.com','www.madamasr.com','www.middleeasteye.net','www.skynewsarabia.com','www.skysports.com','www.theguardian.com','www.vetogate.com','www.youm7.com'];

/* ---------- RSS proxy for the dashboard's own feed list ----------
 * GET /rss?u=<feed url>  Fetches one of the dashboard's feeds and returns it with CORS, so the
 * page does not depend on rss2json or allorigins to show the news. The host allowlist is the
 * dashboard's own FEEDS list: this is not an open proxy.
 */
async function proxyRss(url) {
  const raw = url.searchParams.get('u') || '';
  let t;
  try { t = new URL(raw); } catch (e) { return new Response('bad url', { status: 400, headers: CORS }); }
  if (t.protocol !== 'https:' || !RSS_HOSTS.includes(t.hostname)) return new Response('host not allowed', { status: 400, headers: CORS });
  let r;
  try {
    r = await fetch(t.toString(), { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml, */*', 'Accept-Language': 'en,ar;q=0.8' }, cf: { cacheTtl: 60 } });
  } catch (e) { return new Response('upstream failed', { status: 502, headers: CORS }); }
  const h = new Headers(CORS);
  h.set('Content-Type', 'application/rss+xml; charset=utf-8');
  h.set('Cache-Control', 'public, max-age=120');
  h.set('X-Upstream-Status', String(r.status));
  if (!r.ok) return new Response('upstream ' + r.status, { status: 502, headers: h });
  return new Response(await r.text(), { status: 200, headers: h });
}

const FEEDS = {
  pitchfork: 'https://pitchfork.com/feed/feed-news/rss',
  consequence: 'https://consequence.net/feed/',
  nme: 'https://www.nme.com/news/music/feed',
  billboard: 'https://www.billboard.com/feed/',
  rollingstone: 'https://www.rollingstone.com/music/feed/',
  djmag: 'https://djmag.com/rss.xml',
};

async function proxyFeed(url) {
  const target = FEEDS[url.searchParams.get('f') || ''];
  if (!target) return new Response('unknown feed', { status: 400, headers: CORS });
  let r;
  try {
    r = await fetch(target, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml, */*' } });
  } catch (e) { return new Response('upstream failed', { status: 502, headers: CORS }); }
  const h = new Headers(CORS);
  h.set('Content-Type', 'application/xml; charset=utf-8');
  h.set('Cache-Control', 'public, max-age=300');
  if (!r.ok) return new Response('<error>upstream ' + r.status + '</error>', { status: 502, headers: h });
  return new Response(await r.text(), { status: 200, headers: h });
}


/* ---------- YouTube -> MP3/MP4 converter (server side) ----------
 * POST /conv  {url, mode:'mp3'|'mp4', quality}   Body forwarded to public cobalt API
 * instances from the Worker, so the browser never talks to them directly (no CORS,
 * no ISP blocking, and the instance pool can change without touching the page).
 * GET /file?u=<url>  streams the finished file back from this origin (Range aware).
 */
const COBALT = [
  'https://cobaltapi.cjs.nz/',
  'https://rue-cobalt.xenon.zone/',
  'https://cobalt-api.ayo.tf/',
  'https://cobalt-backend.canine.tools/',
];
const FILE_HOSTS = ['cobaltapi.cjs.nz', 'rue-cobalt.xenon.zone', 'cobalt-api.ayo.tf'];

function jout(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
}

async function ytPublic(vid) {
  try {
    const r = await fetch('https://www.youtube.com/oembed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + vid) + '&format=json',
      { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    if (r.status === 404 || r.status === 400 || r.status === 401 || r.status === 403) return false;
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.title ? j : null;
  } catch (e) { return null; }
}

async function convert(req) {
  let b;
  try { b = await req.json(); } catch (e) { return jout({ error: { code: 'bad_request' } }, 400); }
  const u = String(b.url || '').trim();
  if (!/^https?:\/\/[^\s]+$/i.test(u)) return jout({ error: { code: 'error.api.link.invalid' } }, 400);
  const vid = (u.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/|\/v\/)([A-Za-z0-9_-]{11})/) || [])[1] || '';
  if (vid) {
    const okv = await ytPublic(vid);
    if (okv === false) return jout({ error: { code: 'error.api.link.not_a_video' }, videoId: vid });
  }
  const mp3 = b.mode !== 'mp4';
  const payload = { url: u, downloadMode: mp3 ? 'audio' : 'auto', filenameStyle: 'basic' };
  if (mp3) { payload.audioFormat = 'mp3'; payload.audioBitrate = String(b.quality || '128'); }
  else { payload.videoQuality = String(b.quality || '720'); }
  const tried = [];
  for (const inst of COBALT) {
   for (let attempt = 0; attempt < 2; attempt++) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 14000);
    try {
      const r = await fetch(inst, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: ctl.signal,
      });
      clearTimeout(t);
      const txt = await r.text();
      let j = null;
      try { j = JSON.parse(txt); } catch (e) {}
      if (!j) { tried.push({ i: inst, c: 'html_' + r.status }); continue; }
      if ((j.status === 'tunnel' || j.status === 'redirect' || j.status === 'stream') && j.url) {
        const abs = j.url.charAt(0) === '/' ? new URL(j.url, inst).toString() : j.url;
        return jout({ status: j.status, url: abs, filename: j.filename || '', filesize: j.filesize || 0, via: inst, tried });
      }
      const code0 = (j.error && j.error.code) || j.status || 'unknown';
      const retryable = /youtube\.(login|decipher)|rate_exceeded/.test(code0);
      tried.push({ i: inst, c: code0 });
      if (!retryable) break;
    } catch (e) {
      clearTimeout(t);
      tried.push({ i: inst, c: e && e.name === 'AbortError' ? 'timeout' : 'net' });
    }
   }
  }
  const codes = tried.map(x => x.c);
  let code = 'error.api.all_failed';
  if (codes.some(c => /content\.(video|post)\.unavailable/.test(c))) code = 'error.api.content.video.unavailable';
  else if (codes.some(c => /link\.(unsupported|invalid)/.test(c))) code = 'error.api.link.unsupported';
  else if (codes.some(c => /auth\.jwt/.test(c))) code = 'error.api.auth.jwt.missing';
  else if (codes.every(c => c === 'net' || c === 'timeout')) code = 'error.api.unreachable';
  return jout({ error: { code }, tried });
}

async function proxyFile(u, req, name0) {
  let t;
  try { t = new URL(u); } catch (e) { return new Response('bad url', { status: 400, headers: CORS }); }
  if (!FILE_HOSTS.includes(t.hostname)) return new Response('host not allowed', { status: 400, headers: CORS });
  const inH = { 'User-Agent': UA, Accept: '*/*' };
  const rng = req.headers.get('Range');
  if (rng) inH.Range = rng;
  let r;
  try { r = await fetch(t.toString(), { headers: inH, redirect: 'follow' }); }
  catch (e) { return new Response('upstream failed', { status: 502, headers: CORS }); }
  if (!r.ok && r.status !== 206) return new Response('converter returned ' + r.status, { status: 502, headers: CORS });
  const h = new Headers(CORS);
  ['content-type', 'content-length', 'content-range', 'accept-ranges', 'last-modified'].forEach(k => {
    const v = r.headers.get(k); if (v) h.set(k, v);
  });
  h.set('Cache-Control', 'no-store');
  const name = String(name0 || t.searchParams.get('fn') || 'audio.mp3').replace(/[^\w.\-]+/g, '_').slice(0, 120);
  h.set('Content-Disposition', 'attachment; filename="' + name + '"');
  return new Response(r.body, { status: r.status === 206 ? 206 : 200, headers: h });
}


/* ---------- HLS proxy ----------
 * GET /hls?u=<manifest or segment>  Rewrites a channel's http-only HLS playlist so an
 * https page can play it: playlists are rewritten in place, segments streamed through.
 * Host allowlist keeps this from being an open proxy.
 */
const HLS_HOSTS = ['hqstream.net', 'media.smc-host.com', 'media3.smc-host.com', 'media1.smc-host.com', 'media2.smc-host.com'];

function hlsAllowed(host) {
  return HLS_HOSTS.some(h => host === h || host.endsWith('.' + h));
}

async function proxyHls(u, req) {
  let t;
  try { t = new URL(u); } catch (e) { return new Response('bad url', { status: 400, headers: CORS }); }
  if (!hlsAllowed(t.hostname)) return new Response('host not allowed', { status: 400, headers: CORS });
  let r;
  try { r = await fetch(t.toString(), { headers: { 'User-Agent': UA, Accept: '*/*' }, redirect: 'follow' }); }
  catch (e) { return new Response('upstream failed', { status: 502, headers: CORS }); }
  if (!r.ok) return new Response('upstream ' + r.status, { status: 502, headers: CORS });
  const ct = String(r.headers.get('content-type') || '');
  const isList = /mpegurl|m3u8|text\/plain/i.test(ct) || /\.m3u8(\?|$)/i.test(t.pathname + t.search);
  const self = new URL(req.url).origin + '/hls?u=';
  if (isList) {
    const txt = await r.text();
    const base = t;
    const out = txt.split(/\r?\n/).map(line => {
      const s = line.trim();
      if (!s) return line;
      if (s.charAt(0) === '#') {
        return s.replace(/URI="([^"]+)"/g, (m0, p1) => {
          let abs;
          try { abs = new URL(p1, base).toString(); } catch (e) { return m0; }
          return 'URI="' + self + encodeURIComponent(abs) + '"';
        });
      }
      let abs;
      try { abs = new URL(s, base).toString(); } catch (e) { return line; }
      return self + encodeURIComponent(abs);
    }).join('\n');
    const h = new Headers(CORS);
    h.set('Content-Type', 'application/vnd.apple.mpegurl');
    h.set('Cache-Control', 'no-store');
    return new Response(out, { status: 200, headers: h });
  }
  const h = new Headers(CORS);
  if (ct) h.set('Content-Type', ct);
  const len = r.headers.get('content-length');
  if (len) h.set('Content-Length', len);
  h.set('Cache-Control', 'no-store');
  return new Response(r.body, { status: 200, headers: h });
}

/* ---------- archive.org proxy for the ARCHIVE tab ----------
 * The dashboard's archive search, item pages, thumbnails, playback and downloads all go
 * through this Worker, so a network that blocks archive.org still works: the page never
 * contacts archive.org itself. Only archive.org is ever fetched, and the upstream host and
 * path shape are fixed here, so this is not an open proxy.
 *   GET /ia/search?<beta params>   -> services/search/beta/page_production
 *   GET /ia/adv?<advanced params>  -> advancedsearch.php
 *   GET /ia/meta/<id>              -> metadata/<id>
 *   GET /ia/img/<id>               -> services/img/<id> (thumbnail, streamed)
 *   GET /ia/raw/<id>/<path>        -> download/<id>/<path>, streamed inline, Range aware
 *   GET /ia/dl/<id>/<path>         -> same file as an attachment, with its real file name
 */
const IA_BASE = 'https://archive.org';
const IA_UA = UA;

function iaPart(p) {
  if (!p || p.indexOf('..') >= 0 || p.length > 120 || /[\/\\?#]/.test(p)) return '';
  return p;
}

function iaSplit(pathname, prefix) {
  const rest = pathname.slice(prefix.length);
  if (!rest) return null;
  const parts = rest.split('/');
  let id;
  try { id = decodeURIComponent(parts.shift() || ''); } catch (e) { return null; }
  if (!iaPart(id)) return null;
  let tail = [];
  try { tail = parts.map(decodeURIComponent); } catch (e) { return null; }
  if (!tail.every(iaPart)) return null;
  return { id, path: tail.join('/') };
}

async function iaUpstream(target, req, opts) {
  const inH = { 'User-Agent': IA_UA, Accept: (opts && opts.accept) || '*/*', 'Accept-Language': 'en,ar;q=0.8' };
  const rng = req && req.headers.get('Range');
  if (rng && !(opts && opts.noRange)) inH.Range = rng;
  try {
    return await fetch(target, { headers: inH, redirect: 'follow' });
  } catch (e) {
    return null;
  }
}

async function iaStream(url, req, prefix, attach) {
  const p = iaSplit(url.pathname, prefix);
  if (!p || !p.path) return new Response('bad archive path', { status: 400, headers: CORS });
  const target = IA_BASE + '/download/' + encodeURIComponent(p.id) + '/' + p.path.split('/').map(encodeURIComponent).join('/');
  const r = await iaUpstream(target, req, {});
  if (!r) return new Response('archive unreachable', { status: 502, headers: CORS });
  if (r.status === 401 || r.status === 403) return new Response('file is restricted on archive.org', { status: 403, headers: CORS });
  if (!r.ok && r.status !== 206) return new Response('archive returned ' + r.status, { status: 502, headers: CORS });
  const h = new Headers(CORS);
  ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified'].forEach(function (k) {
    const v = r.headers.get(k); if (v) h.set(k, v);
  });
  if (!h.get('Accept-Ranges')) h.set('Accept-Ranges', 'bytes');
  const name = (p.path.split('/').pop() || 'download').replace(/["\\\r\n]/g, '_');
  h.set('Content-Disposition', (attach ? 'attachment' : 'inline') + '; filename="' + name + '"; filename*=UTF-8\'\'' + encodeURIComponent(name));
  h.set('Cache-Control', attach ? 'private, max-age=0' : 'public, max-age=86400');
  return new Response(r.body, { status: r.status === 206 ? 206 : 200, headers: h });
}

async function iaJson(url, pathname) {
  const qs = url.searchParams.toString();
  const target = IA_BASE + pathname + (qs ? '?' + qs : '');
  const r = await iaUpstream(target, null, { accept: 'application/json' });
  if (!r) return new Response('archive unreachable', { status: 502, headers: CORS });
  if (!r.ok) return new Response('archive returned ' + r.status, { status: 502, headers: CORS });
  const body = await r.text();
  const h = new Headers(CORS);
  h.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(body, { status: 200, headers: h });
}

async function iaImage(url, prefix) {
  const p = iaSplit(url.pathname, prefix);
  if (!p) return new Response('bad archive id', { status: 400, headers: CORS });
  const r = await iaUpstream(IA_BASE + '/services/img/' + encodeURIComponent(p.id), null, {});
  if (!r) return new Response('archive unreachable', { status: 502, headers: CORS });
  if (!r.ok) return new Response('archive returned ' + r.status, { status: r.status === 404 ? 404 : 502, headers: CORS });
  const h = new Headers(CORS);
  ['Content-Type', 'Content-Length', 'ETag', 'Last-Modified'].forEach(function (k) {
    const v = r.headers.get(k); if (v) h.set(k, v);
  });
  h.set('Cache-Control', 'public, max-age=86400');
  return new Response(r.body, { status: 200, headers: h });
}

/* ============================================================
   Cyber dashboard routes (/cy/*)
   Every third-party call the cyber page makes goes through here, so the page
   never talks to a filtered host directly. Fixed-host allowlists only.
   ============================================================ */
const CY_H = { ...CORS, 'Content-Type': 'application/json; charset=utf-8' };

/* ---------- sports scores (ESPN) through the worker, CORS-free for the page ---------- */
const SP_LEAGUES = { 'egy.1': 'soccer', 'esp.1': 'soccer', 'eng.1': 'soccer', 'uefa.champions': 'soccer', 'nfl': 'football' };
async function spScore(url) {
  const lg = url.searchParams.get('league') || '';
  const sport = SP_LEAGUES[lg];
  if (!sport) return cyFail('unknown league', 400);
  let d = url.searchParams.get('date') || '';
  if (!/^\d{8}$/.test(d)) {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-');
    d = p[0] + p[1] + p[2];
  }
  const target = 'https://site.api.espn.com/apis/site/v2/sports/' + sport + '/' + lg + '/scoreboard?dates=' + d;
  try {
    const r = await cyFetch(target, { headers: { Accept: 'application/json' }, timeout: 12000 });
    const txt = await r.text();
    if (!r.ok) return cyJson({ ok: false, error: 'espn HTTP ' + r.status, league: lg, date: d, body: txt.slice(0, 200) }, 502);
    return new Response(txt, { status: 200, headers: CY_H });
  } catch (e) {
    return cyJson({ ok: false, error: 'espn failed: ' + String(e && e.message || e), league: lg, date: d }, 502);
  }
}


/* ---------- read-only archive.org passthrough: GET /ia/pass?u=<encoded absolute URL> ---------- */
const IA_PASS_HOSTS = /^(archive\.org|ia\d+\.us\.archive\.org)$/i;
const IA_PASS_PATHS = ['/details/', '/download/', '/metadata/', '/services/', '/bookreader/', '/includes/', '/static/', '/css/', '/js/', '/images/', '/components/', '/common/', '/favicon.ico'];
const IA_PASS_HTML_CAP = 4 * 1024 * 1024;

function iaPassAbs(u) {
  const s = String(u || '').trim();
  if (!s) return null;
  if (s[0] === '#' || /^(data|mailto|javascript|tel|blob):/i.test(s)) return null;
  if (s.indexOf('/ia/pass?u=') === 0) return null;
  if (s.indexOf('//archive.org/') === 0) return 'https://archive.org' + s.slice(13);
  if (/^\/\/ia\d+\.us\.archive\.org\//i.test(s)) return 'https:' + s;
  if (/^https?:\/\/(archive\.org|ia\d+\.us\.archive\.org)\//i.test(s)) return s.replace(/^http:/i, 'https:');
  if (s[0] === '/' && s[1] !== '/') return 'https://archive.org' + s;
  return null;
}
function iaPassLink(u) {
  const abs = iaPassAbs(u);
  return abs ? '/ia/pass?u=' + encodeURIComponent(abs) : u;
}
function iaPassRewriteHtml(html) {
  let out = html;
  out = out.replace(/(\s(?:src|href|poster|data-src|data-original|data-srcset|action)\s*=\s*")([^"]*)(")/gi, function (m, a, v, b) { return a + iaPassLink(v) + b; });
  out = out.replace(/(\s(?:src|href|poster|data-src|data-original|action)\s*=\s*')([^']*)(')/gi, function (m, a, v, b) { return a + iaPassLink(v) + b; });
  out = out.replace(/(\s(?:srcset|data-srcset)\s*=\s*")([^"]*)(")/gi, function (m, a, v, b) {
    return a + v.split(',').map(function (part) {
      const bits = part.trim().split(/\s+/);
      if (!bits[0]) return part;
      bits[0] = iaPassLink(bits[0]);
      return bits.join(' ');
    }).join(', ') + b;
  });
  out = out.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, function (m, q, v) { return 'url(' + q + iaPassLink(v) + q + ')'; });
  return out;
}
function iaPassRewriteCss(css) {
  return css.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, function (m, q, v) { return 'url(' + q + iaPassLink(v) + q + ')'; });
}
function iaPass(url, req) {
  if (req.method !== 'GET') return new Response('method not allowed', { status: 405, headers: { ...CORS, Allow: 'GET', 'Content-Type': 'text/plain; charset=utf-8' } });
  let t = null;
  try { t = new URL(url.searchParams.get('u') || ''); } catch (e) { t = null; }
  if (!t || t.protocol !== 'https:') return new Response('bad archive url', { status: 400, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } });
  if (!IA_PASS_HOSTS.test(t.hostname)) return new Response('host not allowed', { status: 400, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } });
  const p = t.pathname.toLowerCase();
  if (!IA_PASS_PATHS.some(function (x) { return p.indexOf(x) === 0; })) return new Response('path not allowed', { status: 400, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } });
  const target = 'https://' + t.hostname + t.pathname + t.search;
  return fetch(target, { method: 'GET', redirect: 'follow', headers: { Accept: 'text/html,application/xhtml+xml,text/css,application/json;q=0.9,*/*;q=0.8', 'User-Agent': UA } })
    .then(function (r) {
      const ct = r.headers.get('Content-Type') || 'application/octet-stream';
      if (!r.ok) {
        return new Response('archive.org returned ' + r.status, { status: 502, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
      }
      const isHtml = /text\/html|application\/xhtml/i.test(ct);
      const isCss = /text\/css/i.test(ct);
      if (isHtml || isCss) {
        const len = parseInt(r.headers.get('Content-Length') || '0', 10);
        if (len > IA_PASS_HTML_CAP) return new Response('archive.org page too large', { status: 502, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
        return r.text().then(function (txt) {
          if (txt.length > IA_PASS_HTML_CAP) return new Response('archive.org page too large', { status: 502, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
          const body = isHtml ? iaPassRewriteHtml(txt) : iaPassRewriteCss(txt);
          return new Response(body, { status: 200, headers: { ...CORS, 'Content-Type': ct, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
        });
      }
      return new Response(r.body, { status: 200, headers: { ...CORS, 'Content-Type': ct, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    })
    .catch(function (e) {
      return new Response('archive.org failed', { status: 502, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    });
}

function cyJson(o, status = 200) {
  try { if (o && typeof o === 'object' && !Array.isArray(o) && o.ok === true && !o.fetched_at) o.fetched_at = new Date().toISOString(); } catch (e) { }
  return new Response(JSON.stringify(o), { status, headers: CY_H });
}
function cyFail(msg, status = 502) { return cyJson({ ok: false, error: String(msg) }, status); }

async function cyFetch(url, opt = {}) {
  const h = Object.assign({ 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'en-US,en;q=0.9' }, opt.headers || {});
  return fetch(url, { headers: h, redirect: opt.redirect || 'follow', signal: AbortSignal.timeout(opt.timeout || 12000) });
}

/* KV-backed cache: keeps NVD/KEV/HIBP calls rare enough to stay inside their free limits */
async function cyCache(env, key, ttl, loader, opts) {
  const keepFailures = !(opts && opts.cacheFailures === false);
  const isFail = (v) => !!v && v.ok === false;
  try {
    const raw = await env.NW.get('cy:' + key);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && o.exp > Date.now() && (keepFailures || !isFail(o.v))) {
        try { if (o.v && typeof o.v === 'object' && !Array.isArray(o.v) && o.v.ok !== false && !o.v.fetched_at) o.v.fetched_at = new Date(o.exp - ttl * 1000).toISOString(); } catch (e) { }
        return o.v;
      }
    }
  } catch (e) { }
  const v = await loader();
  try { if (v && typeof v === 'object' && !Array.isArray(v) && v.ok !== false && !v.fetched_at) v.fetched_at = new Date().toISOString(); } catch (e) { }
  if (keepFailures || !isFail(v)) {
    try { await env.NW.put('cy:' + key, JSON.stringify({ exp: Date.now() + ttl * 1000, v }), { expirationTtl: Math.max(120, ttl) }); } catch (e) { }
  }
  return v;
}

/* ---------- threat feeds ---------- */
const CY_FEEDS = {
  thn: 'https://feeds.feedburner.com/TheHackersNews',
  therecord: 'https://therecord.media/feed',
  krebs: 'https://krebsonsecurity.com/feed/',
  securityweek: 'https://www.securityweek.com/feed/',
  cisa: 'https://www.cisa.gov/cybersecurity-advisories/all.xml',
};

async function cyFeed(src, env) {
  const url = CY_FEEDS[src];
  if (!url) return cyJson({ ok: false, error: 'unknown feed' }, 400);
  return cyCache(env, 'feed:' + src, 600, async () => {
    let xml;
    try {
      const r = await cyFetch(url, { headers: { Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.7' } });
      if (!r.ok) return { ok: false, src, error: 'upstream HTTP ' + r.status };
      xml = await r.text();
    } catch (e) { return { ok: false, src, error: String(e && e.message || e) }; }
    let raw = items(xml);
    if (!raw.length) raw = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => m[1]);
    const out = raw.slice(0, 40).map(b => {
      const linkTag = /<link[^>]*href="([^"]+)"/.exec(b);
      return {
        t: strip(tag(b, 'title')),
        l: strip(tag(b, 'link')) || (linkTag ? linkTag[1] : ''),
        d: iso(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated')),
        s: clip(strip(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content')), 300),
      };
    }).filter(x => x.t && x.l);
    return { ok: out.length > 0, src, count: out.length, items: out, error: out.length ? '' : 'feed returned no items' };
  });
}

/* ---------- CISA KEV ---------- */
async function cyKev(env) {
  return cyCache(env, 'kev', 6 * 3600, async () => {
    const r = await cyFetch('https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json');
    if (!r.ok) return { ok: false, error: 'CISA KEV HTTP ' + r.status };
    const j = await r.json();
    const list = (j.vulnerabilities || []).map(v => ({
      id: v.cveID, vendor: v.vendorProject, product: v.product, name: v.vulnerabilityName,
      added: v.dateAdded, due: v.dueDate, ransom: v.knownRansomwareCampaignUse,
      action: clip(v.requiredAction, 200), desc: clip(v.shortDescription, 240),
    }));
    return { ok: true, count: j.count || list.length, version: j.catalogVersion, released: j.dateReleased, items: list };
  });
}

/* ---------- NVD 2.0 ---------- */
const NVD_KEYS = ['cveId', 'keywordSearch', 'cvssV3Severity', 'resultsPerPage', 'startIndex',
  'pubStartDate', 'pubEndDate', 'lastModStartDate', 'lastModEndDate', 'keywordExactMatch', 'noRejected'];

function cyCve(c) {
  const m = c.metrics || {};
  const pick = k => (m[k] || [])[0] || null;
  const v3 = pick('cvssMetricV31') || pick('cvssMetricV30');
  const v2 = pick('cvssMetricV2');
  const sc = v3 ? v3.cvssData : (v2 ? v2.cvssData : null);
  const en = (c.descriptions || []).find(d => d.lang === 'en') || {};
  const cwe = ((c.weaknesses || [])[0] || {}).description || [];
  return {
    id: c.id, published: c.published, modified: c.lastModified, status: c.vulnStatus,
    score: sc ? sc.baseScore : null,
    sev: (v3 && v3.cvssData && v3.cvssData.baseSeverity) || (v2 && v2.baseSeverity) || '',
    desc: clip(en.value || '', 500),
    cwe: (cwe[0] || {}).value || '',
    refs: (c.references || []).slice(0, 4).map(r => r.url),
  };
}

async function cyNvd(url, env) {
  const p = new URLSearchParams();
  for (const k of NVD_KEYS) { const v = url.searchParams.get(k); if (v) p.set(k, v); }
  if (!p.get('resultsPerPage')) p.set('resultsPerPage', '20');
  const qs = p.toString();
  try {
    const data = await cyCache(env, 'nvd:' + qs, 900, async () => {
      let last = '';
      for (let i = 0; i < 3; i++) {
        try {
          const r = await cyFetch('https://services.nvd.nist.gov/rest/json/cves/2.0?' + qs, { headers: { Accept: 'application/json' }, timeout: 20000 });
          if (r.status === 403 || r.status === 429 || r.status === 503) { last = 'NVD busy (HTTP ' + r.status + ')'; await new Promise(x => setTimeout(x, 2500)); continue; }
          if (!r.ok) { last = 'NVD HTTP ' + r.status; break; }
          const j = await r.json();
          return { total: j.totalResults || 0, items: (j.vulnerabilities || []).map(x => cyCve(x.cve)) };
        } catch (e) { last = String(e && e.message || e); await new Promise(x => setTimeout(x, 2000)); }
      }
      /* NVD is blocked from Cloudflare's network right now (HTTP 526 on its origin cert).
         CIRCL (CERT Luxembourg) mirrors the same CVE records, so serve those instead of a dead tab. */
      try {
        const cveId = p.get('cveId');
        const kw = p.get('keywordSearch');
        let items = [];
        if (cveId) {
          const cr = await cyFetch('https://cve.circl.lu/api/cve/' + encodeURIComponent(cveId), { headers: { Accept: 'application/json' }, timeout: 20000 });
          if (cr.ok) {
            const cj = await cr.json();
            const rec = cyCirclRecord(cj);
            if (rec.id) items = [rec];
          } else last = (last ? last + ' | ' : '') + 'CIRCL HTTP ' + cr.status;
        } else if (kw) {
          const cr = await cyFetch('https://cve.circl.lu/api/search/' + encodeURIComponent(kw) + '/' + encodeURIComponent(kw), { headers: { Accept: 'application/json' }, timeout: 20000 });
          if (cr.ok) {
            const cj = await cr.json();
            const res = (cj && cj.results) || {};
            Object.keys(res).forEach(k => {
              const arr = res[k];
              if (!Array.isArray(arr)) return;
              arr.forEach(pair => { const o = Array.isArray(pair) ? pair[1] : pair; if (o && o.id) items.push(cyCirclCve(o)); });
            });
          } else last = (last ? last + ' | ' : '') + 'CIRCL HTTP ' + cr.status;
        } else {
          const br = await cyFetch('https://cve.circl.lu/api/browse/CVE', { headers: { Accept: 'application/json' }, timeout: 20000 });
          if (br.ok) {
            const raw = await br.json();
            const ids = (Array.isArray(raw) ? raw : [])
              .map(x => (/^(cve-\d{4}-\d+)/i.exec(String(x).trim()) || [])[1])
              .filter(Boolean).slice(0, 12);
            const recs = await Promise.all(ids.map(id =>
              cyFetch('https://cve.circl.lu/api/cve/' + id.toUpperCase(), { headers: { Accept: 'application/json' }, timeout: 15000 })
                .then(r => (r.ok ? r.json() : null)).catch(() => null)));
            items = recs.filter(Boolean).map(cyCirclRecord).filter(x => x.id);
          } else last = (last ? last + ' | ' : '') + 'CIRCL browse HTTP ' + br.status;
        }
        const seen = new Set();
        items = items.filter(x => { if (!x.id || seen.has(x.id)) return false; seen.add(x.id); return true; });
        items.sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
        if (items.length) return { ok: true, total: items.length, items: items.slice(0, 60), source: 'circl' };
        last = (last ? last + ' | ' : '') + 'CIRCL returned no records';
      } catch (e) { last = (last ? last + ' | ' : '') + 'CIRCL ' + String(e && e.message || e); }
      return { ok: false, error: last || 'NVD unavailable', items: [] };
    });
    if (data.ok === false) return cyJson(data);
    return cyJson({ ok: true, total: data.total, count: (data.items || []).length, items: data.items || [], source: data.source || 'nvd' });
  } catch (e) { return cyFail(e && e.message || e); }
}

function cyCirclRecord(cj) {
  const meta = (cj && cj.cveMetadata) || {};
  const cna = (cj && cj.containers && cj.containers.cna) || {};
  const dd = (cna.descriptions || []).filter(x => x && x.lang === 'en')[0];
  const mt = (cna.metrics || [])[0] || {};
  const cv = mt.cvssV3_1 || mt.cvssV3_0 || mt.cvssV4_0 || {};
  return {
    id: meta.cveId || '',
    desc: clip((dd && dd.value) || '', 320),
    score: cv.baseScore || '',
    sev: cv.baseSeverity || '',
    published: meta.datePublished || '',
    cwe: ''
  };
}

function cyCirclCve(o) {
  if (!o) return { id: '' };
  const d = (o.descriptions || []).filter(x => x && x.lang === 'en')[0];
  const m = o.metrics || {};
  const pick = (k) => { const a = m[k]; if (Array.isArray(a) && a[0] && a[0].cvssData) return a[0].cvssData; return null; };
  const cd = pick('cvssMetricV31') || pick('cvssMetricV30') || pick('cvssMetricV2');
  const w = (m.cvssMetricV31 || m.cvssMetricV30 || [])[0];
  const score = (cd && cd.baseScore) || (typeof o.cvss === 'number' ? o.cvss : '') || '';
  return {
    id: o.id || '',
    desc: clip((d && d.value) || o.summary || '', 320),
    score: score,
    sev: (w && w.cvssData && w.cvssData.baseSeverity) || (cd && cd.baseSeverity) || '',
    published: o.published || o.Published || '',
    cwe: (Array.isArray(o.cwe) ? o.cwe[0] : (o.cwe || '')) || ''
  };
}

/* ---------- ransomware.live (v2) ---------- */
const CY_RANSOM_DISCLAIMER = 'دي إعلانات العصابات نفسها على صفحاتها، مش تأكيد مستقل إن الهجوم حصل.';
const CY_COUNTRY = {
  egypt: 'EG', eg: 'EG', saudi: 'SA', sa: 'SA', uae: 'AE', emirates: 'AE', ae: 'AE', qatar: 'QA', qa: 'QA',
  kuwait: 'KW', kw: 'KW', bahrain: 'BH', bh: 'BH', oman: 'OM', om: 'OM', jordan: 'JO', jo: 'JO',
  morocco: 'MA', ma: 'MA', algeria: 'DZ', dz: 'DZ', tunisia: 'TN', tn: 'TN', libya: 'LY', ly: 'LY',
  iraq: 'IQ', iq: 'IQ', lebanon: 'LB', lb: 'LB', syria: 'SY', sy: 'SY', sudan: 'SD', sd: 'SD',
  'united states': 'US', usa: 'US', us: 'US', 'united kingdom': 'GB', uk: 'GB', gb: 'GB',
  france: 'FR', fr: 'FR', germany: 'DE', de: 'DE', india: 'IN', in: 'IN', canada: 'CA', ca: 'CA'
};
async function cyRansom(pathname, url) {
  const sub = decodeURIComponent(pathname.slice('/cy/ransom/'.length)).replace(/^\/+|\/+$/g, '');
  if (!sub) return cyJson({ ok: false, error: 'missing ransomware path' }, 400);
  const seg = sub.split('/');
  const head = seg[0].toLowerCase();
  let target = null;
  if (head === 'recentvictims' || head === 'recentcyberattacks' || head === 'groups' || head === 'press') {
    target = 'https://api.ransomware.live/v2/' + head;
  } else if (head === 'countryvictims') {
    const raw = (seg[1] || '').toLowerCase().trim();
    const cc = (CY_COUNTRY[raw] || raw).toUpperCase();
    if (!/^[A-Z]{2}$/.test(cc)) return cyJson({ ok: false, error: 'bad country: ' + (seg[1] || '') + ' (استخدم كود من حرفين زي EG)' }, 400);
    target = 'https://api.ransomware.live/v2/countryvictims/' + cc;
  } else if (head === 'groupvictims') {
    const g = (seg[1] || '').trim();
    if (!/^[a-zA-Z0-9._-]{2,60}$/.test(g)) return cyJson({ ok: false, error: 'bad group name' }, 400);
    target = 'https://api.ransomware.live/v2/groupvictims/' + encodeURIComponent(g);
  } else if (head === 'searchvictims') {
    const q = (seg[1] || '').trim();
    if (!/^[a-zA-Z0-9 ._-]{2,60}$/.test(q)) return cyJson({ ok: false, error: 'bad search term' }, 400);
    target = 'https://api.ransomware.live/v2/searchvictims/' + encodeURIComponent(q);
  } else {
    return cyJson({ ok: false, error: 'unknown ransomware path: ' + head, paths: ['recentvictims', 'countryvictims/<EG|egypt>', 'groupvictims/<group>', 'searchvictims/<term>'] }, 400);
  }
  try {
    const r = await cyFetch(target, { headers: { Accept: 'application/json' }, timeout: 15000 });
    const text = await r.text();
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (!r.ok) return cyJson({ ok: false, error: 'ransomware.live HTTP ' + r.status, url: target, body: clip(text, 200) });
    let j;
    try { j = JSON.parse(text); } catch (e) {
      return cyJson({ ok: false, error: 'ransomware.live sent non-JSON (HTTP ' + r.status + ', ' + ct + ')', url: target, body: clip(text, 200) });
    }
    const n = Array.isArray(j) ? j.length : (j && typeof j === 'object' ? 1 : 0);
    return cyJson({ ok: true, path: head, count: n, disclaimer: CY_RANSOM_DISCLAIMER, data: j });
  } catch (e) { return cyFail(e && e.message || e); }
}

/* ---------- DNS / RDAP / crt.sh / IP ---------- */
const CY_DNS_TYPES = new Set(['A', 'AAAA', 'MX', 'TXT', 'NS', 'SOA', 'CNAME', 'CAA', 'SRV', 'PTR', 'DS']);
async function cyDns(url) {
  const name = (url.searchParams.get('name') || '').trim();
  const type = (url.searchParams.get('type') || 'A').toUpperCase();
  if (!/^[a-zA-Z0-9._\-]+$/.test(name)) return cyJson({ ok: false, error: 'bad name' }, 400);
  if (!CY_DNS_TYPES.has(type)) return cyJson({ ok: false, error: 'bad type' }, 400);
  try {
    const r = await cyFetch('https://dns.google/resolve?name=' + encodeURIComponent(name) + '&type=' + type, { headers: { Accept: 'application/dns-json' } });
    if (!r.ok) return cyJson({ ok: false, error: 'dns.google HTTP ' + r.status });
    const j = await r.json();
    return cyJson({ ok: true, name, type, status: j.Status, answers: j.Answer || [], authority: j.Authority || [] });
  } catch (e) { return cyFail(e && e.message || e); }
}

async function cyRdap(url) {
  const d = (url.searchParams.get('d') || '').trim();
  const ip = (url.searchParams.get('ip') || '').trim();
  let targets = [];
  if (d) {
    if (!/^[a-zA-Z0-9.\-]+$/.test(d)) return cyJson({ ok: false, error: 'bad domain' }, 400);
    targets = ['https://rdap.org/domain/' + encodeURIComponent(d), 'https://rdap.net/domain/' + encodeURIComponent(d)];
  } else if (ip) {
    if (!/^[a-fA-F0-9:.]+$/.test(ip)) return cyJson({ ok: false, error: 'bad ip' }, 400);
    targets = ['https://rdap.org/ip/' + encodeURIComponent(ip), 'https://rdap.net/ip/' + encodeURIComponent(ip)];
  } else return cyJson({ ok: false, error: 'need d or ip' }, 400);
  let last = '';
  for (const target of targets) {
    for (let i = 0; i < 2; i++) {
      try {
        const r = await cyFetch(target, { headers: { Accept: 'application/rdap+json' }, timeout: 15000 });
        if (r.status === 429 || r.status === 503) { last = 'RDAP مشغول (HTTP ' + r.status + ')'; await new Promise(x => setTimeout(x, 1500)); continue; }
        const text = await r.text();
        if (!r.ok) { last = 'RDAP HTTP ' + r.status; break; }
        let j; try { j = JSON.parse(text); } catch (e) { last = 'bad RDAP json'; break; }
        return cyJson({ ok: true, via: new URL(target).hostname, rdap: j });
      } catch (e) { last = String(e && e.message || e); await new Promise(x => setTimeout(x, 800)); }
    }
  }
  return cyJson({ ok: false, error: last || 'RDAP unavailable' });
}

async function cyCrtsh(url, env) {
  const d = (url.searchParams.get('d') || '').trim().toLowerCase();
  if (!/^[a-z0-9.\-]+$/.test(d)) return cyJson({ ok: false, error: 'bad domain' }, 400);
  const cached = await cyCache(env, 'crt3:' + d, 6 * 3600, async () => {
    const tries = [
      ['https://crt.sh/?q=' + encodeURIComponent('%.' + d) + '&output=json&deduplicate=Y', 20000],
      ['https://crt.sh/?q=' + encodeURIComponent('%.' + d) + '&output=json&deduplicate=Y&exclude=expired', 12000],
    ];
    let last = '';
    for (const [target, to] of tries) {
      try {
        const r = await cyFetch(target, { headers: { Accept: 'application/json' }, timeout: to });
        if (!r.ok) { last = 'crt.sh HTTP ' + r.status; continue; }
        const text = await r.text();
        if (!text.trim().startsWith('[')) { last = 'crt.sh returned no JSON'; continue; }
        const j = JSON.parse(text);
        const certs = j.map(c => ({ id: c.serial_number, issuer: c.issuer_name, name: c.name_value, not_before: c.not_before, not_after: c.not_after }));
        const names = new Set();
        for (const c of certs) String(c.name).split('\n').forEach(n => { n = n.trim().toLowerCase(); if (n && !n.startsWith('*')) names.add(n); });
        return { ok: true, certs: certs.slice(0, 200), total: certs.length, subdomains: [...names].sort().slice(0, 300) };
      } catch (e) { last = String(e && e.message || e); }
    }
    try {
      const r2 = await cyFetch('https://api.certspotter.com/v1/issuances?domain=' + encodeURIComponent(d) + '&include_subdomains=true&expand=dns_names', { headers: { Accept: 'application/json' }, timeout: 15000 });
      if (r2.ok) {
        const j2 = await r2.json();
        if (Array.isArray(j2) && j2.length) {
          const certs = j2.map(c => ({ id: c.id, issuer: (c.issuer || {}).name, name: (c.dns_names || []).join('\n'), not_before: c.not_before, not_after: c.not_after }));
          const names = new Set();
          for (const c of certs) String(c.name).split('\n').forEach(n => { n = n.trim().toLowerCase(); if (n && !n.startsWith('*')) names.add(n); });
          return { ok: true, source: 'certspotter', certs: certs.slice(0, 200), total: certs.length, subdomains: [...names].sort().slice(0, 300) };
        }
        last = (last ? last + ' | ' : '') + 'certspotter returned no certificates';
      } else last = (last ? last + ' | ' : '') + 'certspotter HTTP ' + r2.status;
    } catch (e) { last = (last ? last + ' | ' : '') + 'certspotter: ' + String(e && e.message || e); }
    return { ok: false, error: last || 'مصدر الشهادات مش متاح' };
  });
  return cyJson(cached);
}

/* ip-api.com supplies the fields api.ip.sb does not return: lat, lon, timezone, mobile, proxy, hosting.
   Its free endpoint is http only, so the call stays server-side. Any failure leaves the geo object untouched. */
async function geoMerge(ip, g) {
  try {
    const u = 'http://ip-api.com/json/' + encodeURIComponent(ip) + '?fields=status,country,regionName,city,lat,lon,timezone,isp,org,as,mobile,proxy,hosting,query';
    const r = await cyFetch(u, { headers: { Accept: 'application/json' }, timeout: 8000 });
    if (!r.ok) return g;
    const j = await r.json();
    if (!j || j.status !== 'success') return g;
    const out = Object.assign({}, g);
    if (typeof j.lat === 'number' && isFinite(j.lat)) out.lat = j.lat;
    if (typeof j.lon === 'number' && isFinite(j.lon)) out.lon = j.lon;
    if (typeof j.timezone === 'string' && j.timezone) out.timezone = j.timezone;
    if (typeof j.mobile === 'boolean') out.mobile = j.mobile;
    if (typeof j.proxy === 'boolean') out.proxy = j.proxy;
    if (typeof j.hosting === 'boolean') out.hosting = j.hosting;
    return out;
  } catch (e) { return g; }
}
/* ---------- ping: does the address answer a TCP connect? reachability only ---------- */
function cyPingReserved(ip) {
  const s = String(ip).toLowerCase();
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (v4) {
    const o = [+v4[1], +v4[2], +v4[3], +v4[4]];
    if (o.some(x => x > 255)) return true;
    const a = o[0], b = o[1], c = o[2];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a >= 224) return true;
    return false;
  }
  if (s.indexOf(':') >= 0) {
    if (s === '::' || s === '::1') return true;
    if (/^f[cd]/.test(s)) return true;
    if (/^fe[89ab]/.test(s)) return true;
    if (/^ff/.test(s)) return true;
    return false;
  }
  return true;
}
async function cyPingPort(ip, port, timeoutMs) {
  const t0 = Date.now();
  let sock = null, tls = null;
  try {
    sock = connect({ hostname: ip, port: port });
    await Promise.race([
      sock.opened,
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), timeoutMs))
    ]);
    const ms = Date.now() - t0;
    let http = null;
    let stream = sock;
    if (port === 443) {
      try {
        tls = sock.startTls();
        await Promise.race([
          tls.opened,
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), Math.max(600, timeoutMs - ms)))
        ]);
        stream = tls;
      } catch (e) { stream = null; }
    }
    if (stream) {
      try {
        const w = stream.writable.getWriter();
        const r = stream.readable.getReader();
        await w.write(new TextEncoder().encode('HEAD / HTTP/1.1\r\nHost: ' + ip + '\r\nUser-Agent: NightWavePing/1.0\r\nAccept: */*\r\nConnection: close\r\n\r\n'));
        const chunk = await Promise.race([
          r.read(),
          new Promise((_, rej) => setTimeout(() => rej(new Error('read timeout')), Math.max(600, timeoutMs - (Date.now() - t0))))
        ]);
        if (chunk && chunk.value) {
          const head = new TextDecoder().decode(chunk.value.slice(0, 160));
          const m = /^HTTP\/\d(?:\.\d)?\s+(\d{3})/.exec(head);
          if (m) http = parseInt(m[1], 10);
        }
      } catch (e) { }
    }
    try { if (tls) tls.close(); } catch (e) { }
    try { sock.close(); } catch (e) { }
    return { status: 'answered', http: http, ms: ms };
  } catch (e) {
    const ms = Date.now() - t0;
    try { if (tls) tls.close(); } catch (x) { }
    try { if (sock) sock.close(); } catch (x) { }
    const msg = String((e && e.message) || e);
    if (/proxy request failed|cannot connect to the specified address|looks like you/i.test(msg)) {
      return { status: 'blocked', http: null, ms: ms, note: msg.slice(0, 160) };
    }
    if (/timeout/i.test(msg)) return { status: 'timeout', http: null, ms: ms, note: msg.slice(0, 80) };
    if (/refused|reset|closed|unreachable|disallowed|network|failed/i.test(msg)) return { status: 'refused', http: null, ms: ms, note: msg.slice(0, 80) };
    return { status: 'timeout', http: null, ms: ms, note: msg.slice(0, 80) };
  }
}
async function cyPingFetch(ip, port, timeoutMs) {
  const t0 = Date.now();
  try {
    const r = await fetch((port === 443 ? 'https://' : 'http://') + ip + '/', {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': 'NightWavePing/1.0', Accept: '*/*' },
      signal: AbortSignal.timeout(timeoutMs)
    });
    return { status: 'answered', http: r.status, ms: Date.now() - t0 };
  } catch (e) {
    const ms = Date.now() - t0;
    const msg = String((e && e.message) || e);
    if (/timeout|timed out/i.test(msg)) return { status: 'timeout', http: null, ms: ms, note: msg.slice(0, 80) };
    if (/cert|tls|ssl|handshake|self.signed|verify/i.test(msg)) return { status: 'answered', http: null, ms: ms, note: 'tcp answered, tls handshake rejected' };
    return { status: 'refused', http: null, ms: ms, note: msg.slice(0, 80) };
  }
}
async function cyPing(url) {
  const ip = (url.searchParams.get('ip') || '').trim().replace(/^\[|\]$/g, '');
  if (!ip || !/^[0-9a-fA-F:.]+$/.test(ip)) return cyJson({ ok: false, error: 'bad ip' }, 400);
  if (cyPingReserved(ip)) {
    return cyJson({ ok: false, ip: ip, blocked: true, error: 'العنوان في نطاق خاص أو محلي أو محجوز (' + ip + ') — مفيش فحص.' }, 400);
  }
  const ms = 4000;
  const probe = async (port) => {
    const a = await cyPingPort(ip, port, ms);
    if (a.status === 'blocked') return await cyPingFetch(ip, port, ms);
    return a;
  };
  const r = await Promise.all([probe(443), probe(80)]);
  const answers = r[0].status === 'answered' || r[1].status === 'answered';
  const blocked = r[0].status === 'blocked' && r[1].status === 'blocked';
  return cyJson({
    ok: true, ip: ip,
    port443: r[0], port80: r[1],
    answers: answers, blocked: blocked,
    note: 'قياس وصول على مستوى TCP بس، محاولة واحدة لكل منفذ. لو الاتنين timeout فمعناه إن مفيش رد خلال 4 ثواني — مش دليل إن الهدف واقع.'
  });
}
async function cyGeo(url) {
  const ip = (url.searchParams.get('ip') || '').trim();
  if (!/^[a-fA-F0-9:.]+$/.test(ip)) return cyJson({ ok: false, error: 'bad ip' }, 400);
  const tries = [
    ['api.ip.sb', 'https://api.ip.sb/geoip/' + encodeURIComponent(ip), j => ({ ok: !!j.ip, ip: j.ip, country: j.country, code: j.country_code, region: j.region, city: j.city, isp: j.isp, org: j.organization, asn: j.asn })],
    ['ipwho.is', 'https://ipwho.is/' + encodeURIComponent(ip), j => ({ ok: !!j.success, ip: j.ip, country: j.country, code: j.country_code, region: j.region, city: j.city, isp: (j.connection || {}).isp, org: (j.connection || {}).org, asn: (j.connection || {}).asn })],
    ['freeipapi.com', 'https://freeipapi.com/api/json/' + encodeURIComponent(ip), j => ({ ok: !!j.ipAddress, ip: j.ipAddress, country: j.countryName, code: j.countryCode, region: j.regionName, city: j.cityName, isp: '', org: '', asn: '' })],
  ];
  const errs = [];
  for (const [name, target, norm] of tries) {
    try {
      const r = await cyFetch(target, { headers: { Accept: 'application/json' }, timeout: 10000 });
      if (!r.ok) { errs.push(name + ' HTTP ' + r.status); continue; }
      const j = await r.json();
      const g = norm(j);
      if (g.ok) return cyJson({ ok: true, source: name, geo: await geoMerge(ip, g) });
      errs.push(name + ': ' + (j.message || 'no data'));
    } catch (e) { errs.push(name + ': ' + String(e && e.message || e)); }
  }
  return cyJson({ ok: false, error: errs.join(' | ') });
}


/* ---------- pentest: TCP connect scan via cloudflare:sockets ---------- */
const PT_BLOCK_PORTS = [25];
function ptV4Private(ip) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return false;
  const a = +m[1], b = +m[2];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}
function ptV6Private(ip) {
  const s = String(ip).toLowerCase();
  return s === '::1' || s.startsWith('fc') || s.startsWith('fd') || s.startsWith('fe80');
}
async function ptResolve(host) {
  const out = { a: [], aaaa: [] };
  for (const t of ['A', 'AAAA']) {
    try {
      const r = await cyFetch('https://dns.google/resolve?name=' + encodeURIComponent(host) + '&type=' + t, { headers: { Accept: 'application/dns-json' }, timeout: 8000 });
      if (!r.ok) continue;
      const j = await r.json();
      (j.Answer || []).forEach(x => { if (x.type === 1) out.a.push(x.data); if (x.type === 28) out.aaaa.push(x.data); });
    } catch (e) { }
  }
  return out;
}
async function ptPort(ip, port, timeoutMs) {
  const t0 = Date.now();
  let sock = null;
  try {
    sock = connect({ hostname: ip, port: port });
    await Promise.race([
      sock.opened,
      new Promise((_, rej) => setTimeout(() => rej(new Error('connect timeout')), timeoutMs))
    ]);
    const ms = Date.now() - t0;
    try { sock.close(); } catch (e) { }
    return { port: port, state: 'open', ms: ms };
  } catch (e) {
    const ms = Date.now() - t0;
    try { if (sock) sock.close(); } catch (x) { }
    const msg = String((e && e.message) || e);
    if (/timeout/i.test(msg)) return { port: port, state: 'filtered', ms: ms };
    if (/refused|reset|closed|unreachable|network|failed|disallowed/i.test(msg)) return { port: port, state: 'closed', ms: ms, note: msg.slice(0, 70) };
    return { port: port, state: 'filtered', ms: ms, note: msg.slice(0, 70) };
  }
}
async function ptScan(url) {
  const host = (url.searchParams.get('host') || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!/^[a-z0-9][a-z0-9.\-]{1,252}$/.test(host)) return cyJson({ ok: false, error: 'bad host' }, 400);
  let ip = (url.searchParams.get('ip') || '').trim();
  if (!ip) {
    const r = await ptResolve(host);
    ip = (r.a || [])[0] || (r.aaaa || [])[0] || '';
    if (!ip) return cyJson({ ok: false, error: 'الاسم مش بيتحلش لـ IP من شبكة الوركر' });
  }
  if (ptV4Private(ip) || ptV6Private(ip)) {
    return cyJson({ ok: false, blocked: true, ip: ip, error: 'الهدف في نطاق خاص أو محلي (' + ip + ') — مفيش فحص.' });
  }
  const from = Math.max(1, Math.min(65535, parseInt(url.searchParams.get('from') || '1', 10) || 1));
  const count = Math.max(1, Math.min(40, parseInt(url.searchParams.get('count') || '30', 10) || 30));
  const timeoutMs = Math.max(400, Math.min(8000, parseInt(url.searchParams.get('t') || '2000', 10) || 2000));
  const blocked = [];
  const queue = [];
  const pl = (url.searchParams.get('ports') || '').split(',').map(x => parseInt(x, 10)).filter(x => x >= 1 && x <= 65535);
  const list = pl.length ? pl.slice(0, 40) : (() => { const a = []; for (let p = from; p < from + count && p <= 65535; p++) a.push(p); return a; })();
  for (const p of list) {
    if (PT_BLOCK_PORTS.indexOf(p) >= 0) blocked.push({ port: p, state: 'blocked', ms: 0 });
    else queue.push(p);
  }
  const results = blocked.slice();
  const t0 = Date.now();
  async function lane() {
    while (queue.length) {
      const p = queue.shift();
      results.push(await ptPort(ip, p, timeoutMs));
    }
  }
  const lanes = [];
  for (let i = 0; i < 6; i++) lanes.push(lane());
  await Promise.all(lanes);
  results.sort((a, b) => a.port - b.port);
  return cyJson({
    ok: true, host: host, ip: ip, from: from, count: count, took: Date.now() - t0,
    ports: results, blockedPorts: PT_BLOCK_PORTS,
    note: 'connect scan من الوركر: 6 اتصالات متزامنة كحد أقصى، المنفذ 25 محجوب عند Cloudflare'
  });
}


/* ---------- pentest: web checks (headers, cookies, TLS, DNS, exposed files) ---------- */
const PT_SEC_HEADERS = [
  ['strict-transport-security', 'HSTS'],
  ['content-security-policy', 'CSP'],
  ['x-frame-options', 'X-Frame-Options'],
  ['x-content-type-options', 'X-Content-Type-Options'],
  ['referrer-policy', 'Referrer-Policy'],
  ['permissions-policy', 'Permissions-Policy'],
  ['cross-origin-opener-policy', 'COOP'],
  ['cross-origin-resource-policy', 'CORP']
];
const PT_PATHS = ['/.env', '/.git/config', '/.git/HEAD', '/robots.txt', '/sitemap.xml', '/.well-known/security.txt', '/admin', '/wp-login.php', '/server-status', '/backup.zip', '/config.json', '/phpinfo.php', '/.DS_Store', '/api', '/graphql'];

function ptHostOf(url) {
  return (url.searchParams.get('host') || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
}
function ptHostOk(host) { return /^[a-z0-9][a-z0-9.\-]{1,252}$/.test(host); }

async function ptGuard(host) {
  if (!ptHostOk(host)) return { error: 'bad host' };
  const r = await ptResolve(host);
  const ip = (r.a || [])[0] || (r.aaaa || [])[0] || '';
  if (!ip) return { error: 'الاسم مش بيتحلش لـ IP من شبكة الوركر' };
  if (ptV4Private(ip) || ptV6Private(ip)) return { blocked: true, ip: ip, error: 'الهدف في نطاق خاص أو محلي (' + ip + ') — مفيش فحص.' };
  return { ip: ip, dns: r };
}

async function ptHopChain(start, maxHops) {
  const chain = [];
  let cur = start, last = null;
  for (let i = 0; i < maxHops; i++) {
    const t0 = Date.now();
    let r;
    try {
      r = await fetch(cur, {
        redirect: 'manual',
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; NightWaveCheck/1.0)', accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
        signal: AbortSignal.timeout(12000)
      });
    } catch (e) {
      chain.push({ url: cur, status: 0, ms: Date.now() - t0, error: String(e && e.message || e) });
      return { chain: chain, last: null, finalUrl: cur, failed: true };
    }
    const loc = r.headers.get('location') || null;
    chain.push({ url: cur, status: r.status, ms: Date.now() - t0, location: loc });
    last = r;
    if (r.status >= 300 && r.status < 400 && loc) {
      try { cur = new URL(loc, cur).href; } catch (e) { break; }
      continue;
    }
    break;
  }
  return { chain: chain, last: last, finalUrl: cur };
}

function ptCookieFlags(list) {
  return (list || []).map(function (raw) {
    const parts = raw.split(';').map(function (x) { return x.trim(); });
    const name = (parts[0] || '').split('=')[0];
    const low = raw.toLowerCase();
    return {
      name: name,
      secure: low.indexOf('secure') >= 0,
      httpOnly: low.indexOf('httponly') >= 0,
      sameSite: (/(^|;)\s*samesite=([a-z]+)/i.exec(raw) || [])[2] || null
    };
  });
}


const PT_SLD = ['co.uk', 'org.uk', 'ac.uk', 'com.au', 'co.jp', 'com.br', 'co.za', 'com.tr', 'com.eg', 'co.il', 'com.sa', 'com.ae'];
function ptParent(host) {
  const p = host.split('.');
  if (p.length < 3) return host;
  const last2 = p.slice(-2).join('.');
  if (PT_SLD.indexOf(last2) >= 0) return p.slice(-3).join('.');
  return last2;
}
async function ptCt(domain) {
  const r = await fetch('https://api.certspotter.com/v1/issuances?domain=' + encodeURIComponent(domain) + '&include_subdomains=false&expand=dns_names&expand=issuer&expand=not_after', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) return [];
  const arr = await r.json().catch(function () { return []; });
  return Array.isArray(arr) ? arr : [];
}
async function ptCrtsh(domain) {
  try {
    const r = await fetch('https://crt.sh/?q=' + encodeURIComponent(domain) + '&output=json&exclude=expired', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return [];
    const arr = await r.json().catch(function () { return []; });
    if (!Array.isArray(arr)) return [];
    return arr.map(function (x) {
      return { dns_names: String(x.name_value || '').split('\n'), issuer: { name: x.issuer_name || '' }, not_after: x.not_after || '' };
    });
  } catch (e) { return []; }
}
async function ptTls(host) {
  let list = await ptCt(host);
  let src = 'سجلات الشفافية (Cert Spotter)';
  if (!list.length) { list = await ptCrtsh(host); if (list.length) src = 'سجلات الشفافية (crt.sh)'; }
  let scope = 'host';
  if (!list.length) {
    const parent = ptParent(host);
    if (parent !== host) {
      const wild = '*.' + parent;
      list = (await ptCt(parent)).filter(function (c) { return (c.dns_names || []).indexOf(wild) >= 0; });
      if (!list.length) { list = (await ptCrtsh(parent)).filter(function (c) { return (c.dns_names || []).indexOf(wild) >= 0; }); if (list.length) src = 'سجلات الشفافية (crt.sh)'; }
      scope = 'wildcard:' + parent;
    }
  }
  if (!list.length) return null;
  list.sort(function (a, b) { return String(b.not_after || '').localeCompare(String(a.not_after || '')); });
  const c = list[0];
  const days = c.not_after ? Math.round((new Date(c.not_after).getTime() - Date.now()) / 86400000) : null;
  return {
    issuer: (c.issuer && (c.issuer.friendly_name || c.issuer.name)) || '',
    notAfter: c.not_after || '',
    daysLeft: days,
    dnsNames: (c.dns_names || []).slice(0, 12),
    scope: scope,
    source: src
  };
}

async function ptWeb(url) {
  const host = ptHostOf(url);
  const g = await ptGuard(host);
  if (g.error) return cyJson({ ok: false, blocked: !!g.blocked, ip: g.ip || '', error: g.error }, g.blocked ? 400 : 400);

  const out = { ok: true, host: host, ip: g.ip, when: new Date().toISOString() };

  const http = await ptHopChain('http://' + host + '/', 4);
  out.http = { chain: http.chain, finalUrl: http.finalUrl };

  const https = await ptHopChain('https://' + host + '/', 5);
  out.https = { chain: https.chain, finalUrl: https.finalUrl };

  const r = https.last;
  if (!r) {
    out.reachable = false;
    out.error = 'الهدف ماردّش على HTTPS من شبكة الوركر.';
    return cyJson(out);
  }
  out.reachable = true;
  out.status = r.status;

  const h = {};
  r.headers.forEach(function (v, k) { h[k.toLowerCase()] = v; });
  out.headers = h;
  out.server = h['server'] || '';
  out.poweredBy = h['x-powered-by'] || '';

  out.security = PT_SEC_HEADERS.map(function (pair) {
    return { name: pair[1], key: pair[0], present: !!h[pair[0]], value: h[pair[0]] || '' };
  });
  out.missing = out.security.filter(function (x) { return !x.present; }).map(function (x) { return x.name; });

  let cookies = [];
  try { if (typeof r.headers.getSetCookie === 'function') cookies = r.headers.getSetCookie(); } catch (e) { cookies = []; }
  if (!cookies.length && h['set-cookie']) cookies = [h['set-cookie']];
  out.cookies = ptCookieFlags(cookies);

  const ct = (h['content-type'] || '').toLowerCase();
  if (/text|html|json|xml/.test(ct)) {
    try {
      const body = await r.text();
      const title = (/<title[^>]*>([\s\S]{0,200}?)<\/title>/i.exec(body) || [])[1] || '';
      const gen = (/<meta[^>]+name=["']generator["'][^>]+content=["']([^"']{0,80})/i.exec(body) || [])[1] || '';
      out.title = title.trim();
      out.generator = gen.trim();
      out.bytes = body.length;
      out.tech = [];
      if (gen) out.tech.push(gen.trim());
      if (h['cf-ray']) out.tech.push('Cloudflare');
      if (h['x-vercel-id'] || h['x-vercel-cache']) out.tech.push('Vercel');
      if (h['x-amz-cf-id']) out.tech.push('CloudFront');
      if (h['x-github-request-id']) out.tech.push('GitHub Pages');
      if (/^nginx/i.test(h['server'] || '')) out.tech.push('nginx');
      if (/^apache/i.test(h['server'] || '')) out.tech.push('Apache');
      if (/^AmazonS3/i.test(h['server'] || '')) out.tech.push('S3');
      if (out.poweredBy) out.tech.push(out.poweredBy);
      out.tech = out.tech.filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    } catch (e) { out.bodyError = String(e && e.message || e); }
  }

  try { out.tls = await ptTls(host); } catch (e) { out.tlsError = String(e && e.message || e); }

  return cyJson(out);
}

async function ptDoh(name, type) {
  try {
    const r = await fetch('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(name) + '&type=' + type, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(9000) });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.Answer || []).map(function (a) { return String(a.data || '').replace(/^"|"$/g, ''); });
  } catch (e) { return []; }
}

async function ptDns(url) {
  const host = ptHostOf(url);
  const g = await ptGuard(host);
  if (g.error) return cyJson({ ok: false, blocked: !!g.blocked, ip: g.ip || '', error: g.error }, 400);
  const types = ['A', 'AAAA', 'MX', 'NS', 'TXT', 'CAA'];
  const out = { ok: true, host: host, ip: g.ip, records: {} };
  const res = await Promise.all(types.map(function (t) { return ptDoh(host, t); }));
  types.forEach(function (t, i) { out.records[t] = res[i]; });
  const dmarc = await ptDoh('_dmarc.' + host, 'TXT');
  out.records.DMARC = dmarc;
  const txt = out.records.TXT || [];
  out.spf = txt.filter(function (x) { return /^v=spf1/i.test(x); });
  out.dmarc = dmarc.filter(function (x) { return /^v=DMARC1/i.test(x); });
  const dnssec = await ptDoh(host, 'DNSKEY');
  out.dnssec = dnssec.length > 0;
  return cyJson(out);
}

async function ptPathOne(base, p, timeoutMs) {
  const t0 = Date.now();
  try {
    const r = await fetch(base + p, {
      redirect: 'manual',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; NightWaveCheck/1.0)' },
      signal: AbortSignal.timeout(timeoutMs)
    });
    let text = '';
    try { text = (await r.text()).slice(0, 8000); } catch (e) { text = ''; }
    return {
      path: p, status: r.status, bytes: text.length, type: (r.headers.get('content-type') || '').split(';')[0],
      location: r.headers.get('location') || '', body: text, ms: Date.now() - t0
    };
  } catch (e) {
    return { path: p, status: 0, bytes: 0, type: '', location: '', body: '', ms: Date.now() - t0, error: String(e && e.message || e) };
  }
}

function ptNorm(t) {
  return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/* Verdict rules for one probed path.
   exposed  : 2xx with a real body that is neither the soft-404 baseline, nor a login page, nor an error page
   redirect : 301/302/303/307/308 — reported with its Location, never as exposure
   protected: 401/403
   login    : 2xx login form (/wp-login.php and friends) — an attack surface to consider, not an exposed file
   notfound : matches the site's soft-404 baseline
   error    : 2xx/5xx generic error page
   other    : anything else, reported with its status */
function ptVerdict(row, baseline) {
  const st = row.status || 0;
  const body = row.body || '';
  if (st >= 300 && st < 400 && row.location) return 'redirect';
  if (st === 401 || st === 403) return 'protected';
  const baseBody = baseline ? (baseline.body || '') : '';
  const baseLen = baseline ? (baseline.bytes || 0) : 0;
  const soft = baseline && (
    (st === baseline.status && Math.abs((row.bytes || 0) - baseLen) < 64) ||
    (baseBody && ptNorm(body) === ptNorm(baseBody)) ||
    (baseBody && ptNorm(baseBody).length > 40 && ptNorm(body).indexOf(ptNorm(baseBody).slice(0, 120)) >= 0)
  );
  if (soft) return 'notfound';
  if (st >= 200 && st < 300) {
    if (/type=["']?password["']?/i.test(body) && /<form/i.test(body)) return 'login';
    if (/wp-login|signin|sign-in|log\s*in|تسجيل الدخول/i.test(body) && /<form|password/i.test(body)) return 'login';
    if (/\b(404|403)\b|not found|access denied|forbidden|page not found|خطأ|غير موجودة/i.test(body) && body.length < 1200) return 'error';
    return 'exposed';
  }
  if (st >= 500) return 'error';
  return 'other';
}

async function ptPaths(url) {
  const host = ptHostOf(url);
  const g = await ptGuard(host);
  if (g.error) return cyJson({ ok: false, blocked: !!g.blocked, ip: g.ip || '', error: g.error }, 400);
  const base = 'https://' + host;
  const timeoutMs = Math.max(1500, Math.min(8000, parseInt(url.searchParams.get('t') || '4000', 10) || 4000));
  const probe = ptPathOne(base, '/nw-' + Date.now().toString(36) + '-nothere', timeoutMs);
  const rest = PT_PATHS.map(function (p) { return ptPathOne(base, p, timeoutMs); });
  const all = await Promise.all([probe].concat(rest));
  const baseline = { status: all[0].status, bytes: all[0].bytes, body: all[0].body };
  const rows = all.slice(1).map(function (x) {
    const v = ptVerdict(x, baseline);
    return { path: x.path, status: x.status, bytes: x.bytes, type: x.type, location: x.location, ms: x.ms, verdict: v, soft404: v === 'notfound' };
  });
  return cyJson({ ok: true, host: host, ip: g.ip, baseline: baseline, paths: rows, note: 'خط الأساس من مسار عشوائي بيكشف لو السيرفر بيرجّع 200 لكل حاجة (soft 404). 301/302 بيتحسب تحويل مش كشف، و 403 محمي، وصفحة دخول زي /wp-login.php سطح هجوم محتمل مش ملف مكشوف.' });
}


/* ---------- pentest: SQL injection checks (error / boolean / time) ---------- */
const PT_SQL_ERR = [
  ['MySQL', /you have an error in your sql syntax|check the manual that corresponds to your (mysql|mariadb) server/i],
  ['MySQL', /warning:\s*mysql_|mysql_fetch_(array|assoc)\(\)/i],
  ['PostgreSQL', /pg_query\(\)|PostgreSQL.{0,40}ERROR|unterminated quoted string at or near/i],
  ['MSSQL', /Microsoft OLE DB Provider for SQL Server|Unclosed quotation mark after the character string|System\.Data\.SqlClient/i],
  ['Oracle', /ORA-\d{4,5}/],
  ['SQLite', /SQLite\/JDBCDriver|sqlite3\.OperationalError|SQLITE_ERROR/i]
];

async function ptFetchText(u, timeoutMs) {
  const t0 = Date.now();
  try {
    const r = await fetch(u, {
      redirect: 'follow',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; NightWaveCheck/1.0)', accept: 'text/html,application/json,*/*;q=0.8' },
      signal: AbortSignal.timeout(timeoutMs)
    });
    let body = '';
    try { body = await r.text(); } catch (e) { body = ''; }
    return { status: r.status, len: body.length, ms: Date.now() - t0, body: body.slice(0, 60000), ok: true };
  } catch (e) {
    return { status: 0, len: 0, ms: Date.now() - t0, body: '', ok: false, error: String(e && e.message || e) };
  }
}

function ptErrSig(body) {
  for (let i = 0; i < PT_SQL_ERR.length; i++) {
    if (PT_SQL_ERR[i][1].test(body)) return PT_SQL_ERR[i][0];
  }
  return '';
}

function ptWithParam(base, name, value) {
  const u = new URL(base);
  u.searchParams.set(name, value);
  return u.href;
}

async function ptSqli(url) {
  const raw = url.searchParams.get('u') || '';
  let t;
  try { t = new URL(raw); } catch (e) { return cyJson({ ok: false, error: 'الرابط مش صحيح. لازم يبدأ بـ http أو https.' }, 400); }
  if (!/^https?:$/.test(t.protocol)) return cyJson({ ok: false, error: 'الرابط مش صحيح.' }, 400);
  const host = t.hostname.toLowerCase();
  const g = await ptGuard(host);
  if (g.error) return cyJson({ ok: false, blocked: !!g.blocked, ip: g.ip || '', error: g.error }, 400);

  const params = Array.from(t.searchParams.keys()).slice(0, 6);
  if (!params.length) return cyJson({ ok: false, error: 'الرابط مفيهوش باراميتر في الاستعلام (زي ?id=1). الفحص بيشتغل على باراميترات الـ GET.' }, 400);

  const timeoutMs = Math.max(3000, Math.min(12000, parseInt(url.searchParams.get('t') || '8000', 10) || 8000));
  const base = await ptFetchText(t.href, timeoutMs);
  if (!base.ok) return cyJson({ ok: false, error: 'الهدف ماردّش على الرابط ده من شبكة الوركر.', detail: base.error || '' }, 400);

  const out = { ok: true, host: host, ip: g.ip, url: t.href, baseline: { status: base.status, len: base.len, ms: base.ms }, params: [], findings: [], when: new Date().toISOString() };

  for (const name of params) {
    const cur = t.searchParams.get(name) || '';
    const rec = { name: name, value: cur, errorSig: '', boolean: null, time: null };
    const quote = cur + "'";
    const r1 = await ptFetchText(ptWithParam(t.href, name, quote), timeoutMs);
    const sig = ptErrSig(r1.body);
    if (sig) {
      rec.errorSig = sig;
      out.findings.push({ param: name, kind: 'error', db: sig, payload: quote, status: r1.status, ms: r1.ms, note: 'رد السيرفر فيه نص خطأ قاعدة بيانات بعد اقتباس مفرد.' });
    }
    const tTrue = await ptFetchText(ptWithParam(t.href, name, cur + "' AND '1'='1"), timeoutMs);
    const tFalse = await ptFetchText(ptWithParam(t.href, name, cur + "' AND '1'='2"), timeoutMs);
    const sameShape = tTrue.ok && tFalse.ok && tTrue.status === tFalse.status;
    const diff = Math.abs(tTrue.len - tFalse.len);
    if (sameShape && diff > Math.max(30, Math.round(base.len * 0.05))) {
      rec.boolean = { trueLen: tTrue.len, falseLen: tFalse.len, diff: diff };
      out.findings.push({ param: name, kind: 'boolean', payload: "' AND '1'='1 / ' AND '1'='2", diff: diff, note: 'الرد بيتغير بين شرط صحيح وشرط غلط بنفس الشكل.' });
    }
    const slow = await ptFetchText(ptWithParam(t.href, name, cur + "' AND SLEEP(3)-- -"), timeoutMs);
    if (slow.ok && slow.ms - base.ms > 2200) {
      rec.time = { baseMs: base.ms, slowMs: slow.ms };
      out.findings.push({ param: name, kind: 'time', payload: "' AND SLEEP(3)-- -", baseMs: base.ms, slowMs: slow.ms, note: 'الرد اتأخر 3 ثواني تقريبًا مع SLEEP — مؤشر حقن على MySQL/MariaDB.' });
    }
    out.params.push(rec);
  }

  out.verdict = out.findings.length
    ? 'فيه مؤشرات — محتاج تأكيد يدوي قبل أي تصنيف.'
    : ('مفيش مؤشرات في ' + out.params.length + ' باراميتر. ده مش دليل إن الهدف سليم: الفحص جرب 3 اختبارات لكل باراميتر (نص خطأ، فرق بولياني، تأخير SLEEP) ومجابش دليل على حقن. مفيش سحب بيانات ولا حقن أعمى كامل، والنتيجة دي مش بديل عن فحص يدوي.');
  return cyJson(out);
}


/* ---------- pentest self-test endpoint (our own host, for verifying the detector) ---------- */
function ptSelfTest(url) {
  const v = url.searchParams.get('id') || '1';
  const head = '<html><body><h1>self test</h1>';
  let body;
  if (v.indexOf("'") >= 0 && v.indexOf("'1'='1") < 0) {
    return new Response(head + 'You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near \'\' at line 1</body></html>', { headers: { 'content-type': 'text/html; charset=utf-8', 'access-control-allow-origin': '*' } });
  }
  if (v.indexOf("'1'='2") >= 0) body = '<p>no rows</p>';
  else body = '<p>row 1: ' + 'x'.repeat(400) + '</p>';
  return new Response(head + body + '</body></html>', { headers: { 'content-type': 'text/html; charset=utf-8', 'access-control-allow-origin': '*' } });
}


/* ---------- click-test store (/rows) + proxy prober (/probe) ---------- */
const CT_ORIGIN = 'https://nightwave-cyber.vercel.app';
const CT_OWNER_HEADER = 'X-NW-Owner-Key';
const CT_PROBE_HEADER = 'X-NW-Probe-Secret';
const CT_CAP = 500;
const CT_TTL = 2592000;

function ctCors(extra) {
  const h = {
    'access-control-allow-origin': CT_ORIGIN,
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': CT_OWNER_HEADER + ', ' + CT_PROBE_HEADER + ', Content-Type',
    'access-control-max-age': '86400',
    'cache-control': 'no-store'
  };
  if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
  return h;
}
function ctJson(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: ctCors({ 'content-type': 'application/json; charset=utf-8' }) }); }
function ctSlug(x) { return typeof x === 'string' && /^[a-z0-9][a-z0-9_-]{0,39}$/i.test(x); }

async function ctRows(url, req, env) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: ctCors() });
  if (req.method === 'POST') {
    let body;
    try { body = await req.json(); } catch (e) { return ctJson({ ok: false, error: 'bad json' }, 400); }
    const id = body && body.id;
    if (!ctSlug(id)) return ctJson({ ok: false, error: 'bad id' }, 400);
    const auto = body.auto !== false;
    if (!auto) {
      const key = req.headers.get(CT_OWNER_HEADER) || '';
      if (!env.NW_OWNER_KEY || key !== env.NW_OWNER_KEY) return ctJson({ ok: false, error: 'unauthorized' }, 401);
    }
    const data = (body.data && typeof body.data === 'object') ? body.data : {};
    const row = { at: new Date().toISOString(), auto: auto, data: data };
    const k = 'ct:' + id.toLowerCase();
    let list = [];
    try { const cur = await env.NW.get(k, 'json'); if (Array.isArray(cur)) list = cur; } catch (e) { list = []; }
    list.push(row);
    if (list.length > CT_CAP) list = list.slice(list.length - CT_CAP);
    await env.NW.put(k, JSON.stringify(list), { expirationTtl: CT_TTL });
    return ctJson({ ok: true, id: id, count: list.length });
  }
  if (req.method === 'GET') {
    const key = req.headers.get(CT_OWNER_HEADER) || '';
    if (!env.NW_OWNER_KEY || key !== env.NW_OWNER_KEY) return ctJson({ ok: false, error: 'unauthorized' }, 401);
    const idq = url.searchParams.get('id') || '';
    if (idq && !ctSlug(idq)) return ctJson({ ok: false, error: 'bad id' }, 400);
    if (idq) {
      const rows = (await env.NW.get('ct:' + idq.toLowerCase(), 'json')) || [];
      return ctJson({ rows: rows });
    }
    const out = {};
    let cursor;
    do {
      const page = await env.NW.list({ prefix: 'ct:', cursor: cursor });
      for (const k of page.keys) {
        out[k.name.slice(3)] = ((await env.NW.get(k.name, 'json')) || []).length;
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    return ctJson({ links: out });
  }
  return ctJson({ ok: false, error: 'method' }, 405);
}

function prU8(a, b) {
  const o = new Uint8Array(a.length + b.length);
  o.set(a, 0); o.set(b, a.length);
  return o;
}
function prHex(str) {
  const o = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) o[i] = str.charCodeAt(i) & 0xff;
  return o;
}
function prBadHost(h) {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (v4) {
    const a = +v4[1], b = +v4[2];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (/^\[?::1\]?$/.test(h) || /^\[?f[cd][0-9a-f]{2}:/i.test(h)) return true;
  if (/^(localhost|metadata|metadata\.google\.internal)$/i.test(h)) return true;
  return false;
}
async function prSock(host, port, ms) {
  const s = connect({ hostname: host, port: port }, { secureTransport: 'off', allowHalfOpen: false });
  await s.opened;
  const w = s.writable.getWriter();
  const r = s.readable.getReader();
  let buf = new Uint8Array(0);
  const api = {
    async write(bytes) { await w.write(bytes); },
    async readN(n) {
      while (buf.length < n) {
        const { value, done } = await r.read();
        if (done) break;
        if (value) buf = prU8(buf, value);
      }
      const out = buf.slice(0, n);
      buf = buf.slice(n);
      return out;
    },
    async readAll() {
      let all = buf;
      buf = new Uint8Array(0);
      for (;;) {
        const { value, done } = await r.read();
        if (done) break;
        if (value) all = prU8(all, value);
      }
      return all;
    },
    close() { try { w.close(); } catch (e) {} try { r.cancel(); } catch (e) {} }
  };
  return api;
}
function prText(u8) { return new TextDecoder().decode(u8); }
function prIpOf(text) {
  const m4 = /\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/.exec(text);
  if (m4) return m4[1];
  const m6 = /\b([0-9a-f]{0,4}:[0-9a-f:]{2,})\b/i.exec(text);
  return m6 ? m6[1] : '';
}
async function prOne(p, echo, timeoutMs) {
  const t0 = Date.now();
  const host = String(p.host || '').trim();
  const port = parseInt(p.port, 10);
  const label = host + ':' + port;
  const fail = function (msg) { return { proxy: label, ok: false, ms: Date.now() - t0, exitIp: null, error: String(msg || 'failed').slice(0, 79) }; };
  if (!host || !(port > 0 && port < 65536)) return fail('bad host/port');
  if (prBadHost(host)) return fail('private address refused');
  let sock = null;
  try {
    const work = (async function () {
      sock = await prSock(host, port, timeoutMs);
      const eu = new URL(echo);
      const hostHdr = eu.host;
      if (String(p.type || 'http').toLowerCase() === 'socks5') {
        const greet = (p.user ? new Uint8Array([5, 2, 0, 2]) : new Uint8Array([5, 1, 0]));
        await sock.write(greet);
        const g = await sock.readN(2);
        if (g[0] !== 5) throw new Error('socks: bad greeting');
        if (g[1] === 2) {
          const u = prHex(String(p.user || '')), pw = prHex(String(p.pass || ''));
          const msg = prU8(prU8(new Uint8Array([1, u.length]), u), prU8(new Uint8Array([pw.length]), pw));
          await sock.write(msg);
          const a = await sock.readN(2);
          if (a[1] !== 0) throw new Error('socks: auth rejected');
        } else if (g[1] !== 0) {
          throw new Error('socks: no acceptable auth');
        }
        const hb = prHex(eu.hostname);
        const req = prU8(prU8(prU8(prU8(new Uint8Array([5, 1, 0, 3, hb.length]), hb), new Uint8Array([(eu.port || 80) >> 8, (eu.port || 80) & 255])), new Uint8Array(0)), new Uint8Array(0));
        await sock.write(req);
        const rep = await sock.readN(4);
        if (rep[1] !== 0) throw new Error('socks: connect failed ' + rep[1]);
        if (rep[3] === 1) await sock.readN(4 + 2);
        else if (rep[3] === 4) await sock.readN(16 + 2);
        else { const l = await sock.readN(1); await sock.readN(l[0] + 2); }
      }
      const auth = (p.user ? 'Proxy-Authorization: Basic ' + btoa(String(p.user) + ':' + String(p.pass || '')) + '\r\n' : '');
      const get = 'GET ' + eu.href + ' HTTP/1.1\r\nHost: ' + hostHdr + '\r\nUser-Agent: nw-prober\r\nAccept: */*\r\nConnection: close\r\n' + auth + '\r\n';
      await sock.write(prHex(get));
      const all = await sock.readAll();
      const text = prText(all);
      const ip = prIpOf(text);
      const okStatus = /^HTTP\/1\.[01] 2\d\d/.test(text.split('\r\n')[0] || '');
      if (!text) throw new Error('no response');
      if (!ip) throw new Error(okStatus ? 'no ip in echo' : 'bad response');
      return { proxy: label, ok: true, ms: Date.now() - t0, exitIp: ip, error: null };
    })();
    const res = await Promise.race([work, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout ' + timeoutMs + 'ms')); }, timeoutMs); })]);
    if (sock) sock.close();
    return res;
  } catch (e) {
    if (sock) sock.close();
    return fail((e && e.message) || e);
  }
}
async function prProbe(url, req, env) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: ctCors() });
  if (req.method !== 'POST') return ctJson({ ok: false, error: 'method' }, 405);
  const origin = req.headers.get('origin') || '';
  if (origin !== CT_ORIGIN) return ctJson({ ok: false, error: 'origin' }, 403);
  const secret = req.headers.get(CT_PROBE_HEADER) || '';
  if (!env.NW_PROBE_SECRET || secret !== env.NW_PROBE_SECRET) return ctJson({ ok: false, error: 'unauthorized' }, 401);
  const ip = req.headers.get('cf-connecting-ip') || 'unknown';
  const rk = 'rl:probe:' + ip;
  let n = 0;
  try { n = parseInt(await env.NW.get(rk), 10) || 0; } catch (e) { n = 0; }
  if (n >= 60) return ctJson({ ok: false, error: 'rate limit: 60 proxies per hour' }, 429);
  let body;
  try { body = await req.json(); } catch (e) { return ctJson({ ok: false, error: 'bad json' }, 400); }
  const list = (body && Array.isArray(body.proxies)) ? body.proxies.slice(0, 25) : [];
  if (!list.length) return ctJson({ ok: false, error: 'no proxies' }, 400);
  const echo = (body && typeof body.echo === 'string' && /^https?:\/\//.test(body.echo)) ? body.echo : 'http://api.ipify.org/?format=json';
  try { await env.NW.put(rk, String(n + list.length), { expirationTtl: 3600 }); } catch (e) {}
  let proberIp = '';
  const ipP = fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(6000) }).then(function (r) { return r.json(); }).then(function (j) { return j && j.ip || ''; }).catch(function () { return ''; });
  const t0 = Date.now();
  const results = await Promise.all(list.map(function (p) {
    const left = Math.max(1000, 25000 - (Date.now() - t0));
    return prOne(p, echo, Math.min(8000, left));
  }));
  try { proberIp = await ipP; } catch (e) { proberIp = ''; }
  return ctJson({ results: results, echo: new URL(echo).host, at: new Date().toISOString(), proberIp: proberIp });
}

/* ---------- recon probe (headers + html for one target host) ---------- */
function cyTarget(u) {
  let x;
  try { x = new URL(u); } catch (e) { return null; }
  if (!/^https?:$/.test(x.protocol)) return null;
  const h = x.hostname.toLowerCase();
  if (!h || h === 'localhost' || /\.(local|internal|localhost|home|lan)$/.test(h)) return null;
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (v4) {
    const a = +v4[1], b = +v4[2];
    if (a === 0 || a === 10 || a === 127 || a >= 224) return null;
    if (a === 169 && b === 254) return null;
    if (a === 172 && b >= 16 && b <= 31) return null;
    if (a === 192 && b === 168) return null;
    if (a === 100 && b >= 64 && b <= 127) return null;
  }
  if (h.startsWith('[') || h.includes(':')) return null;
  return x;
}

async function cyProbe(url) {
  const u = url.searchParams.get('u') || '';
  const t = cyTarget(u);
  if (!t) return cyJson({ ok: false, error: 'that address is not allowed' }, 400);
  const out = { ok: true, url: t.href };
  try {
    const started = Date.now();
    const r = await cyFetch(t.href, { headers: { Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8' }, timeout: 15000 });
    out.status = r.status;
    out.ms = Date.now() - started;
    out.finalUrl = r.url;
    out.headers = Object.fromEntries(r.headers);
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (/text|json|xml|javascript/.test(ct)) {
      const text = await r.text();
      out.html = clip(text, 240000);
      const ttl = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text);
      out.title = ttl ? strip(ttl[1]) : '';
    } else { out.note = 'non-text content-type, body not read'; }
  } catch (e) {
    out.ok = false;
    out.error = String(e && e.message || e);
  }
  return cyJson(out);
}

/* ---------- host lookup: Shodan InternetDB (free, no key) ---------- */
const CY_IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;
async function cyShodan(url, env) {
  const ip = (url.searchParams.get('ip') || '').trim();
  if (!CY_IPV4.test(ip)) return cyJson({ ok: false, error: 'bad ipv4 address' }, 400);
  return cyCache(env, 'shodan:' + ip, 3600, async () => {
    try {
      const r = await cyFetch('https://internetdb.shodan.io/' + ip, { headers: { Accept: 'application/json' }, timeout: 12000 });
      if (!r.ok) return { ok: false, status: r.status, error: 'internetdb returned ' + r.status };
      const j = await r.json();
      return {
        ok: true, ip: ip, source: 'internetdb.shodan.io',
        ports: Array.isArray(j.ports) ? j.ports : [],
        hostnames: Array.isArray(j.hostnames) ? j.hostnames : [],
        cpes: Array.isArray(j.cpes) ? j.cpes : [],
        tags: Array.isArray(j.tags) ? j.tags : [],
        vulns: Array.isArray(j.vulns) ? j.vulns : [],
      };
    } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  });
}

/* ---------- satellite TLEs: Celestrak (fixed group allowlist, 1h cache) ---------- */
const CY_TLE_GROUPS = { stations: 'stations', weather: 'weather', science: 'science', visual: 'visual', geo: 'geo' };
async function cyTle(url, env) {
  const g = (url.searchParams.get('g') || 'stations').toLowerCase();
  if (!CY_TLE_GROUPS[g]) return { ok: false, error: 'unknown group' };
  const v = await cyCache(env, 'tle:' + g, 3600, async () => {
    const target = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=' + CY_TLE_GROUPS[g] + '&FORMAT=tle';
    let last = { ok: false, error: 'celestrak unreachable' };
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 900 * attempt));
      try {
        const r = await cyFetch(target, { headers: { Accept: 'text/plain' }, timeout: 15000 });
        if (!r.ok) { last = { ok: false, status: r.status, error: 'celestrak returned ' + r.status }; continue; }
        const text = await r.text();
        if (text.indexOf('1 ') < 0) { last = { ok: false, error: 'no TLE lines in response' }; continue; }
        const out = { ok: true, group: g, source: 'celestrak.org', fetched_at: new Date().toISOString(), tle: clip(text, 900000) };
        try { await env.NW.put('tle-last:' + g, JSON.stringify({ fetched_at: out.fetched_at, group: g, tle: out.tle }), { expirationTtl: 7 * 24 * 3600 }); } catch (e) { }
        return out;
      } catch (e) { last = { ok: false, error: String((e && e.message) || e) }; }
    }
    last.tries = 2;
    return last;
  }, { cacheFailures: false });
  if (v && v.ok) return v;
  try {
    const raw = await env.NW.get('tle-last:' + g);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && o.tle) return { ok: true, group: g, source: 'celestrak.org', stale: true, fetched_at: o.fetched_at, tle: o.tle };
    }
  } catch (e) { }
  return v;
}

/* ---------- watchlist + scheduled monitoring ---------- */
const WATCH_LIST = 'watch:list';
const WATCH_EVENTS = 'watch:events';
const WATCH_LAST = 'watch:last';
const WATCH_SEQ = 'watch:seq';
const WATCH_SNAP = (d) => 'watch:snap:' + d;
const WATCH_MAX = 20;
const WATCH_PER_RUN = 3;
const WATCH_DNS_TYPES = ['A', 'NS'];

function okDomain(d) {
  return /^[a-z0-9]([a-z0-9\-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9\-]{0,61}[a-z0-9])?)+$/i.test(d) && d.length <= 253;
}

async function getWatch(env) {
  try {
    const raw = await env.NW.get(WATCH_LIST);
    const j = raw ? JSON.parse(raw) : [];
    return Array.isArray(j) ? j : [];
  } catch (e) { return []; }
}

async function dohSet(name, type) {
  try {
    const r = await cyFetch('https://dns.google/resolve?name=' + encodeURIComponent(name) + '&type=' + type, { headers: { Accept: 'application/dns-json' }, timeout: 12000 });
    if (!r.ok) return { error: 'dns HTTP ' + r.status };
    const j = await r.json();
    return { values: (j.Answer || []).map((a) => String(a.data)).sort() };
  } catch (e) { return { error: String((e && e.message) || e) }; }
}

async function certInfo(d) {
  try {
    const r = await cyFetch('https://crt.sh/?q=' + encodeURIComponent(d) + '&output=json&exclude=expired&deduplicate=Y', { headers: { Accept: 'application/json' }, timeout: 12000 });
    if (!r.ok) return { error: 'crt.sh HTTP ' + r.status };
    const text = await r.text();
    let j; try { j = JSON.parse(text); } catch (e) { return { error: 'bad crt.sh json' }; }
    if (!Array.isArray(j) || !j.length) return { error: 'no certs found' };
    let best = null;
    for (const c of j) { if (!best || String(c.not_after) > String(best.not_after)) best = c; }
    return { newest_id: String(best.id || ''), not_after: String(best.not_after || ''), issuer: clip(String(best.issuer_name || ''), 120), serial: String(best.serial_number || '') };
  } catch (e) { return { error: String((e && e.message) || e) }; }
}

async function snapshotHost(d) {
  const dns = {};
  for (const t of WATCH_DNS_TYPES) { const r = await dohSet(d, t); dns[t] = r.values || []; }
  const cert = await certInfo(d);
  let cves = [], ports = [], cpes = [], http = null;
  const ip = (dns.A || [])[0];
  if (ip) {
    try {
      const r = await cyFetch('https://internetdb.shodan.io/' + encodeURIComponent(ip), { timeout: 12000 });
      if (r.ok) {
        const j = await r.json();
        cves = (j.vulns || []).slice().sort();
        ports = (j.ports || []).slice().sort((a, b) => a - b);
        cpes = (j.cpes || []).slice().sort();
      }
    } catch (e) { }
  }
  try {
    const r = await cyFetch('https://' + d + '/', { headers: { Accept: 'text/html,application/xhtml+xml' }, timeout: 15000 });
    const text = await r.text();
    const buf = new TextEncoder().encode(text.slice(0, 32768));
    const h = await crypto.subtle.digest('SHA-256', buf);
    const hash = Array.from(new Uint8Array(h)).slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
    http = { status: r.status, server: clip(r.headers.get('server') || '', 60), hash };
  } catch (e) { http = { error: String((e && e.message) || e) }; }
  return { at: new Date().toISOString(), dns, confirmedA: (dns.A || []).slice().sort(), cert, cves, ports, cpes, http };
}

function certDaysLeft(notAfter) {
  const ms = Date.parse(notAfter);
  if (isNaN(ms)) return null;
  return Math.round((ms - Date.now()) / 86400000);
}

/* A records rotate on hosts behind round-robin DNS (Vercel answers two anycast pairs on
   alternating queries), so an A change only counts once the same new set is seen twice
   in a row. NS, certificate, CVE, port and page changes fire on the first difference. */
function diffSnap(prev, cur) {
  const ch = [];
  const confA = (prev.confirmedA || ((prev.dns || {}).A || [])).slice().sort();
  const curA = ((cur.dns || {}).A || []).slice().sort();
  const key = curA.join(',');
  const seen = Array.isArray(prev.aSeen) ? prev.aSeen.slice(-6) : [];
  const pend = prev.pendingA || null;
  cur.pendingA = null;
  let nextConf = confA;
  if (JSON.stringify(confA) !== JSON.stringify(curA) && seen.indexOf(key) < 0) {
    if (pend && pend.v === key) {
      ch.push({ kind: 'dns.a.changed', detail: confA.join(', ') + ' -> ' + curA.join(', ') + ' (new set, seen twice)' });
      nextConf = curA;
      seen.push(key);
    } else {
      cur.pendingA = { v: key, at: cur.at };
    }
  }
  cur.confirmedA = nextConf;
  cur.aSeen = seen.slice(-6);
  const a = new Set(((prev.dns || {}).NS) || []);
  const b = new Set(((cur.dns || {}).NS) || []);
  const nsAdded = Array.from(b).filter((x) => !a.has(x));
  const nsRemoved = Array.from(a).filter((x) => !b.has(x));
  if (nsAdded.length) ch.push({ kind: 'dns.ns.added', detail: nsAdded.join(', ') });
  if (nsRemoved.length) ch.push({ kind: 'dns.ns.removed', detail: nsRemoved.join(', ') });
  const pc = prev.cert || {}, cc = cur.cert || {};
  if (pc.newest_id && cc.newest_id && pc.newest_id !== cc.newest_id) {
    ch.push({ kind: 'cert.changed', detail: 'newest cert id ' + pc.newest_id + ' -> ' + cc.newest_id + ', not after ' + cc.not_after });
  }
  if (cc.not_after) {
    const dNow = certDaysLeft(cc.not_after);
    const dPrev = pc.not_after ? certDaysLeft(pc.not_after) : null;
    const crossed30 = dNow !== null && dNow <= 30 && (dPrev === null || dPrev > 30);
    const crossed7 = dNow !== null && dNow <= 7 && (dPrev === null || dPrev > 7);
    if (crossed30 || crossed7) ch.push({ kind: 'cert.expiring', detail: 'expires in ' + dNow + ' days (' + cc.not_after + ')' });
  }
  const pv = new Set(prev.cves || []), cv = new Set(cur.cves || []);
  const addedCves = Array.from(cv).filter((x) => !pv.has(x));
  if (addedCves.length) ch.push({ kind: 'cve.new', detail: addedCves.slice(0, 25).join(', ') + (addedCves.length > 25 ? ' +' + (addedCves.length - 25) + ' more' : '') });
  const pp = new Set(prev.ports || []), cp = new Set(cur.ports || []);
  const addedPorts = Array.from(cp).filter((x) => !pp.has(x));
  if (addedPorts.length) ch.push({ kind: 'port.open', detail: addedPorts.join(', ') });
  if (prev.http && cur.http && prev.http.hash && cur.http.hash && prev.http.hash !== cur.http.hash) {
    ch.push({ kind: 'http.content', detail: 'page content hash changed ' + prev.http.hash + ' -> ' + cur.http.hash + ' (HTTP ' + cur.http.status + ')' });
  }
  return ch;
}

async function nextSeq(env, count) {
  let base = 0;
  try { base = parseInt((await env.NW.get(WATCH_SEQ)) || '0', 10) || 0; } catch (e) { base = 0; }
  try { await env.NW.put(WATCH_SEQ, String(base + count)); } catch (e) { }
  return base;
}

async function runWatch(env, only) {
  const list = await getWatch(env);
  let hosts;
  if (only) hosts = list.filter((x) => x.d === only);
  else if (list.length <= WATCH_PER_RUN) hosts = list.slice();
  else {
    let cur = 0;
    try { cur = parseInt((await env.NW.get('watch:cursor')) || '0', 10) || 0; } catch (e) { cur = 0; }
    hosts = [];
    for (let i = 0; i < WATCH_PER_RUN; i++) hosts.push(list[(cur + i) % list.length]);
    try { await env.NW.put('watch:cursor', String((cur + WATCH_PER_RUN) % list.length)); } catch (e) { }
  }
  let events = [];
  try { const raw = await env.NW.get(WATCH_EVENTS); events = raw ? JSON.parse(raw) : []; if (!Array.isArray(events)) events = []; } catch (e) { events = []; }
  const last = { at: new Date().toISOString(), results: {} };
  const out = [];
  const fresh = [];
  for (const h of hosts) {
    try {
      const cur = await snapshotHost(h.d);
      let prev = null;
      try { const raw = await env.NW.get(WATCH_SNAP(h.d)); prev = raw ? JSON.parse(raw) : null; } catch (e) { prev = null; }
      const changes = prev ? diffSnap(prev, cur) : [];
      await env.NW.put(WATCH_SNAP(h.d), JSON.stringify(cur), { expirationTtl: 60 * 60 * 24 * 180 });
      if (prev) {
        for (const c of changes) fresh.push({ at: cur.at, host: h.d, kind: c.kind, detail: c.detail });
        h.changes = (h.changes || 0) + changes.length;
      }
      h.last = cur.at;
      last.results[h.d] = { ok: true, at: cur.at, changes: changes.length, baseline: !prev };
      out.push({ d: h.d, baseline: !prev, changes });
    } catch (e) {
      const msg = String((e && e.message) || e);
      last.results[h.d] = { ok: false, at: last.at, error: msg };
      out.push({ d: h.d, error: msg });
    }
  }
  if (fresh.length) {
    const base = await nextSeq(env, fresh.length);
    fresh.forEach((e, i) => {
      e.seq = base + i + 1;
      e.id = e.host + '|' + e.kind + '|' + e.at;
      events.push(e);
    });
  }
  events = events.slice(-100);
  try {
    await env.NW.put(WATCH_EVENTS, JSON.stringify(events), { expirationTtl: 60 * 60 * 24 * 90 });
    await env.NW.put(WATCH_LIST, JSON.stringify(list));
    await env.NW.put(WATCH_LAST, JSON.stringify(last));
  } catch (e) { }
  return { checked: hosts.length, results: out, recent_events: events.slice(-10).reverse() };
}

async function cyWatch(url, env) {
  const p = url.pathname;
  const d = (url.searchParams.get('d') || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (p === '/cy/watch/list') {
    const hosts = await getWatch(env);
    let last = null;
    try { const raw = await env.NW.get(WATCH_LAST); last = raw ? JSON.parse(raw) : null; } catch (e) { last = null; }
    let events = [];
    try { const raw = await env.NW.get(WATCH_EVENTS); events = raw ? JSON.parse(raw) : []; } catch (e) { events = []; }
    let cursor = 0;
    try { cursor = parseInt((await env.NW.get(WATCH_SEQ)) || '0', 10) || 0; } catch (e) { cursor = 0; }
    return cyJson({ ok: true, hosts, last, cursor, events: (events || []).slice(-30).reverse() });
  }
  if (p === '/cy/watch/add') {
    if (!okDomain(d)) return cyJson({ ok: false, error: 'bad domain' }, 400);
    const list = await getWatch(env);
    if (list.some((x) => x.d === d)) return cyJson({ ok: false, error: 'already watched', hosts: list }, 400);
    if (list.length >= WATCH_MAX) return cyJson({ ok: false, error: 'watchlist full (' + WATCH_MAX + ')' }, 400);
    list.push({ d, added: new Date().toISOString(), changes: 0 });
    await env.NW.put(WATCH_LIST, JSON.stringify(list));
    const run = await runWatch(env, d);
    const first = run.results[0] || {};
    return cyJson({ ok: true, host: d, baseline: first.baseline !== false, error: first.error || null, hosts: await getWatch(env) });
  }
  if (p === '/cy/watch/remove') {
    const list = await getWatch(env);
    const next = list.filter((x) => x.d !== d);
    if (next.length === list.length) return cyJson({ ok: false, error: 'not watched' }, 400);
    await env.NW.put(WATCH_LIST, JSON.stringify(next));
    try { await env.NW.delete(WATCH_SNAP(d)); } catch (e) { }
    return cyJson({ ok: true, hosts: next });
  }
  if (p === '/cy/watch/run') {
    const only = d || '';
    const list = await getWatch(env);
    if (!only && !list.length) return cyJson({ ok: true, checked: 0, results: [], recent_events: [] });
    if (only && !list.some((x) => x.d === only)) return cyJson({ ok: false, error: 'not watched' }, 400);
    const run = await runWatch(env, only);
    return cyJson(Object.assign({ ok: true }, run));
  }
  if (p === '/cy/watch/events') {
    const n = Math.min(100, Math.max(1, parseInt(url.searchParams.get('n') || '20', 10) || 20));
    let events = [];
    try { const raw = await env.NW.get(WATCH_EVENTS); events = raw ? JSON.parse(raw) : []; } catch (e) { events = []; }
    let head = 0;
    try { head = parseInt((await env.NW.get(WATCH_SEQ)) || '0', 10) || 0; } catch (e) { head = 0; }
    const sinceRaw = url.searchParams.get('since_seq');
    const since = sinceRaw === null ? null : Math.max(0, parseInt(sinceRaw, 10) || 0);
    let list = (events || []).filter((e) => typeof e.seq === 'number');
    if (since !== null) list = list.filter((e) => e.seq > since);
    list = list.slice(-n);
    const cursor = list.length ? list[list.length - 1].seq : (since === null ? head : since);
    return cyJson({ ok: true, now: new Date().toISOString(), head, cursor, count: list.length, events: list });
  }
  return cyJson({ ok: false, error: 'unknown watch route' }, 404);
}

/* ---------- live aircraft (adsb.lol, anonymous, 250 NM max radius) ---------- */
const ADSB_TTL = 15;
async function openskyBox(lat, lon, r) {
  const dLat = r / 60;
  const dLon = dLat / Math.max(0.2, Math.cos(lat * Math.PI / 180));
  const q = '?lamin=' + (lat - dLat).toFixed(2) + '&lomin=' + (lon - dLon).toFixed(2) + '&lamax=' + (lat + dLat).toFixed(2) + '&lomax=' + (lon + dLon).toFixed(2);
  const r2 = await cyFetch('https://opensky-network.org/api/states/all' + q, { headers: { Accept: 'application/json' }, timeout: 8000 });
  if (!r2.ok) return { ok: false, status: r2.status, error: 'opensky returned ' + r2.status };
  const j = await r2.json();
  const ac = [];
  for (const s of (j.states || [])) {
    if (typeof s[6] !== 'number' || typeof s[5] !== 'number') continue;
    ac.push({
      hex: s[0] || '',
      cs: clip(String(s[1] || '').trim(), 10),
      reg: '',
      type: '',
      alt: typeof s[7] === 'number' ? Math.round(s[7] * 3.28084) : null,
      gs: typeof s[9] === 'number' ? Math.round(s[9] * 1.94384) : null,
      trk: typeof s[10] === 'number' ? Math.round(s[10]) : null,
      vs: typeof s[11] === 'number' ? Math.round(s[11] * 196.85) : null,
      lat: Math.round(s[6] * 10000) / 10000,
      lon: Math.round(s[5] * 10000) / 10000,
      seen: typeof s[4] === 'number' ? Math.max(0, Math.round((Date.now() / 1000 - s[4]) * 10) / 10) : null
    });
  }
  return { ok: true, source: 'opensky (anonymous)', center: { lat, lon, r }, fetched_at: new Date().toISOString(), source_now: j.time ? j.time * 1000 : null, count: ac.length, total: ac.length, ac };
}

function adsbNorm(j) {
  const src = (j && (j.ac || j.aircraft)) || [];
  const ac = [];
  for (const a of src) {
    if (typeof a.lat !== 'number' || typeof a.lon !== 'number') continue;
    ac.push({
      hex: a.hex || '',
      cs: clip(String(a.flight || '').trim(), 10),
      reg: clip(String(a.r || ''), 12),
      type: clip(String(a.t || ''), 10),
      alt: typeof a.alt_baro === 'number' ? a.alt_baro : null,
      gs: typeof a.gs === 'number' ? Math.round(a.gs) : null,
      trk: typeof a.track === 'number' ? Math.round(a.track) : null,
      vs: typeof a.baro_rate === 'number' ? Math.round(a.baro_rate) : null,
      lat: Math.round(a.lat * 10000) / 10000,
      lon: Math.round(a.lon * 10000) / 10000,
      seen: typeof a.seen_pos === 'number' ? Math.round(a.seen_pos * 10) / 10 : null
    });
  }
  return ac;
}

/* one provider, one box: adsb.lol and adsb.fi both serve the same /v2 shape */
async function adsbBox(host, base, lat, lon, r) {
  const t0 = Date.now();
  try {
    const rr = await cyFetch(base + '/v2/lat/' + lat + '/lon/' + lon + '/dist/' + r, { headers: { Accept: 'application/json' }, timeout: 8000 });
    if (!rr.ok) return { ok: false, host, ms: Date.now() - t0, error: host + ' returned ' + rr.status };
    const j = await rr.json();
    const ac = adsbNorm(j);
    const now = j && j.now != null ? (j.now < 1e12 ? j.now * 1000 : j.now) : null;
    return { ok: true, host, ms: Date.now() - t0, source: host, center: { lat, lon, r }, fetched_at: new Date().toISOString(), source_now: now, count: ac.length, total: (j && j.total) || ac.length, ac };
  } catch (e) {
    return { ok: false, host, ms: Date.now() - t0, error: host + ' ' + String((e && e.message) || e) };
  }
}

/* first provider to answer with data wins; every failure is kept for the honest error line */
function firstAdsbOk(list) {
  return new Promise((resolve) => {
    const fails = [];
    let left = list.length;
    list.forEach((p) => {
      p.then((v) => {
        if (v && v.ok) resolve(v);
        else { fails.push(v || { ok: false, error: 'no answer' }); if (--left === 0) resolve({ ok: false, fails }); }
      }, (e) => {
        fails.push({ ok: false, error: String((e && e.message) || e) });
        if (--left === 0) resolve({ ok: false, fails });
      });
    });
  });
}

const ADSB_PROVIDERS = [
  ['api.adsb.lol', 'https://api.adsb.lol'],
  ['opendata.adsb.fi', 'https://opendata.adsb.fi']
];

/* last good box, kept 30 minutes so a blocked source never leaves a dead map.
   refreshed at most every 5 minutes to stay well inside the KV write limit. */
async function saveAdsbSnap(env, snapKey, payload) {
  try {
    const raw = await env.NW.get(snapKey);
    const prev = raw ? JSON.parse(raw) : null;
    const prevT = prev && prev.fetched_at ? Date.parse(prev.fetched_at) : 0;
    if (prevT && Date.now() - prevT < 300000) return;
    await env.NW.put(snapKey, JSON.stringify(payload), { expirationTtl: 1800 });
  } catch (e) { }
}

function staleFromSnap(snap, reasons) {
  const age = Math.max(0, Math.round((Date.now() - Date.parse(snap.fetched_at)) / 1000));
  return {
    ok: true,
    stale: true,
    stale_age_sec: age,
    source: snap.source || 'snapshot',
    center: snap.center || null,
    fetched_at: snap.fetched_at,
    source_now: snap.source_now || null,
    count: (snap.ac || []).length,
    total: (snap.ac || []).length,
    ac: snap.ac || [],
    note: 'كل المصادر فشلت دلوقتي: ' + reasons + ' — دي آخر بيانات ناجحة، عمرها ' + age + ' ثانية'
  };
}

async function cyAdsb(url, env) {
  const num = (v, dflt, lo, hi) => {
    const n = parseFloat(v);
    if (!isFinite(n)) return dflt;
    return Math.min(hi, Math.max(lo, n));
  };
  const lat = num(url.searchParams.get('lat'), 31.2, -85, 85);
  const lon = num(url.searchParams.get('lon'), 29.9, -180, 180);
  const r = Math.round(num(url.searchParams.get('r'), 250, 25, 250));
  const key = 'adsb:' + lat.toFixed(2) + ':' + lon.toFixed(2) + ':' + r;
  const snapKey = 'adsbsnap:' + key;
  return cyCache(env, key, ADSB_TTL, async () => {
    const got = await firstAdsbOk(ADSB_PROVIDERS.map(([h, b]) => adsbBox(h, b, lat, lon, r)));
    if (got && got.ok) { await saveAdsbSnap(env, snapKey, got); return got; }
    const reasons = ((got && got.fails) || []).map((f) => f.error).join(' · ');
    let fb = null;
    try { fb = await openskyBox(lat, lon, r); }
    catch (e) { fb = { ok: false, error: 'opensky ' + String((e && e.message) || e) }; }
    if (fb && fb.ok) { fb.note = reasons + ', fell back to OpenSky'; await saveAdsbSnap(env, snapKey, fb); return fb; }
    const all = reasons + (fb && fb.error ? ' · ' + fb.error : '');
    let snap = null;
    try { const raw = await env.NW.get(snapKey); snap = raw ? JSON.parse(raw) : null; } catch (e) { snap = null; }
    if (snap && snap.ok && Array.isArray(snap.ac) && snap.fetched_at) return staleFromSnap(snap, all);
    return { ok: false, status: null, error: all };
  }, { cacheFailures: false });
}

/* ---------- breach check (HIBP when a key is set, free mirror otherwise) ---------- */
async function cyHibp(url, env) {
  const email = (url.searchParams.get('e') || '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/.test(email)) return cyJson({ ok: false, error: 'bad email' }, 400);
  const key = env.HIBP_KEY || '';
  if (key) {
    try {
      const r = await cyFetch('https://haveibeenpwned.com/api/v3/breachedaccount/' + encodeURIComponent(email) + '?truncateResponse=false', {
        headers: { 'hibp-api-key': key, 'User-Agent': 'nightwave-cyber' }, timeout: 15000,
      });
      if (r.status === 404) return cyJson({ ok: true, source: 'HIBP', breaches: [], note: 'not found in any breach' });
      if (!r.ok) return cyJson({ ok: false, source: 'HIBP', error: 'HIBP HTTP ' + r.status });
      const j = await r.json();
      return cyJson({ ok: true, source: 'HIBP', breaches: j.map(b => ({ name: b.Name, title: b.Title, date: b.BreachDate, pwn: b.PwnCount, data: b.DataClasses })) });
    } catch (e) { return cyFail(e && e.message || e); }
  }
  try {
    const r = await cyFetch('https://api.xposedornot.com/v1/breach-analytics?email=' + encodeURIComponent(email), { headers: { Accept: 'application/json' }, timeout: 15000 });
    const text = await r.text();
    if (r.status === 404) return cyJson({ ok: true, source: 'XposedOrNot (free mirror)', breaches: [], note: 'not found' });
    if (!r.ok) return cyJson({ ok: false, source: 'XposedOrNot', error: 'HTTP ' + r.status, body: clip(text, 200) });
    let j; try { j = JSON.parse(text); } catch (e) { return cyJson({ ok: false, error: 'bad json' }); }
    const be = (j.BreachesSummary && j.BreachesSummary.site) || '';
    const detailed = ((j.ExposedBreaches || {}).breaches_details || []).map(b => ({
      name: b.breach || b.breach_id, title: b.breach, date: b.xposed_date, pwn: b.xposed_records, data: b.xposed_data,
    }));
    return cyJson({ ok: true, source: 'XposedOrNot (free mirror)', sites: be ? String(be).split(';').filter(Boolean) : [], breaches: detailed });
  } catch (e) { return cyFail(e && e.message || e); }
}

async function cyBreaches(env) {
  return cyCache(env, 'hibp:all', 24 * 3600, async () => {
    const r = await cyFetch('https://haveibeenpwned.com/api/v3/breaches', { headers: { Accept: 'application/json' }, timeout: 20000 });
    if (!r.ok) return { ok: false, error: 'HIBP breaches HTTP ' + r.status };
    const j = await r.json();
    return {
      ok: true, items: j.map(b => ({ name: b.Name, title: b.Title, domain: b.Domain, date: b.BreachDate, pwn: b.PwnCount, data: b.DataClasses, verified: b.IsVerified })).sort((a, b) => (a.date < b.date ? 1 : -1)),
    };
  });
}

/* ---------- urlscan.io ---------- */
async function cyUrlscan(url, env) {
  const d = (url.searchParams.get('d') || '').trim().toLowerCase();
  if (!/^[a-z0-9.\-]+$/.test(d)) return cyJson({ ok: false, error: 'bad domain' }, 400);
  return cyCache(env, 'urlscan:' + d, 1800, async () => {
    try {
      const r = await cyFetch('https://urlscan.io/api/v1/search/?q=' + encodeURIComponent('domain:' + d) + '&size=40', { headers: { Accept: 'application/json' }, timeout: 15000 });
      if (!r.ok) return { ok: false, error: 'urlscan HTTP ' + r.status };
      const j = await r.json();
      return {
        ok: true, total: j.total || 0,
        items: (j.results || []).map(x => ({
          url: x.page && x.page.url, ip: x.page && x.page.ip, server: x.page && x.page.server,
          asn: x.page && x.page.asnname, time: x.task && x.task.time, id: x._id,
          malicious: x.verdicts && x.verdicts.overall ? !!x.verdicts.overall.malicious : null,
        })),
      };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });
}

/* ---------- bug bounty scope (public aggregated scopes) ---------- */
async function cyBounty(url, env) {
  const d = (url.searchParams.get('d') || '').trim().toLowerCase().replace(/^www\./, '');
  if (!/^[a-z0-9.\-]+$/.test(d)) return cyJson({ ok: false, error: 'bad domain' }, 400);
  const list = await cyCache(env, 'bounty:domains', 24 * 3600, async () => {
    try {
      const r = await cyFetch('https://raw.githubusercontent.com/arkadiyt/bounty-targets-data/main/data/domains.txt', { timeout: 25000 });
      if (!r.ok) return { ok: false, error: 'scope list HTTP ' + r.status, set: [] };
      const txt = await r.text();
      return { ok: true, set: txt.split('\n').map(s => s.trim().toLowerCase()).filter(Boolean) };
    } catch (e) { return { ok: false, error: String(e && e.message || e), set: [] }; }
  });
  if (!list.ok) return cyJson({ ok: false, error: list.error });
  const hit = list.set.filter(x => x === d || x.endsWith('.' + d) || d.endsWith('.' + x)).slice(0, 40);
  return cyJson({ ok: true, listed: hit.length > 0, matches: hit, source: 'arkadiyt/bounty-targets-data (HackerOne, Bugcrowd, Intigriti, YesWeHack public scopes)' });
}

/* ---------- camera stream proxy (HLS, MJPEG, mp4) ---------- */
const CAM_HOSTS = [ "61e0c5d388c2e.streamlock.net", "atcs-dishub.bandung.go.id", "atcs.cianjurkab.go.id", "atcs.denpasarkota.go.id", "atcs.tasikmalayakota.go.id", "cctv.cirebonkota.go.id", "cctv.kebumenkab.go.id", "cctv.klcg.gov.tw", "cctv.pekanbaru.go.id", "cctvjss.jogjakota.go.id", "cdn3.wowza.com", "dev.cctv.magelangkota.go.id", "itsstreamingbr.dotd.la.gov", "itsstreamingbr2.dotd.la.gov", "itsstreamingno.dotd.la.gov", "kamera.vegvesen.no", "mata.wonosobokab.go.id", "media-sfs2.vdotcameras.com", "media-sfs3.vdotcameras.com", "media-sfs4.vdotcameras.com", "media-sfs5.vdotcameras.com", "media-sfs6.vdotcameras.com", "media-sfs7.vdotcameras.com", "media-sfs8.vdotcameras.com", "restreamer.magelangkota.go.id", "restreamer.salatiga.go.id", "stream.palembang.go.id", "streamcctv.padang.go.id", "streaming1.highwaytraffic.go.th", "streaming2.highwaytraffic.go.th", "strmr3.sha.maryland.gov", "strmr5.sha.maryland.gov", "verkehrsservice.hessen.de", "video.deldot.gov", "video.dot.state.mn.us", "video2.iowadot.gov", "video3.iowadot.gov", "video4.iowadot.gov", "wzmedia.dot.ca.gov" ];
const CAM_EXACT = [ "cdn.skylinewebcams.com", "www.drivebc.ca", "weathercam.digitraffic.fi" ];
function camAllowed(u) {
  let x; try { x = new URL(u); } catch (e) { return null; }
  if (!/^https?:$/.test(x.protocol)) return null;
  const h = x.hostname.toLowerCase();
  for (const a of CAM_EXACT) if (h === a) return x;
  for (const a of CAM_HOSTS) if (h === a || h.endsWith('.' + a)) return x;
  return null;
}
function camProxy(absolute) { return '/cy/cam/seg?u=' + encodeURIComponent(absolute); }

async function camPlaylist(target) {
  const r = await cyFetch(target, { headers: { Accept: '*/*', Referer: new URL(target).origin + '/' }, timeout: 12000 });
  if (!r.ok) return new Response('camera playlist HTTP ' + r.status, { status: r.status === 404 ? 404 : 502, headers: CORS });
  const text = await r.text();
  const base = new URL(r.url || target);
  const out = text.split('\n').map(line => {
    const t = line.trim();
    if (!t) return line;
    if (t.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (m, u) => 'URI="' + camProxy(new URL(u, base).href) + '"');
    try { return camProxy(new URL(t, base).href); } catch (e) { return line; }
  }).join('\n');
  const h = new Headers(CORS);
  h.set('Content-Type', 'application/vnd.apple.mpegurl');
  h.set('Cache-Control', 'no-store');
  return new Response(out, { headers: h });
}

async function camStream(target, req) {
  const x = camAllowed(target);
  if (!x) return new Response('camera host not allowed', { status: 400, headers: CORS });
  /* Only a real .m3u8 is a playlist. Wowza segment URLs look like .../name.stream/media_w1_2.ts
     and must be streamed as bytes, never rewritten. */
  if (/\.m3u8(\?|$)/i.test(x.pathname + x.search)) return camPlaylist(target);
  const headers = { 'User-Agent': UA, Accept: '*/*', Referer: x.origin + '/' };
  const range = req.headers.get('Range');
  if (range) headers.Range = range;
  let r;
  try { r = await cyFetch(target, { headers, timeout: 20000 }); }
  catch (e) { return new Response('camera upstream failed', { status: 502, headers: CORS }); }
  const ct = r.headers.get('Content-Type') || '';
  if (/mpegurl/i.test(ct)) return camPlaylist(target);
  const h = new Headers(CORS);
  h.set('Content-Type', ct || 'application/octet-stream');
  for (const k of ['Content-Length', 'Content-Range', 'Accept-Ranges', 'Last-Modified', 'ETag']) {
    const v = r.headers.get(k); if (v) h.set(k, v);
  }
  h.set('Cache-Control', 'no-store');
  return new Response(r.body, { status: r.status, headers: h });
}

async function camImage(target) {
  const x = camAllowed(target);
  if (!x) return new Response('camera host not allowed', { status: 400, headers: CORS });
  try {
    const r = await cyFetch(target, { headers: { 'User-Agent': UA, Accept: 'image/jpeg,image/*', Referer: x.origin + '/' }, timeout: 12000 });
    const h = new Headers(CORS);
    h.set('Content-Type', r.headers.get('Content-Type') || 'image/jpeg');
    h.set('Cache-Control', 'no-store');
    return new Response(r.body, { status: r.status, headers: h });
  } catch (e) { return new Response('snapshot failed', { status: 502, headers: CORS }); }
}

async function cyberRoute(req, url, env) {
  const p = url.pathname;
  if (p === '/cy/feeds') return cyJson(await cyFeed(url.searchParams.get('s') || '', env));
  if (p === '/cy/kev') return cyJson(await cyKev(env));
  if (p === '/cy/nvd') return cyNvd(url, env);
  if (p.indexOf('/cy/ransom/') === 0) return cyRansom(p, url);
  if (p === '/cy/dns') return cyDns(url);
  if (p === '/cy/rdap') return cyRdap(url);
  if (p === '/cy/crtsh') return cyCrtsh(url, env);
  if (p === '/cy/geo') return cyGeo(url);
  if (p === '/cy/ping') return cyPing(url);
  if (p === '/cy/probe') return cyProbe(url);
  if (p === '/pt/scan') return ptScan(url);
  if (p === '/pt/web') return ptWeb(url);
  if (p === '/pt/dns') return ptDns(url);
  if (p === '/pt/paths') return ptPaths(url);
  if (p === '/pt/sqli') return ptSqli(url);
  if (p === '/pt/selftest') return ptSelfTest(url);
  if (p === '/rows') return ctRows(url, req, env);
  if (p === '/probe') return prProbe(url, req, env);
  if (p === '/cy/shodan') return cyJson(await cyShodan(url, env));
  if (p === '/cy/tle') return cyJson(await cyTle(url, env));
  if (p.indexOf('/cy/watch/') === 0) return cyWatch(url, env);
  if (p === '/cy/adsb') return cyJson(await cyAdsb(url, env));
  if (p === '/cy/hibp') return cyHibp(url, env);
  if (p === '/cy/breaches') return cyJson(await cyBreaches(env));
  if (p === '/cy/urlscan') return cyJson(await cyUrlscan(url, env));
  if (p === '/cy/cam/pl') {
    const u = url.searchParams.get('u') || '';
    if (!camAllowed(u)) return new Response('camera host not allowed', { status: 400, headers: CORS });
    return camPlaylist(u);
  }
  if (p === '/cy/cam/seg') {
    const u = url.searchParams.get('u') || '';
    if (!u) return new Response('missing u', { status: 400, headers: CORS });
    return camStream(u, req);
  }
  if (p === '/cy/cam/img') {
    const u = url.searchParams.get('u') || '';
    if (!u) return new Response('missing u', { status: 400, headers: CORS });
    return camImage(u);
  }
  return cyJson({ ok: false, error: 'unknown cyber route' }, 404);
}


export default {
  async scheduled(event, env, ctx) {
    console.log('cron-fire ' + (event && event.cron ? event.cron : '?'));
    ctx.waitUntil((async () => {
      try {
        const r = await refresh(env, 'cron');
        console.log('cron-ok ' + JSON.stringify(r));
        try {
          const w = await runWatch(env);
          console.log('watch-ok ' + JSON.stringify({ checked: w.checked, results: w.results }));
        } catch (we) {
          console.log('watch-error ' + String((we && we.stack) || we));
        }
      } catch (e) {
        console.log('cron-error ' + String(e && e.stack || e));
        try {
          const s = await loadState(env);
          s.health = s.health || { failed: [], consec: {}, sources: {} };
          s.health.last = { task: 'cron', detail: 'scheduled handler failed: ' + String(e && e.message || e), at: stamp(), how: 'cron-error' };
          await env.NW.put(STATE_KEY, JSON.stringify(s));
        } catch (e2) { console.log('cron-error-kv ' + String(e2 && e2.message || e2)); }
      }
    })());
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (url.pathname.indexOf('/cy/') === 0 || url.pathname.indexOf('/pt/') === 0 || url.pathname === '/rows' || url.pathname === '/probe') {
      try { return await cyberRoute(req, url, env); }
      catch (e) { return cyFail(String(e && e.message || e)); }
    }
    if (url.pathname === '/dl') {
      const u = url.searchParams.get('u') || '';
      if (!u) return new Response('missing u', { status: 400, headers: CORS });
      return proxyDownload(u);
    }
    if (url.pathname === '/media') {
      const u = url.searchParams.get('u') || '';
      if (!u) return new Response('missing u', { status: 400, headers: CORS });
      return proxyMedia(u, req);
    }
    if (url.pathname === '/conv') return convert(req);
    if (url.pathname === '/hls') {
      const u = url.searchParams.get('u') || '';
      if (!u) return new Response('missing u', { status: 400, headers: CORS });
      return proxyHls(u, req);
    }
    if (url.pathname === '/ytcheck') {
      let v = (url.searchParams.get('v') || url.searchParams.get('url') || '').trim();
      const mm = v.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/|\/v\/)([A-Za-z0-9_-]{11})/);
      if (mm) v = mm[1];
      if (!/^[A-Za-z0-9_-]{11}$/.test(v)) return jout({ ok: false, reason: 'not a youtube link' }, 400);
      const j = await ytPublic(v);
      return jout(j ? { ok: true, title: j.title, author: j.author_name } : { ok: false, reason: 'not a public video' });
    }
    if (url.pathname === '/file') {
      const u = url.searchParams.get('u') || '';
      if (!u) return new Response('missing u', { status: 400, headers: CORS });
      return proxyFile(u, req, url.searchParams.get('fn') || '');
    }
    if (url.pathname === '/ia/search') return iaJson(url, '/services/search/beta/page_production/');
    if (url.pathname === '/ia/adv') return iaJson(url, '/advancedsearch.php');
    if (url.pathname.indexOf('/ia/meta/') === 0) {
      const id = iaSplit(url.pathname, '/ia/meta/');
      if (!id) return new Response('bad archive id', { status: 400, headers: CORS });
      return iaJson(url, '/metadata/' + encodeURIComponent(id.id));
    }
    if (url.pathname.indexOf('/ia/img/') === 0) return iaImage(url, '/ia/img/');
    if (url.pathname.indexOf('/ia/raw/') === 0) return iaStream(url, req, '/ia/raw/', false);
    if (url.pathname.indexOf('/ia/dl/') === 0) return iaStream(url, req, '/ia/dl/', true);
    if (url.pathname === '/ia/pass') return iaPass(url, req);
    if (url.pathname === '/sp/score') return spScore(url);
    if (url.pathname === '/reddit') return proxyReddit(url);
    if (url.pathname === '/feed') return proxyFeed(url);
    if (url.pathname === '/rss') return proxyRss(url);
    if (url.pathname === '/refresh') {
      const r = await refresh(env, 'http');
      return new Response(JSON.stringify(r), { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
    }
    const s = await loadState(env);
    if (url.pathname === '/health') {
      const body = { gen: s.gen, files: Object.keys(s.files || {}), health: s.health, turn: s.turn };
      return new Response(JSON.stringify(body, null, 1), { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
    }
    const body = { gen: s.gen, files: s.files || {}, status: s.status || {}, health: s.health || { failed: [], consec: {}, sources: {} } };
    return new Response(JSON.stringify(body), { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
  },
};