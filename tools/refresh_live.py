#!/usr/bin/env python3
"""Hourly refresh of the baked data files (stdlib only, runs in GitHub Actions).
Each section is independent: if a source fails, the old file is kept untouched,
so its stamp stays old and the page says it is stale."""
import re, json, html, datetime, os, sys, email.utils, urllib.request, urllib.parse, urllib.error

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

def write(name, header, vars_, live=True, force=False):
    """Pages only rebuilds well a few times an hour, so a file is rewritten when its content changed
    (at most every MIN_GAP_MIN) or when its stamp is older than MAX_AGE_MIN."""
    path = os.path.join(ROOT, name)
    js = header + '\n' + ''.join(vars_)
    if live: LIVE[name] = js   # always the newest text; goes to the data branch every run, unthrottled
    if os.path.exists(path) and not force:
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

# --- أدب وثقافة -------------------------------------------------------------
# akhbarelyom.com/adab (the old source) started answering every server-side fetch with
# 403 + a Cloudflare "Just a moment" challenge on 2026-12-04, so the feed is built from
# almodon.com's culture section instead. Same file contract as before:
#   var ADABSTAMP="YYYY-MM-DD HH:MM UTC"; var ADAB=[{t,d,hm,ex,img,u}];
ADAB_SRC = 'https://www.almodon.com/rss/culture'
ADAB_HOST = 'almodon.com'
try:
    from zoneinfo import ZoneInfo
    ADAB_TZ = ZoneInfo('Africa/Cairo')
except Exception:
    ADAB_TZ = datetime.timezone(datetime.timedelta(hours=2))

def adab_body(u):
    """The article's opening paragraphs, so a card gets a real excerpt, not a one-line blurb."""
    try:
        page = fetch(u, tries=1)
    except Exception:
        return ''
    i = page.rfind('details-body')          # the first hit is the class rule inside <style>
    seg = page[i:i + 30000] if i > 0 else page
    paras = [strip(p) for p in re.findall(r'<p[^>]*>([\s\S]*?)</p>', seg)]
    keep = [p for p in paras if len(p) >= 60 and 'اشترك' not in p and 'نشرة المدن' not in p]
    return ' '.join(keep[:3])

def job_adab():
    x = fetch(ADAB_SRC)
    fresh = []
    for b in re.findall(r'<item>(.*?)</item>', x, re.S):
        t, u = strip(g(b, 'title')), strip(g(b, 'link'))
        if not t or not u or not re.search(r'[\u0600-\u06ff]', t): continue
        try:
            dt = email.utils.parsedate_to_datetime(strip(g(b, 'pubDate')))
        except Exception:
            continue
        if dt.tzinfo is None: dt = dt.replace(tzinfo=datetime.timezone.utc)
        loc = dt.astimezone(ADAB_TZ)
        fresh.append({'t': t, 'd': loc.strftime('%Y-%m-%d'),
                      'hm': loc.strftime('%I:%M ') + ('ص' if loc.hour < 12 else 'م'),
                      'ex': strip(g(b, 'description')), 'img': img(b), 'u': u})
    if len(fresh) < 4: raise Exception('too few items')
    # keep the items the file already holds, so the feed stays a rolling archive of the same source
    old = []
    path = os.path.join(ROOT, 'adab.js')
    if os.path.exists(path):
        try:
            m = re.search(r'var ADAB=(\[.*?\]);', open(path, encoding='utf-8').read(), re.S)
            if m: old = [i for i in json.loads(m.group(1)) if ADAB_HOST in (i.get('u') or '')]
        except Exception:
            old = []
    # the feed only carries a one-line blurb, so keep the longer excerpt an earlier run already
    # pulled from the article page instead of letting every run overwrite it with the blurb
    oldmap = dict((i['u'], i) for i in old)
    for i in fresh:
        o = oldmap.get(i['u'])
        if not o: continue
        if len(o.get('ex') or '') > len(i['ex']): i['ex'] = o['ex']
        if not i.get('img') and o.get('img'): i['img'] = o['img']
    seen, out = set(), []
    for i in fresh + old:
        if i['u'] in seen: continue
        seen.add(i['u']); out.append(i)
    out.sort(key=lambda i: i['d'], reverse=True)
    out = out[:60]
    # a longer excerpt only for items new since the last run (at most 12 page fetches per run)
    have, n = set(i['u'] for i in old), 0
    for i in out:
        if i['u'] in have or len(i['ex']) >= 400: continue
        if n >= 12: break
        n += 1
        more = adab_body(i['u'])
        if more: i['ex'] = clip(more, 600)
    out.sort(key=lambda i: i['d'], reverse=True)
    write('adab.js', '/* أدب وثقافة — almodon.com/culture feed snapshot. Rewritten hourly by tools/refresh_live.py. */',
          ['var ADABSTAMP="%s";\n' % stamp(), 'var ADAB=%s;\n' % rows(out)])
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


PAPERS = [  # (slug the page keys on, url template for one day's edition, how to read an unclear answer)
 # wafd answers a Cloudflare challenge to anything automated while its PDF opens fine in a browser,
 # so a 403 there means "cannot tell" and the button stays. Watan's date-based link is dead outright
 # (404 for every day since 14 Dec; it moved to numeric issue ids), so anything short of a real PDF hides it.
 ('wafd', 'https://www.alwafd.news/Upload/pdf/{dmy}/1.pdf', 'lenient'),
 ('watan', 'https://www.elwatannews.com/data/iframe/pdf/{ymd}.pdf', 'strict'),
]
PAPER_UA = 'Mozilla/5.0'   # a browser-looking UA gets a Cloudflare challenge instead of the server's own answer

def paper_code(url):
    """(code, content-type) for one PDF url, or (None, '') when the answer is unclear."""
    try:
        req = urllib.request.Request(url, headers={'User-Agent': PAPER_UA}, method='HEAD')
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, (r.headers.get('Content-Type') or '').lower()
    except urllib.error.HTTPError as e:
        return e.code, (e.headers.get('Content-Type') or '').lower() if e.headers else ''
    except Exception:
        return None, ''

def job_papers():
    """Is today's print edition really there on the paper's own server?
    Today and yesterday are both asked, so a dead link pattern (both days missing) is
    never reported as "today's edition is not out yet". Anything unclear - a Cloudflare
    challenge, a timeout - stays 'unknown' and the page keeps offering the link."""
    now = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=2)  # Cairo
    yest = now - datetime.timedelta(days=1)
    out = {'date': now.strftime('%Y-%m-%d'), 'checked': now.strftime('%H:%M'), 'papers': {}}
    for slug, tpl, mode in PAPERS:
        def u_for(d):
            return tpl.replace('{dmy}', d.strftime('%d-%m-%Y')).replace('{ymd}', d.strftime('%Y%m%d'))
        u, uy = u_for(now), u_for(yest)
        code, ct = paper_code(u)
        row = {'url': u, 'code': code, 'mode': mode}
        if code == 200 and ('pdf' in ct or not ct):
            row['status'] = 'ok'
        elif mode == 'strict':
            row['status'] = 'broken'
        elif code in (404, 410) or (code == 200 and 'html' in ct):
            ycode, yct = paper_code(uy)
            row['yesterday'] = ycode
            yok = ycode == 200 and ('pdf' in yct or not yct)
            row['status'] = 'notyet' if yok else 'broken'
        else:
            row['status'] = 'unknown'
        out['papers'][slug] = row
    return out

COUNTRIES = [  # (geo, Arabic name, flag): the Middle East and North Africa first, then the big countries
 ('EG','مصر','🇪🇬'),('SA','السعودية','🇸🇦'),('AE','الإمارات','🇦🇪'),('KW','الكويت','🇰🇼'),('QA','قطر','🇶🇦'),('JO','الأردن','🇯🇴'),
 ('LB','لبنان','🇱🇧'),('IQ','العراق','🇮🇶'),('PS','فلسطين','🇵🇸'),('SY','سوريا','🇸🇾'),('MA','المغرب','🇲🇦'),('DZ','الجزائر','🇩🇿'),
 ('TN','تونس','🇹🇳'),('LY','ليبيا','🇱🇾'),('TR','تركيا','🇹🇷'),('IL','إسرائيل','🇮🇱'),
 ('US','أمريكا','🇺🇸'),('GB','بريطانيا','🇬🇧'),('IN','الهند','🇮🇳'),('DE','ألمانيا','🇩🇪'),('FR','فرنسا','🇫🇷'),('BR','البرازيل','🇧🇷'),
 ('RU','روسيا','🇷🇺'),('JP','اليابان','🇯🇵'),('ID','إندونيسيا','🇮🇩'),('NG','نيجيريا','🇳🇬'),('ES','إسبانيا','🇪🇸'),('IT','إيطاليا','🇮🇹'),
 ('KR','كوريا الجنوبية','🇰🇷'),('MX','المكسيك','🇲🇽')]
SITE_GEOS = ['EG','SA','AE','KW','QA','JO','LB','IQ','MA','DZ','TN','TR','IL','US','GB','IN','DE','FR','BR','RU','JP','ID']

def file_stamp(path, var):
    try:
        old = open(path, encoding='utf-8').read()
        m = re.search(r'var %s="(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d) UTC"' % var, old)
        if m: return datetime.datetime(*map(int, m.groups()), tzinfo=datetime.timezone.utc), old
    except Exception: pass
    return None, ''

def job_kw():
    """Google Trends daily-search RSS per country. Polite: refetched at most every 25 minutes, otherwise the last good copy is kept."""
    prev_path = os.environ.get('LIVE_PREV', '/tmp/last_live.json')
    prev_js = ''
    try: prev_js = json.load(open(prev_path, encoding='utf-8')).get('files', {}).get('keywords.js', '')
    except Exception: pass
    m = re.search(r'var KWSTAMP="(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d) UTC"', prev_js)
    if m:
        t = datetime.datetime(*map(int, m.groups()), tzinfo=datetime.timezone.utc)
        if (datetime.datetime.now(datetime.timezone.utc) - t).total_seconds() < 25 * 60:
            LIVE['keywords.js'] = prev_js
            return 'skipped (fresh enough, last fetch %s)' % t.strftime('%H:%M')
    import time
    data, bad = {}, []
    for geo, ar, fl in COUNTRIES:
        try:
            x = fetch('https://trends.google.com/trending/rss?geo=' + geo, tries=2)
            rows_ = []
            for b in re.findall(r'<item>(.*?)</item>', x, re.S):
                t_, v = strip(g(b, 'title')), strip(g(b, 'ht:approx_traffic'))
                if t_: rows_.append({'t': t_, 'v': v})
            if rows_: data[geo] = rows_[:10]
            else: bad.append(geo)
        except Exception:
            bad.append(geo)
        time.sleep(0.4)
    if len(data) < 15: raise Exception('only %d countries fetched (%s failed)' % (len(data), ','.join(bad)))
    meta = [{'g': g_, 'n': n, 'f': f} for g_, n, f in COUNTRIES if g_ in data]
    write('keywords.js', '/* أكتر البحث في كل بلد — Google Trends daily search RSS per country. Rewritten by tools/refresh_live.py. */',
          ['var KWSTAMP="%s";\n' % stamp(), 'var KWCOUNTRIES=%s;\n' % json.dumps(meta, ensure_ascii=False), 'var KWDATA=%s;\n' % json.dumps(data, ensure_ascii=False)])
    return '%d countries%s' % (len(data), (', failed: ' + ','.join(bad)) if bad else '')

ADULT = re.compile(r'(porn|xxx|xnxx|xvideo|xhamster|xlxx|sikis|chaturbate|onlyfans|hentai|nsfw|escort|nude|naked|redtube|youporn|arabx|arab-xn|arabhot|adult|bokep|erotic|fuck|slut|milf|tube8|spankbang|livejasmin|brazzers|stripchat|eporner|beeg|txxx|javhd|hdsex|hdxxx|hotx|sextube|sexvid|sexcam|sexchat|aflam18|3gp|porno|fetish|amateur|xmovies|fap|auntmia|sexo|aflam|3rab.?xn|boyfriendtv|sex69|sexy|arabsex|hotarab|xnostars|noodle|fyptt|tikporn|neporn|erome|thotsbay|sex\\d|sex\\b)', re.I)
GAMBLE = re.compile(r'(1xbet|1xlite|1win|melbet|mostbet|linebet|parimatch|22bet|bet365|betway|dafabet|bwin|joycasino|vulkan|azino|pokerdom|pinup|pin-up|casino|slots|betting|jackpot|betwinner|stake\.)', re.I)
NOISE = re.compile(r'^(cdn|static|assets|img|images|api|media|files|download|dl|mail|smtp|ns\d|z\d|s\d|m)\.', re.I)

def regdom(u):
    """origin -> registrable-ish domain: drop scheme, port, path, www, and a subdomain in front of a known second level."""
    h = re.sub(r'^https?://', '', u).strip('/')
    h = h.split('/')[0].split(':')[0].strip('.').lower()
    h = re.sub(r'^www\d*\.', '', h)
    p = h.split('.')
    if len(p) > 2 and p[-2] in ('gov', 'com', 'edu', 'org', 'net', 'ac', 'co', 'sch', 'mil', 'nic', 'or', 'ne', 'go'):
        return '.'.join(p[-3:])
    return '.'.join(p[-2:]) if len(p) > 2 else h

def crux_rows(text):
    """yield (registrable domain, rank bucket) from a CrUX csv"""
    for line in text.splitlines()[1:]:
        o, _, r = line.rpartition(',')
        if not o or not r: continue
        yield regdom(o), r

def job_sites():
    """Chrome UX Report top lists (zakird/crux-top-lists mirror of Google's public CrUX data): top-1000 bucket per country plus the global top-1000. Monthly data, so checked at most once a day."""
    path = os.path.join(ROOT, 'sites.js')
    t, old = file_stamp(path, 'SITESSTAMP')
    if t and (datetime.datetime.now(datetime.timezone.utc) - t).total_seconds() < 24 * 3600:
        return 'skipped (checked %s)' % t.strftime('%Y-%m-%d %H:%M')
    import gzip
    base = 'https://raw.githubusercontent.com/zakird/crux-top-lists/main/data/country/%s/%s.csv.gz'
    gbase = 'https://raw.githubusercontent.com/zakird/crux-top-lists/main/data/global/%s.csv.gz'
    now = datetime.datetime.now(datetime.timezone.utc)
    months, y, mo = [], now.year, now.month
    for _ in range(5):
        months.append('%04d%02d' % (y, mo)); mo -= 1
        if mo == 0: y, mo = y - 1, 12

    def get(url):
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        return gzip.decompress(urllib.request.urlopen(req, timeout=90).read()).decode('utf-8', errors='replace')

    out, used, hidden, keep = {}, None, 0, 0
    for geo in SITE_GEOS:
        got = None
        for mth in ([used] if used else []) + months:
            try:
                got = (mth, get(base % (geo.lower(), mth))); break
            except Exception:
                continue
        if not got: raise Exception('no CrUX list for ' + geo)
        used = used or got[0]
        top = set()
        for d, r in crux_rows(got[1]):
            if r != '1000' or not d: continue
            if ADULT.search(d) or GAMBLE.search(d) or NOISE.match(d): hidden += 1; continue
            top.add(d)
        out[geo] = sorted(top)

    glob = None
    for mth in (['current'] + months):
        try:
            glob = get(gbase % mth); break
        except Exception:
            continue
    if glob is None: raise Exception('no global CrUX list')
    g1000 = set()
    for d, r in crux_rows(glob):
        if r != '1000' or not d: continue
        if ADULT.search(d) or GAMBLE.search(d) or NOISE.match(d): continue
        g1000.add(d); keep += 1
    SRC['crux-top-lists'] = 'ok'
    write('sites.js', '/* أشهر المواقع على كروم — Chrome UX Report top-1000 bucket per country + global top-1000. Rewritten by tools/refresh_live.py. */',
          ['var SITESSTAMP="%s";\n' % stamp(), 'var SITESMONTH="%s";\n' % used, 'var SITESGEOS=%s;\n' % json.dumps(SITE_GEOS),
           'var GLOBAL1000=%s;\n' % json.dumps(sorted(g1000), ensure_ascii=False),
           'var SITES=%s;\n' % json.dumps(out, ensure_ascii=False)], live=False, force=True)
    return '%s, %d countries, %d global, %d hidden' % (used, len(out), len(g1000), hidden)

def valid(name, js):
    return bool(js) and js.lstrip().startswith('/*') and re.search(r'var \w*STAMP="\d{4}-\d\d-\d\d \d\d:\d\d UTC"', js) and js.count('var ') >= 2 and js.rstrip().endswith(';')

if __name__ == '__main__':
    # retired: the always-on self-dispatching loop is gone. If a stale loop run is still alive, it does nothing.
    if os.environ.get('GITHUB_WORKFLOW') == 'refresh-loop':
        print('refresh-loop is retired; nothing to do.')
        sys.exit(0)
    FILES = {'cyber': 'secnews.js', 'trends': 'trends.js', 'halt': 'haltaalam.js', 'pagan': 'pagannews.js', 'kw': 'keywords.js', 'adab': 'adab.js'}
    prev = {}
    try: prev = json.load(open(os.environ.get('LIVE_PREV', '/tmp/last_live.json'), encoding='utf-8'))
    except Exception: pass
    pfiles, phealth = prev.get('files', {}), prev.get('health', {}).get('consec', {})
    failed, consec = [], {}
    for name, fn in (('cyber', job_sec), ('trends', job_trends), ('halt', job_halt), ('pagan', job_pagan), ('kw', job_kw), ('adab', job_adab)):
        f = FILES[name]
        try:
            print(name, 'ok', fn())
            if not valid(f, LIVE.get(f)):
                raise Exception('built file failed validation')
            consec[name] = 0
        except Exception as e:
            print(name, 'FAILED, last good data kept:', e)
            LIVE.pop(f, None); failed.append(name); consec[name] = phealth.get(name, 0) + 1
    try: print('sites ok', job_sites()); consec['sites'] = 0
    except Exception as e:
        print('sites FAILED, old file kept:', e); failed.append('sites'); consec['sites'] = phealth.get('sites', 0) + 1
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
    try: papers = job_papers()
    except Exception as e:
        print('papers check failed, keeping the previous answer:', e); papers = prev.get('papers')
    out = os.environ.get('LIVE_OUT', '/tmp/live.json')
    payload = {'gen': gen, 'files': files, 'status': st, 'health': health}
    if papers: payload['papers'] = papers
    json.dump(payload, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
    print('wrote', out, len(files), 'files; failed sections:', failed)
    if len([x for x in failed if x in FILES]) == len(FILES): sys.exit(3)   # nothing refreshed at all: mark the run as failed so it shows red
