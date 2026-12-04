import re, json, html, datetime

x = open('/tmp/thn.xml', encoding='utf-8', errors='replace').read()
items = re.findall(r'<item>(.*?)</item>', x, re.S)

def g(b, tag):
    m = re.search(r'<%s[^>]*>(.*?)</%s>' % (tag, tag), b, re.S)
    return m.group(1).strip() if m else ''

def strip(s):
    s = re.sub(r'<!\[CDATA\[(.*?)\]\]>', r'\1', s, flags=re.S)
    s = re.sub(r'<[^>]+>', ' ', s)
    s = html.unescape(s)
    return re.sub(r'\s+', ' ', s).strip()

out = []
for b in items:
    title = strip(g(b, 'title'))
    desc = strip(g(b, 'description'))
    link = strip(g(b, 'link'))
    pub = strip(g(b, 'pubDate'))
    cat = [strip(c) for c in re.findall(r'<category[^>]*>(.*?)</category>', b, re.S)]
    ts = ''
    try:
        dt = datetime.datetime.strptime(pub, '%a, %d %b %Y %H:%M:%S %z')
        ts = dt.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    except Exception:
        pass
    if not title or not link:
        continue
    if len(desc) > 320:
        desc = desc[:317].rsplit(' ', 1)[0] + '…'
    out.append({'t': title, 'd': desc, 'u': link, 'ts': ts, 'c': (cat[0] if cat else '')})

out.sort(key=lambda i: i['ts'], reverse=True)
body = ',\n'.join(json.dumps(i, ensure_ascii=False) for i in out)
stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
js = '/* أمن سيبراني — The Hacker News feed snapshot. Rewrite this file to refresh it. */\n'
js += 'var SECSTAMP="%s";\n' % stamp
js += 'var SECNEWS=[\n' + body + '\n];\n'
open('/downloads/nightwave-live/secnews.js', 'w', encoding='utf-8').write(js)
print(len(out), 'items', out[0]['ts'] if out else '')
