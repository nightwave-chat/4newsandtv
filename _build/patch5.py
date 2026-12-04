import re
a = open('app3.js', encoding='utf-8').read()
util = '''/* ---------- utility / non-story filter ---------- */
var UTIL=[/مواقيت\\s*(ال)?صلاة/,/أوقات\\s*(ال)?صلاة/,/مواعيد\\s*(ال)?صلاة/,/جدول\\s*(مباريات|البث|الحلقات|البرامج)/,/ترددات\\s*(القنوات|الفضائيات)/,/العدد\\s*(اليومى|اليومي|الورقي|رقم)/,/عدد\\s+اليوم\\s+السابع/,/^العدد\\b/,/نسخة\\s*(pdf|إلكترونية|الكترونية)/i,/\\bpdf\\b/i,/epaper/i,/prayer\\s*times?/i,/tv\\s*(schedule|listings)/i,/^\\s*جدول\\b/];
function isUtility(i){
  var t=(i.title||"");
  for(var k=0;k<UTIL.length;k++){if(UTIL[k].test(t))return true}
  return false;
}
'''
if 'isUtility' not in a:
    a = a.replace('/* ---------- window / filters ---------- */', util + '/* ---------- window / filters ---------- */')
a = a.replace('    if(state.q&&txt(i).indexOf(state.q)<0)return false;',
              '    if(state.q&&txt(i).indexOf(state.q)<0)return false;\n    if(isUtility(i))return false;', 1)
open('app3.js', 'w', encoding='utf-8').write(a)

b = open('app5.js', encoding='utf-8').read()
b = b.replace('''    if(prev)tr=Math.round((s-(prev[k]?rawScore(prev[k]):0))*100);''',
'''    if(prev&&prev[k]&&prev[k].n>=3&&prev[k].tsn>=3)tr=Math.round((s-rawScore(prev[k]))*100);''')
b = b.replace('''    var n=i.geo.en,o=m[n]||(m[n]={n:0,srcs:{},sev:0,rec:0});
    o.n++;o.srcs[i.src]=1;''','''    var n=i.geo.en,o=m[n]||(m[n]={n:0,srcs:{},sev:0,rec:0,tsn:0});
    o.n++;o.srcs[i.src]=1;
    if(i.ts)o.tsn++;''')
# previous window must use timestamped items only
b = b.replace("filter(function(i){return activeSrc[i.src]&&i.geo&&(!i.ts||((now-i.ts)>w&&(now-i.ts)<=2*w))})",
              "filter(function(i){return activeSrc[i.src]&&i.geo&&i.ts&&((now-i.ts)>w&&(now-i.ts)<=2*w)})")
open('app5.js', 'w', encoding='utf-8').write(b)

c = open('app6.js', encoding='utf-8').read()
c = c.replace('''return '<div class="wxr"><span>'+days[dt.getDay()]+'</span><span>'+wname(d.weather_code[k])+'</span><span>'+Math.round(d.temperature_2m_min[k])+'° / '+Math.round(d.temperature_2m_max[k])+'°</span></div>';''',
'''return '<div class="wxr"><span class="d">'+days[dt.getDay()]+'</span><span class="c">'+wname(d.weather_code[k])+'</span><span class="t">'+Math.round(d.temperature_2m_min[k])+'° / '+Math.round(d.temperature_2m_max[k])+'°</span></div>';''')
open('app6.js', 'w', encoding='utf-8').write(c)

h = open('head.html', encoding='utf-8').read()
h = h.replace('.wxr{display:grid;grid-template-columns:34px 1fr auto;gap:6px;font-size:9.5px;color:var(--dim);padding:2px 0;border-top:1px solid #0f1725}',
 '.wxr{display:grid;grid-template-columns:38px 1fr auto;gap:10px;font-size:9.5px;color:var(--dim);padding:5px 0;border-top:1px solid #0f1725;align-items:baseline}\n.wxr .d{color:var(--dim2);letter-spacing:.1em}\n.wxr .c{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.wxr .t{color:var(--txt);font-variant-numeric:tabular-nums;white-space:nowrap}')
open('head.html', 'w', encoding='utf-8').write(h)
print('ok', 'isUtility' in a, 'tsn' in b, 'wxr .d' in h)
