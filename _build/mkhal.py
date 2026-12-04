import re, json, html, datetime

x = open('/tmp/ht.xml', encoding='utf-8', errors='replace').read()
items = re.findall(r'<item>(.*?)</item>', x, re.S)

def g(b, t):
    m = re.search(r'<%s[^>]*>(.*?)</%s>' % (t, t), b, re.S)
    return m.group(1).strip() if m else ''

def clean(s):
    s = re.sub(r'<!\[CDATA\[(.*?)\]\]>', r'\1', s, flags=re.S)
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()

def img(b):
    for pat in (r'<media:content[^>]*url="([^"]+)"', r'<enclosure[^>]*url="([^"]+)"',
                r'<img[^>]+src="([^"]+)"'):
        m = re.search(pat, b)
        if m:
            return m.group(1)
    return ''

out = []
for b in items:
    title = clean(g(b, 'title'))
    desc = clean(g(b, 'description'))
    link = g(b, 'link')
    pub = clean(g(b, 'pubDate'))
    body = g(b, 'content:encoded') or ''
    im = img(body) or img(b)
    if not title or not link:
        continue
    if not re.search(r'[\u0600-\u06ff]', title):
        continue  # the feed carries each story in Arabic and English; keep the Arabic one
    ts = ''
    try:
        dt = datetime.datetime.strptime(pub, '%a, %d %b %Y %H:%M:%S %z')
        ts = dt.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    except Exception:
        pass
    if len(desc) > 260:
        desc = desc[:257].rsplit(' ', 1)[0] + '…'
    out.append({'t': title, 'd': desc, 'u': link, 'ts': ts, 'i': im})

out.sort(key=lambda i: i['ts'], reverse=True)
stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
js = '/* هل تعلم — haltaalam.info feed snapshot. Rewrite this file to refresh. */\n'
js += 'var HALTSTAMP="%s";\n' % stamp
js += 'var HALTAALAM=[\n' + ',\n'.join(json.dumps(i, ensure_ascii=False) for i in out) + '\n];\n'
open('/downloads/nightwave-live/haltaalam.js', 'w', encoding='utf-8').write(js)
print(len(out), 'items; with image:', sum(1 for i in out if i['i']))
