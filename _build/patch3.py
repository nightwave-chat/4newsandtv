h = open('head.html', encoding='utf-8').read()
css = '''
.wx{padding:8px 10px;border-bottom:1px solid var(--line)}
.wxh{font-size:9.5px;letter-spacing:.18em;color:var(--dim2);display:flex;justify-content:space-between;gap:6px;align-items:baseline}
.wxh span{color:var(--txt);letter-spacing:.04em;font-size:10.5px}
.wxs{font-size:9px;color:var(--dim2);margin:3px 0 5px;letter-spacing:.04em}
.wxr{display:grid;grid-template-columns:34px 1fr auto;gap:6px;font-size:9.5px;color:var(--dim);padding:2px 0;border-top:1px solid #0f1725}
.wxr span:last-child{color:var(--txt);font-variant-numeric:tabular-nums}
.wxn{font-size:8px;color:var(--dim2);margin-top:4px;letter-spacing:.08em}
.pv{position:fixed;z-index:60;left:50%;transform:translateX(-50%) translateY(130%);bottom:0;width:min(680px,100%);background:#0b1220;border:1px solid #26314a;border-bottom:0;box-shadow:0 -18px 40px rgba(0,0,0,.55);transition:transform .18s ease;max-height:70vh;overflow:auto}
.pv.on{transform:translateX(-50%) translateY(0)}
.pvh{display:flex;gap:8px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line);font-size:9px;letter-spacing:.12em;color:var(--cy);position:sticky;top:0;background:#0b1220}
.pvh>span:first-child{flex:1}
.pvh button{background:none;border:1px solid var(--line);color:var(--dim);font:600 11px/1 inherit;width:22px;height:22px;border-radius:2px;cursor:pointer}
.pvb{padding:10px 12px 14px}
.pvt{font-size:15px;line-height:1.4;margin-bottom:8px}
.pvd{font-size:11.5px;line-height:1.55;color:#b9c4d6;margin-bottom:10px}
.pvm{font-size:9px;letter-spacing:.12em;color:var(--dim2);margin-bottom:10px}
.pva{display:block;text-align:center;background:#132033;border:1px solid var(--cy);color:var(--txt);text-decoration:none;font-size:10px;letter-spacing:.14em;padding:10px;border-radius:2px}
.pvn{font-size:8.5px;color:var(--dim2);margin-top:8px;line-height:1.5}
'''
if '.pv{position:fixed' not in h:
    h = h.replace('</style>', css + '</style>')
open('head.html', 'w', encoding='utf-8').write(h)
print('.pv{position:fixed' in h, '.wx{' in h)
