import json, re, datetime, html

TODAY = datetime.date(2026, 12, 4)
MONTHS = {'Jan':1,'Feb':2,'Mar':3,'Apr':4,'May':5,'Jun':6,'Jul':7,'Aug':8,'Sep':9,'Oct':10,'Nov':11,'Dec':12}
AR_DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')

def norm(s):
    return (s or '').replace('\u200f','').replace('\u200e','').replace('\u00a0',' ').strip()

# ---------- allevents ----------
raw = open('/tmp/ev2.json', encoding='utf-8').read().strip()
if raw.startswith('"') and raw.endswith('"'):
    raw = json.loads(raw)
data = json.loads(raw)['out']
events = []
for e in data:
    card = norm(e.get('card') or '')
    if not card:
        continue
    lines = [norm(x) for x in card.split('\n') if norm(x)]
    idx = None
    m = None
    for i, ln in enumerate(lines):
        m = re.match(r'(Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s*(\d{1,2})\s+(\w{3})\s*[•·]\s*(\d{1,2}):(\d{2})\s*(AM|PM)', ln)
        if m:
            idx = i
            break
    if not m:
        continue
    day, mon, hh, mm, ap = int(m.group(2)), MONTHS.get(m.group(3), 0), int(m.group(4)), int(m.group(5)), m.group(6)
    if not mon:
        continue
    year = TODAY.year
    try:
        d = datetime.date(year, mon, day)
    except ValueError:
        continue
    if (TODAY - d).days > 30:
        d = datetime.date(year + 1, mon, day)
    if ap == 'PM' and hh != 12:
        hh += 12
    if ap == 'AM' and hh == 12:
        hh = 0
    rest = lines[idx + 1:]
    title = rest[0] if rest else norm(e.get('t'))
    venue = rest[1] if len(rest) > 1 else ''
    venue = re.sub(r'\s+', ' ', venue).strip()
    events.append({'t': title[:160], 'venue': venue[:120], 'date': d.isoformat(),
                   'time': '%02d:%02d' % (hh, mm), 'link': e.get('h',''), 'src': 'allevents'})

# ---------- opera (Sayed Darwish only) ----------
try:
    cells = json.loads(open('/tmp/opera_cells.json', encoding='utf-8').read())
except Exception:
    cells = []
for c in cells:
    d = c.get('d','')
    if not re.match(r'\d{4}-\d{2}-\d{2}$', d):
        continue
    txt = norm(c.get('t','')).translate(AR_DIGITS)
    if 'سيد درويش' not in txt:
        continue
    parts = [p.strip() for p in txt.split('\n') if p.strip()]
    time = ''
    for p in parts:
        m = re.search(r'(\d{1,2})\s*(م|ص)', p)
        if m:
            h = int(m.group(1))
            if m.group(2) == 'م' and h != 12:
                h += 12
            if m.group(2) == 'ص' and h == 12:
                h = 0
            time = '%02d:00' % h
            break
    title = ''
    for p in parts:
        if 'سيد درويش' in p:
            title = p.split(',', 1)[1].strip() if ',' in p else p
            title = title.strip(' -–')
    if not title:
        continue
    events.append({'t': title[:160], 'venue': 'دار أوبرا الإسكندرية — مسرح سيد درويش', 'date': d,
                   'time': '', 'link': 'https://www.cairoopera.org/الحفلات/', 'src': 'opera'})

# ---------- bibliotheca ----------
events.append({'t': 'تكريم هاني شنودة — أوركسترا شباب مكتبة الإسكندرية',
               'venue': 'مكتبة الإسكندرية — مركز الفنون', 'date': '2026-12-04', 'time': '19:00',
               'link': 'https://www.bibalex.org/en/Events/ShowEvents.aspx', 'src': 'bibalex', 'price': '150 EGP'})

# drop aggregator copies of an event an official venue already lists
def toks(x):
    return set(w for w in re.split(r'[^\w\u0600-\u06ff]+', (x or '').lower()) if len(w) > 3)
SKIP_AR = ['Spanish night']
events = [e for e in events if not (e['src'] == 'allevents' and any(k.lower() in e['t'].lower() for k in SKIP_AR))]
official = [e for e in events if e['src'] != 'allevents']
kept = []
for e in events:
    if e['src'] == 'allevents':
        dup = False
        for o in official:
            if o['date'] == e['date'] and len(toks(o['t']) & toks(e['t'])) >= 2:
                dup = True
                break
        if dup:
            continue
    kept.append(e)
events = kept

# dedupe by (title, date)
seen = set()
out = []
for e in events:
    k = (re.sub(r'\W+', '', e['t'])[:40], e['date'])
    if k in seen:
        continue
    seen.add(k)
    out.append(e)

# drop past
out = [e for e in out if e['date'] >= TODAY.isoformat()]
out.sort(key=lambda e: (e['date'], e.get('time') or ''))

for e in out:
    e['t'] = html.escape(e['t'], quote=False)
    e['venue'] = html.escape(e['venue'], quote=False)

body = ',\n'.join(json.dumps(e, ensure_ascii=False) for e in out)
js = '''/* فعاليات إسكندرية — data file. A daily job can rewrite this file alone. */
var EVENTS=[
''' + body + '''
];
var EVENT_SOURCES=[
 {id:"allevents", n:"allevents.in (مجمّع)", url:"https://allevents.in/alexandria-eg", state:"ok"},
 {id:"opera", n:"دار الأوبرا — مسرح سيد درويش", url:"https://www.cairoopera.org/الحفلات/", state:"ok"},
 {id:"bibalex", n:"مكتبة الإسكندرية", url:"https://www.bibalex.org/en/Events/ShowEvents.aspx", state:"ok"},
 {id:"jesuit", n:"المركز الثقافي اليسوعي", url:"https://jesuitalex.org/ar/events-alex/", state:"empty"},
 {id:"cdf", n:"قصور الثقافة — إسكندرية", url:"https://www.cdf.gov.eg/", state:"unread"}
];
'''
open('events.js', 'w', encoding='utf-8').write(js)
print('events', len(out), 'allevents', sum(1 for e in out if e['src']=='allevents'), 'opera', sum(1 for e in out if e['src']=='opera'))
print([ (e['date'], e['t'][:40]) for e in out[:5] ])
