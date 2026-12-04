import re, json, html, datetime, subprocess, os

FEEDS = [
    ('wildhunt', 'The Wild Hunt', 'https://wildhunt.org/feed'),
    ('paganfed', 'The Pagan Federation', 'https://www.paganfed.org/feed'),
    ('druidnet', 'The Druid Network', 'https://druidnetwork.org/feed/'),
]

def fetch(url):
    out = '/tmp/pf_%s.xml' % abs(hash(url))
    subprocess.run(['curl', '-sL', '--max-time', '25', '-o', out, url], check=False)
    try:
        return open(out, encoding='utf-8', errors='replace').read()
    except Exception:
        return ''

def g(b, tag):
    m = re.search(r'<%s[^>]*>(.*?)</%s>' % (tag, tag), b, re.S)
    return m.group(1).strip() if m else ''

def strip(s):
    s = re.sub(r'<!\[CDATA\[(.*?)\]\]>', r'\1', s, flags=re.S)
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()

items = []
for sid, name, url in FEEDS:
    x = fetch(url)
    for b in re.findall(r'<item>(.*?)</item>', x, re.S):
        title = strip(g(b, 'title'))
        desc = strip(g(b, 'description'))
        link = strip(g(b, 'link'))
        pub = strip(g(b, 'pubDate'))
        if not title or not link:
            continue
        ts = ''
        for fmt in ('%a, %d %b %Y %H:%M:%S %z', '%a, %d %b %Y %H:%M:%S %Z'):
            try:
                dt = datetime.datetime.strptime(pub, fmt)
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=datetime.timezone.utc)
                ts = dt.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
                break
            except Exception:
                pass
        if len(desc) > 300:
            desc = desc[:297].rsplit(' ', 1)[0] + '…'
        items.append({'t': title, 'd': desc, 'u': link, 'ts': ts, 's': sid, 'sn': name})

seen = set()
uniq = []
for i in items:
    k = i['u']
    if k in seen:
        continue
    seen.add(k)
    uniq.append(i)
uniq.sort(key=lambda i: i['ts'], reverse=True)

body = ',\n'.join(json.dumps(i, ensure_ascii=False) for i in uniq)
stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
js = '/* بيجن وويتش كرافت — feed snapshots. Rewrite this file to refresh. */\n'
js += 'var PAGANSTAMP="%s";\n' % stamp
js += 'var PAGANNEWS=[\n' + body + '\n];\n'
open('/downloads/nightwave-live/pagannews.js', 'w', encoding='utf-8').write(js)
print(len(uniq), 'items', {s: sum(1 for i in uniq if i['s'] == s) for s, _, _ in FEEDS})
