/* ---------- صحف اليوم : Egyptian print editions ---------- */
var PAPERS=[
 {n:"الوفد",sub:"العدد الورقي",pdf:"https://www.alwafd.news/Upload/pdf/{dmy}/1.pdf",note:"رابط ملف PDF بتاريخ اليوم على سيرفر الوفد نفسه. الموقع محمي بـ Cloudflare، فقد يطلب تحققًا قبل التنزيل."},
 {n:"الوطن",sub:"العدد الورقي",pdf:"https://www.elwatannews.com/data/iframe/pdf/{ymd}.pdf",note:"رابط ملف PDF بتاريخ اليوم على سيرفر الوطن نفسه. قد يطلب الموقع تحققًا قبل التنزيل."},
 {n:"الأهرام",sub:"العدد اليومي",note:"صفحة العدد على موقع الأهرام واقعى دلوقتي (خطأ سيرفر عند الناشر)، فمفيش زرار لحد ما ترجع."},
 {n:"الجمهورية",sub:"العدد الورقي",note:"صفحة العدد الورقي على موقع الجمهورية بترجع 404، فمفيش زرار."},
 {n:"الأخبار",sub:"إصدارات أخبار اليوم",ed:"https://akhbarelyom.com/Landing/index.aspx",note:"صفحة إصدارات أخبار اليوم على موقع المؤسسة نفسها."},
 {n:"المصري اليوم",sub:"الأعداد المطبوعة",ed:"https://pdf.almasryalyoum.com/al-masry-al-youm",note:"قارئ الأعداد على سيرفر المصري اليوم نفسه."},
 {n:"الشروق",sub:"أعداد الجريدة",ed:"https://www.shorouknews.com/pdf/default.aspx",note:"أرشيف أعداد الشروق PDF على موقع الشروق نفسه."},
 {n:"الدستور",sub:"الدستور الورقي",ed:"https://www.dostor.org/custom/digital/",note:"صفحة الدستور الورقي: اختار تاريخ العدد من تقويم الشهر."},
 {n:"اليوم السابع",sub:"العدد اليومي",ed:"https://www.youm7.com/Section/%D8%A7%D9%84%D8%B9%D8%AF%D8%AF-%D8%A7%D9%84%D9%8A%D9%88%D9%85%D9%89-PDF/356/1",note:"قسم العدد اليومي PDF على موقع اليوم السابع نفسه."}
];
function cairoNow(){
  var s=new Date().toLocaleString("en-GB",{timeZone:"Africa/Cairo"});
  var p=s.split(",")[0].split("/"); // dd/mm/yyyy
  return {d:p[0],m:p[1],y:p[2],ymd:p[2]+p[1]+p[0],dmy:p[0]+"-"+p[1]+"-"+p[2]};
}
function paperURL(p){var c=cairoNow();return p.pdf?p.pdf.replace("{dmy}",c.dmy).replace("{ymd}",c.ymd):p.url}
function renderPapers(){
  var c=cairoNow();
  $("#papers").innerHTML='<div class="pph">صحف اليوم · عدد '+c.d+"/"+c.m+"/"+c.y+' <span>ملفات الناشرين فقط، مفيش أي PDF مستضاف هنا</span></div>'+
   '<div class="pgrid">'+PAPERS.map(function(p,i){
     var u=p.pdf?paperURL(p):"";
     return '<div class="ptile'+(p.pdf?"":" off")+'" data-i="'+i+'"><div class="pn">'+esc(p.n)+'</div><div class="ps">'+esc(p.sub)+'</div>'+
       '<div class="pt">'+(p.pdf?"تحميل PDF اليوم":(p.ed?"صفحة العدد على موقع الجريدة":"مفيش رابط متاح"))+'</div>'+
       (p.pdf?'<a class="pdl" href="'+esc(u)+'" download target="_blank" rel="noopener">تنزيل العدد ⤓</a>':'')+
       (p.ed?'<a class="pdl" href="'+esc(p.ed)+'" target="_blank" rel="noopener">افتح صفحة العدد على '+esc(p.n)+' ↗</a>':'')+
       '</div>';
   }).join("")+'</div>'+
   '<div class="pnote">الوفد والوطن عندهم ملف PDF مباشر بيتبني بتاريخ اليوم من ساعة القاهرة (والموقع ممكن يطلب تحقق Cloudflare قبل التنزيل). الأخبار والمصري اليوم والشروق والدستور واليوم السابع عندهم زرار بيفتح صفحة العدد على موقع الجريدة نفسها. الأهرام صفحة عدده واقعى دلوقتي، والجمهورية صفحة عددها بترجع 404، فمفيش زرار ليهم. مفيش أي PDF مستضاف هنا ولا أي نسخة من مواقع إعادة النشر.</div>';
  $$("#papers .ptile").forEach(function(t){
    t.onclick=function(e){
      if(e.target.classList.contains("pdl"))return;
      openPaper(PAPERS[+t.dataset.i]);
    };
  });
}
function openPaper(p){
  var box=$("#ppv"),u=p.pdf?paperURL(p):"";
  box.classList.add("on");
  box.innerHTML='<div class="pvh"><span>'+esc(p.n)+'</span><span style="color:var(--dim2)">'+esc(p.sub)+'</span><button id="ppx">✕</button></div>'+
    '<div class="ppb"><div class="ppn">'+esc(p.note)+'</div>'+
    (p.pdf?'<a class="pva" href="'+esc(u)+'" download target="_blank" rel="noopener">تنزيل PDF عدد اليوم ⤓</a><div class="ppurl">'+esc(u)+'</div>':'<div class="ppn" style="color:var(--dim2)">مفيش ملف PDF مباشر عام للعدد ده، ومش هنحط نسخة منقولة.</div>')+
    '</div>';
  $("#ppx").onclick=function(){box.classList.remove("on");box.innerHTML=""};
}
