import io, re
h = open('head.html', encoding='utf-8').read()
# nav button
if 'data-t="pap"' not in h:
    h = h.replace('<button data-t="jer">JERUSALEM</button>',
                  '<button data-t="pap">صحف اليوم</button>\n  <button data-t="jer">JERUSALEM</button>')
# css
css = '''
#papers{padding:8px}
.pph{font-size:10px;letter-spacing:.16em;color:var(--cy);padding:2px 2px 10px;display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap}
.pph span{color:var(--dim2);letter-spacing:.04em;font-size:9px}
.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
.ptile{background:#0b1220;border:1px solid var(--line);border-radius:3px;padding:10px;cursor:pointer}
.ptile:hover{border-color:var(--cy)}
.pn{font-size:15px;font-weight:700}
.ps{font-size:9.5px;color:var(--dim);margin-top:3px}
.pt{font-size:8.5px;letter-spacing:.1em;color:var(--gold);margin-top:8px}
.pnote{font-size:9px;color:var(--dim2);line-height:1.5;padding:10px 2px 2px}
.ppb{padding:10px 12px 14px}
.ppn{font-size:11px;color:#b9c4d6;line-height:1.55;margin-bottom:10px}
.ppurl{font-size:9px;color:var(--dim2);margin-top:8px;word-break:break-all;direction:ltr;text-align:left}
'''
if '.pgrid{' not in h:
    h = h.replace('</style>', css + '</style>')
open('head.html', 'w', encoding='utf-8').write(h)

t2 = open('tail2.html', encoding='utf-8').read()
if 'id="t-pap"' not in t2:
    t2 = t2.replace('</main>', '''  <section id="t-pap">
    <div id="papers"></div>
    <div id="ppv" class="pv"></div>
  </section>
</main>''')
open('tail2.html', 'w', encoding='utf-8').write(t2)

a8 = open('app8.js', encoding='utf-8').read()
if 'renderPapers()' not in a8:
    a8 = a8.replace('renderTimeChips();', 'renderPapers();renderTimeChips();')
open('app8.js', 'w', encoding='utf-8').write(a8)

b = open('build.py', encoding='utf-8').read()
if 'app9' not in b:
    b = b.replace("players=open('_players.js',encoding='utf-8').read()",
                  "players=open('_players.js',encoding='utf-8').read()\napp9=open('app9.js',encoding='utf-8').read()")
    b = b.replace("js+players+js8", "js+players+app9+js8")
open('build.py', 'w', encoding='utf-8').write(b)
print('patched', 'pap' in h, 't-pap' in t2, 'renderPapers' in a8, 'app9' in b)
