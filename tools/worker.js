/* Nightwave live data Worker.
 * One cron trigger, round-robin tasks, one KV write per invocation.
 * Serves the same live.json shape as the GitHub data branch, with CORS:
 *   { gen, files: { "<name>.js": "<text>" }, status: {...}, health: { failed:[], consec:{}, sources:{} } }
 * Last good text per section is kept in KV, so a blocked source never blanks the site.
 */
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
      if (!r.ok) { last = new Error('HTTP ' + r.status); continue; }
      return await r.text();
    } catch (e) { last = e; }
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
    const x = await get('https://trends.google.com/trending/rss?geo=EG');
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
        const x = await get('https://trends.google.com/trending/rss?geo=' + geo);
        const rows = [];
        for (const b of items(x)) {
          const t = strip(tag(b, 'title')), v = strip(tag(b, 'ht:approx_traffic'));
          if (t) rows.push({ t, v });
        }
        if (rows.length >= 3) { s.kw[geo] = rows.slice(0, 10); ok++; }
      } catch (e) { /* keep last good for this country */ }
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
    return detail;
  } catch (e) {
    s.health.consec[name] = (s.health.consec[name] || 0) + 1;
    s.health.failed = [...new Set([...(s.health.failed || []), name])];
    throw e;
  }
}

async function refresh(env, how) {
  const s = await loadState(env);
  const turn = (s.turn || 0) + 1;
  const failedNow = (s.health.failed || []).filter(n => (s.health.consec[n] || 0) <= 2 && PLAN.indexOf(n) >= 0);
  const name = failedNow.length ? failedNow[0] : PLAN[turn % PLAN.length];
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

export default {
  async scheduled(event, env, ctx) {
    console.log('cron-fire ' + (event && event.cron ? event.cron : '?'));
    ctx.waitUntil((async () => {
      try {
        const r = await refresh(env, 'cron');
        console.log('cron-ok ' + JSON.stringify(r));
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
    if (url.pathname === '/reddit') return proxyReddit(url);
    if (url.pathname === '/feed') return proxyFeed(url);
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
