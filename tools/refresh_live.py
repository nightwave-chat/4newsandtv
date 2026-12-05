#!/usr/bin/env python3
"""Hourly refresh of the baked data files (stdlib only, runs in GitHub Actions).
Each section is independent: if a source fails, the old file is kept untouched,
so its stamp stays old and the page says it is stale."""
import re, json, html, datetime, os, sys, urllib.request, urllib.parse, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'

SRC = {}
LIVE = {}

def fetch(url, tries=2):
    last = None
    for _ in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en,ar;q=0.8'})
            with urllib.request.urlopen(req, timeout=25) as r:
                SRC[url] = 'ok'
                return r.read().decode('utf-8', errors='replace')
        except urllib.error.HTTPError as e:
            last = e; SRC[url] = 'HTTP %d' % e.code
        except Exception as e:
            last = e; SRC[url] = type(e).__name__
    raise last

def stamp():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')

def g(b, tag):
    m = re.search(r'<%s[^>]*>(.*?)</%s>' % (tag, tag), b, re.S)
    return m.group(1).strip() if m else ''

def strip(s):
    s = re.sub(r'<!\[CDATA\[(.*?)\]\]>', r'\1', s, flags=re.S)
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()

def img(b):
    for pat in (r'<media:content[^>]*url="([^"]+)"', r'<enclosure[^>]*url="([^"]+)"', r'<img[^>]+src="([^"]+)"'):
        m = re.search(pat, b)
        if m:
            return m.group(1)
    return ''

def utc(pub):
    for fmt in ('%a, %d %b %Y %H:%M:%S %z', '%a, %d %b %Y %H:%M:%S %Z'):
        try:
            dt = datetime.datetime.strptime(pub, fmt)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=datetime.timezone.utc)
            return dt.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        except Exception:
            pass
    return ''

def clip(s, n):
    return s if len(s) <= n else s[:n - 3].rsplit(' ', 1)[0] + '…'

MIN_GAP_MIN = 10     # do not rewrite a file more often than this unless nothing else changed
MAX_AGE_MIN = 30     # always rewrite at least this often so the stamp stays honest

def body_of(js):
    return re.sub(r'var \w*STAMP="[^"]*";\n', '', re.sub(r'^/\*.*?\*/\n', '', js, flags=re.S))

def write(name, header, vars_):
    """Pages only rebuilds well a few times an hour, so a file is rewritten when its content changed
    (at most every MIN_GAP_MIN) or when its stamp is older than MAX_AGE_MIN."""
    path = os.path.join(ROOT, name)
    js = header + '\n' + ''.join(vars_)
    LIVE[name] = js   # always the newest text; goes to the data branch every run, unthrottled
    if os.path.exists(path):
        old = open(path, encoding='utf-8').read()
        m = re.search(r'var \w*STAMP="(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d) UTC"', old)
        if m:
            t = datetime.datetime(*map(int, m.groups()), tzinfo=datetime.timezone.utc)
            age = (datetime.datetime.now(datetime.timezone.utc) - t).total_seconds() / 60
            same = body_of(old) == body_of(js)
            if (same and age < MAX_AGE_MIN) or (not same and age < MIN_GAP_MIN):
                print(name, 'skipped write (age %.0f min, unchanged=%s)' % (age, same))
                return
    with open(path, 'w', encoding='utf-8') as f:
        f.write(js)

def rows(arr):
    return '[\n' + ',\n'.join(json.dumps(i, ensure_ascii=False) for i in arr) + '\n]'

def job_sec():
    x = fetch('https://feeds.feedburner.com/TheHackersNews')
    out = []
    for b in re.findall(r'<item>(.*?)</item>', x, re.S):
        t, d, l = strip(g(b, 'title')), strip(g(b, 'description')), strip(g(b, 'link'))
        cat = [strip(c) for c in re.findall(r'<category[^>]*>(.*?)</category>', b, re.S)]
        if t and l:
            out.append({'t': t, 'd': clip(d, 320), 'u': l, 'ts': utc(strip(g(b, 'pubDate'))), 'c': cat[0] if cat else ''})
    if len(out) < 5: raise Exception('too few items')
    out.sort(key=lambda i: i['ts'], reverse=True)
    write('secnews.js', '/* أمن سيبراني — The Hacker News feed snapshot. Rewritten hourly by tools/refresh_live.py. */',
          ['var SECSTAMP="%s";\n' % stamp(), 'var SECNEWS=%s;\n' % rows(out)])
    return len(out)

def job_pagan():
    feeds = [('wildhunt', 'The Wild Hunt', 'https://wildhunt.org/feed'), ('paganfed', 'The Pagan Federation', 'https://www.paganfed.org/feed'),
             ('druidnet', 'The Druid Network', 'https://druidnetwork.org/feed/')]
    items, ok = [], 0
    for sid, name, url in feeds:
        try: x = fetch(url)
        except Exception: continue
        ok += 1
        for b in re.findall(r'<item>(.*?)</item>', x, re.S):
            t, d, l = strip(g(b, 'title')), strip(g(b, 'description')), strip(g(b, 'link'))
            if t and l:
                items.append({'t': t, 'd': clip(d, 300), 'u': l, 'ts': utc(strip(g(b, 'pubDate'))), 's': sid, 'sn': name})
    seen, uniq = set(), []
    for i in items:
        if i['u'] not in seen:
            seen.add(i['u']); uniq.append(i)
    if ok < len(feeds) or len(uniq) < 5: raise Exception('feeds ok %d, items %d' % (ok, len(uniq)))
    uniq.sort(key=lambda i: i['ts'], reverse=True)
    write('pagannews.js', '/* بيجن وويتش كرافت — feed snapshots. Rewritten hourly by tools/refresh_live.py. */',
          ['var PAGANSTAMP="%s";\n' % stamp(), 'var PAGANNEWS=%s;\n' % rows(uniq)])
    return len(uniq)

def job_halt():
    x = fetch('https://haltaalam.info/feed/')
    out = []
    for b in re.findall(r'<item>(.*?)</item>', x, re.S):
        t, d, l = strip(g(b, 'title')), strip(g(b, 'description')), g(b, 'link')
        if not t or not l or not re.search(r'[\u0600-\u06ff]', t): continue
        body = g(b, 'content:encoded') or ''
        out.append({'t': t, 'd': clip(d, 260), 'u': strip(l), 'ts': utc(strip(g(b, 'pubDate'))), 'i': img(body) or img(b)})
    if len(out) < 5: raise Exception('too few items')
    out.sort(key=lambda i: i['ts'], reverse=True)
    write('haltaalam.js', '/* هل تعلم — haltaalam.info feed snapshot. Rewritten hourly by tools/refresh_live.py. */',
          ['var HALTSTAMP="%s";\n' % stamp(), 'var HALTAALAM=%s;\n' % rows(out)])
    return len(out)

def old_var(src, name):
    m = re.search(r'var %s=(.*?);\n(?=var |\Z)' % name, src, re.S)
    return m.group(1) if m else None

def job_trends():
    path = os.path.join(ROOT, 'trends.js')
    old = open(path, encoding='utf-8').read() if os.path.exists(path) else ''
    now = stamp()
    res = {}
    # Google Trends Egypt: official public RSS
    try:
        x = fetch('https://trends.google.com/trending/rss?geo=EG')
        gt = []
        for b in re.findall(r'<item>(.*?)</item>', x, re.S):
            t = strip(g(b, 'title')); v = strip(g(b, 'ht:approx_traffic'))
            if t: gt.append({'t': t, 'v': v})
        if len(gt) < 5: raise Exception('too few')
        res['G'] = (json.dumps(gt[:30], ensure_ascii=False), now)
    except Exception as e:
        print('google trends failed:', e)
    # X trends Egypt via getdaytrends (a public page, no login)
    try:
        x = fetch('https://getdaytrends.com/egypt/')
        xs = []
        for m in re.finditer(r'<td class="main"><a class="string" href="[^"]*">([^<]+)</a>(?:<div class="desc"><span class="small text-muted">([^<]*))?', x):
            t = html.unescape(m.group(1)).strip(); v = (m.group(2) or '').replace('tweets', '').strip()
            if t and t not in [i['t'] for i in xs]: xs.append({'t': t, 'v': v})
        if len(xs) < 5: raise Exception('too few')
        res['X'] = (json.dumps(xs[:30], ensure_ascii=False), now)
    except Exception as e:
        print('x trends failed:', e)
    if not res: raise Exception('both trend sources failed')
    xv = res['X'][0] if 'X' in res else (old_var(old, 'XTRENDS') or '[]')
    xs_ = res['X'][1] if 'X' in res else (old_var(old, 'XSTAMP') or old_var(old, 'TRENDSTAMP') or '"%s"' % now).strip('"')
    gv = res['G'][0] if 'G' in res else (old_var(old, 'GTRENDS') or '[]')
    gs_ = res['G'][1] if 'G' in res else (old_var(old, 'GSTAMP') or old_var(old, 'TRENDSTAMP') or '"%s"' % now).strip('"')
    write('trends.js', '/* تريند مصر — Rewritten hourly by tools/refresh_live.py. XSTAMP and GSTAMP are when each list was last fetched successfully. */',
          ['var TRENDSTAMP="%s";\n' % now, 'var XSTAMP="%s";\n' % xs_, 'var GSTAMP="%s";\n' % gs_,
           'var XTRENDS=%s;\n' % xv, 'var GTRENDS=%s;\n' % gv])
    return 'X:%s G:%s' % ('ok' if 'X' in res else 'kept old', 'ok' if 'G' in res else 'kept old')

def update_status():
    """status.json records only state changes (ok -> failing and back), so it does not cause a commit every run."""
    path = os.path.join(ROOT, 'status.json')
    try: old = json.load(open(path, encoding='utf-8'))
    except Exception: old = {}
    now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    new = {}
    for url, st in SRC.items():
        prev = old.get(url, {})
        new[url] = {'state': st, 'since': prev.get('since', now) if prev.get('state') == st else now}
    for url, v in old.items():
        new.setdefault(url, v)
    if {k: v['state'] for k, v in new.items()} != {k: v.get('state') for k, v in old.items()}:
        json.dump(new, open(path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

def valid(name, js):
    return bool(js) and js.lstrip().startswith('/*') and re.search(r'var \w*STAMP="\d{4}-\d\d-\d\d \d\d:\d\d UTC"', js) and js.count('var ') >= 2 and js.rstrip().endswith(';')

if __name__ == '__main__':
    FILES = {'cyber': 'secnews.js', 'trends': 'trends.js', 'halt': 'haltaalam.js', 'pagan': 'pagannews.js'}
    prev = {}
    try: prev = json.load(open(os.environ.get('LIVE_PREV', '/tmp/last_live.json'), encoding='utf-8'))
    except Exception: pass
    pfiles, phealth = prev.get('files', {}), prev.get('health', {}).get('consec', {})
    failed, consec = [], {}
    for name, fn in (('cyber', job_sec), ('trends', job_trends), ('halt', job_halt), ('pagan', job_pagan)):
        f = FILES[name]
        try:
            print(name, 'ok', fn())
            if not valid(f, LIVE.get(f)):
                raise Exception('built file failed validation')
            consec[name] = 0
        except Exception as e:
            print(name, 'FAILED, last good data kept:', e)
            LIVE.pop(f, None); failed.append(name); consec[name] = phealth.get(name, 0) + 1
    for u, st in SRC.items(): print('source', u, st)
    update_status()
    try: st = json.load(open(os.path.join(ROOT, 'status.json'), encoding='utf-8'))
    except Exception: st = {}
    # a section that failed this run keeps its previous good text, so live.json is never partial
    files = dict(pfiles); files.update(LIVE)
    for f in FILES.values():
        if f not in files:
            p = os.path.join(ROOT, f)
            if os.path.exists(p): files[f] = open(p, encoding='utf-8').read()
    gen = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')
    health = {'failed': failed, 'consec': consec, 'sources': {u: s for u, s in SRC.items()}}
    out = os.environ.get('LIVE_OUT', '/tmp/live.json')
    json.dump({'gen': gen, 'files': files, 'status': st, 'health': health}, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
    print('wrote', out, len(files), 'files; failed sections:', failed)
    if len(failed) == len(FILES): sys.exit(3)   # nothing refreshed at all: mark the run as failed so it shows red
