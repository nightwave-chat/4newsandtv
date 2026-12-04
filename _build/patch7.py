h = open('head.html', encoding='utf-8').read()
if 'data-t="ev"' not in h:
    h = h.replace('<button data-t="pap">صحف اليوم</button>',
                  '<button data-t="pap">صحف اليوم</button>\n  <button data-t="ev">فعاليات</button>')
css = '''
.evh{font-size:10px;letter-spacing:.16em;color:var(--cy);padding:10px 10px 8px;display:flex;gap:8px;justify-content:space-between}
.evh span{color:var(--dim2);letter-spacing:.04em;font-size:9px}
.evlist{display:grid;gap:1px;background:var(--line)}
.ev{background:var(--pan);padding:10px}
.evd{font-size:9px;letter-spacing:.14em;color:var(--gold)}
.evt{font-size:14px;margin:3px 0 2px;line-height:1.35}
.evm{font-size:9.5px;color:var(--dim);letter-spacing:.04em}
.evs{font-size:11px;color:#b9c4d6;margin-top:5px;line-height:1.5}
.evl{display:inline-block;margin-top:7px;font-size:10px;color:var(--cy);text-decoration:none;border:1px solid #1d4a50;padding:4px 8px;border-radius:2px}
.evf{font-size:9px;color:var(--dim2);padding:10px;line-height:1.5}
'''
if '.evh{' not in h:
    h = h.replace('</style>', css + '</style>')
open('head.html', 'w', encoding='utf-8').write(h)

t2 = open('tail2.html', encoding='utf-8').read()
if 'id="t-ev"' not in t2:
    t2 = t2.replace('</main>', '''  <section id="t-ev">
    <div id="events"></div>
  </section>
</main>''')
open('tail2.html', 'w', encoding='utf-8').write(t2)

a8 = open('app8.js', encoding='utf-8').read()
if 'renderEvents()' not in a8:
    a8 = a8.replace('renderPapers();', 'renderPapers();renderEvents();')
open('app8.js', 'w', encoding='utf-8').write(a8)

b = open('build.py', encoding='utf-8').read()
if 'app10' not in b:
    b = b.replace("app9=open('app9.js',encoding='utf-8').read()",
                  "app9=open('app9.js',encoding='utf-8').read()\napp10=open('app10.js',encoding='utf-8').read()")
    b = b.replace("players+app9+js8", "players+app9+app10+js8")

open('build.py', 'w', encoding='utf-8').write(b)
print('ok', 'data-t="ev"' in h, 't-ev' in t2, 'renderEvents' in a8, 'app10' in b, 'events.js' in b)
