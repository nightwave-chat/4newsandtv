a = open('app9.js', encoding='utf-8').read()
# rewrite PAPER data: direct pdf where we have a pattern, otherwise marked as no direct pdf
start = a.index('var PAPERS=[')
end = a.index('];', start) + 2
papers = '''var PAPERS=[
 {n:"الوفد",sub:"العدد الورقي",pdf:"https://www.alwafd.news/Upload/pdf/{dmy}/1.pdf",note:"رابط ملف PDF بتاريخ اليوم على سيرفر الوفد نفسه. الموقع محمي بـ Cloudflare، فقد يطلب تحققًا قبل التنزيل."},
 {n:"الوطن",sub:"العدد الورقي",pdf:"https://www.elwatannews.com/data/iframe/pdf/{ymd}.pdf",note:"رابط ملف PDF بتاريخ اليوم على سيرفر الوطن نفسه. قد يطلب الموقع تحققًا قبل التنزيل."},
 {n:"الأهرام",sub:"العدد اليومي",note:"مفيش PDF مباشر عام: النسخة الإلكترونية الكاملة بتتباع في متجر الأهرام."},
 {n:"الجمهورية",sub:"العدد الورقي",note:"مفيش PDF مباشر عام: العدد بيتعرض على موقع الجمهورية بس."},
 {n:"الأخبار",sub:"إصدارات أخبار اليوم",note:"مفيش PDF مباشر عام: الإصدارات بتتعرض على موقع أخبار اليوم."},
 {n:"المصري اليوم",sub:"الأعداد المطبوعة",note:"مفيش PDF مباشر عام: النسخة الإلكترونية PDF للمشتركين."},
 {n:"الشروق",sub:"أعداد الجريدة",note:"مفيش PDF مباشر عام: العدد بيتنزّل من أرشيف الشروق بعد اختيار التاريخ."},
 {n:"الدستور",sub:"الدستور الورقي",note:"مفيش PDF مباشر عام: العدد الورقي بيتعرض على موقع الدستور."},
 {n:"اليوم السابع",sub:"العدد اليومي",note:"مفيش PDF مباشر عام: العدد بيتعرض في قارئ اليوم السابع."}
];'''
a = a[:start] + papers + a[end:]
# render: direct pdf tiles get a download link, others are marked plainly
rstart = a.index('function renderPapers(){')
rend = a.index('function openPaper(p){')
newrender = '''function renderPapers(){
  var c=cairoNow();
  $("#papers").innerHTML='<div class="pph">صحف اليوم · عدد '+c.d+"/"+c.m+"/"+c.y+' <span>ملفات الناشرين فقط، مفيش أي PDF مستضاف هنا</span></div>'+
   '<div class="pgrid">'+PAPERS.map(function(p,i){
     var u=p.pdf?paperURL(p):"";
     return '<div class="ptile'+(p.pdf?"":" off")+'" data-i="'+i+'"><div class="pn">'+esc(p.n)+'</div><div class="ps">'+esc(p.sub)+'</div>'+
       '<div class="pt">'+(p.pdf?"تحميل PDF اليوم":"مفيش PDF مباشر")+'</div>'+
       (p.pdf?'<a class="pdl" href="'+esc(u)+'" download target="_blank" rel="noopener">تنزيل العدد ⤓</a>':'')+
       '</div>';
   }).join("")+'</div>'+
   '<div class="pnote">الأهرام والجمهورية والأخبار والمصري اليوم والشروق والدستور واليوم السابع ماعندهاش ملف PDF مباشر عام، فمفيش عندهم زرار تنزيل. اللي عنده رابط مباشر هو الوفد والوطن، والرابط بيتبني بتاريخ اليوم من ساعة القاهرة، والموقع ممكن يطلب تحقق Cloudflare قبل التنزيل.</div>';
  $$("#papers .ptile").forEach(function(t){
    t.onclick=function(e){
      if(e.target.classList.contains("pdl"))return;
      openPaper(PAPERS[+t.dataset.i]);
    };
  });
}
'''
a = a[:rstart] + newrender + a[rend:]
# openPaper: no publisher page link, just the note (+ pdf link when present)
ostart = a.index('function openPaper(p){')
newopen = '''function openPaper(p){
  var box=$("#ppv"),u=p.pdf?paperURL(p):"";
  box.classList.add("on");
  box.innerHTML='<div class="pvh"><span>'+esc(p.n)+'</span><span style="color:var(--dim2)">'+esc(p.sub)+'</span><button id="ppx">✕</button></div>'+
    '<div class="ppb"><div class="ppn">'+esc(p.note)+'</div>'+
    (p.pdf?'<a class="pva" href="'+esc(u)+'" download target="_blank" rel="noopener">تنزيل PDF عدد اليوم ⤓</a><div class="ppurl">'+esc(u)+'</div>':'<div class="ppn" style="color:var(--dim2)">مفيش ملف PDF مباشر عام للعدد ده، ومش هنحط نسخة منقولة.</div>')+
    '</div>';
  $("#ppx").onclick=function(){box.classList.remove("on");box.innerHTML=""};
}
'''
a = a[:ostart] + newopen
open('app9.js', 'w', encoding='utf-8').write(a)

# weather emoji
c6 = open('app6.js', encoding='utf-8').read()
c6 = c6.replace('function wname(c){return WX[c]||"code "+c}',
'''var WXIC={0:"☀️",1:"🌤️",2:"⛅",3:"☁️",45:"🌫️",48:"🌫️",51:"🌦️",53:"🌦️",55:"🌦️",61:"🌧️",63:"🌧️",65:"🌧️",71:"❄️",73:"❄️",75:"❄️",80:"🌦️",81:"🌧️",82:"⛈️",95:"⛈️",96:"⛈️",99:"⛈️"};
function wname(c){return WX[c]||"code "+c}
function wic(c){return WXIC[c]||"🌡️"}''')
c6 = c6.replace("'°C · '+esc(wname(c.weather_code))","'°C '+wic(c.weather_code)+' '+esc(wname(c.weather_code))")
c6 = c6.replace("'<span class=\"c\">'+wname(d.weather_code[k])+'</span>'","'<span class=\"c\">'+wic(d.weather_code[k])+' '+wname(d.weather_code[k])+'</span>'")
open('app6.js', 'w', encoding='utf-8').write(c6)

h = open('head.html', encoding='utf-8').read()
css = '''
.ptile.off{opacity:.62}
.pdl{display:inline-block;margin-top:6px;font-size:10px;color:var(--cy);text-decoration:none;border:1px solid #1d4a50;padding:4px 8px;border-radius:2px}
.pdl:hover{background:#0f1a29}
'''
if '.pdl{' not in h:
    h = h.replace('</style>', css + '</style>')
open('head.html', 'w', encoding='utf-8').write(h)
print('ok', 'pdl' in a, 'wic' in c6)
