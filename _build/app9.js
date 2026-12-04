/* ---------- صحف اليوم : Egyptian print editions ---------- */
var PAPERS=[
 {n:"الوفد",sub:"العدد الورقي",pdf:"https://www.alwafd.news/Upload/pdf/{dmy}/1.pdf",note:"رابط ملف PDF بتاريخ اليوم على سيرفر الوفد نفسه. الموقع محمي بـ Cloudflare، فقد يطلب تحققًا قبل التنزيل."},
 {n:"الوطن",sub:"العدد الورقي",pdf:"https://www.elwatannews.com/data/iframe/pdf/{ymd}.pdf",note:"رابط ملف PDF بتاريخ اليوم على سيرفر الوطن نفسه. قد يطلب الموقع تحققًا قبل التنزيل."},
 {n:"الأهرام",sub:"العدد اليومي",note:"مفيش PDF مباشر عام: النسخة الإلكترونية الكاملة بتتباع في متجر الأهرام."},
 {n:"الجمهورية",sub:"العدد الورقي",note:"مفيش PDF مباشر عام: العدد بيتعرض على موقع الجمهورية بس."},
 {n:"الأخبار",sub:"إصدارات أخبار اليوم",note:"مفيش PDF مباشر عام: الإصدارات بتتعرض على موقع أخبار اليوم."},
 {n:"المصري اليوم",sub:"الأعداد المطبوعة",note:"مفيش PDF مباشر عام: النسخة الإلكترونية PDF للمشتركين."},
 {n:"الشروق",sub:"أعداد الجريدة",note:"مفيش PDF مباشر عام: العدد بيتنزّل من أرشيف الشروق بعد اختيار التاريخ."},
 {n:"الدستور",sub:"الدستور الورقي",note:"مفيش PDF مباشر عام: العدد الورقي بيتعرض على موقع الدستور."},
 {n:"اليوم السابع",sub:"العدد اليومي",note:"مفيش PDF مباشر عام: العدد بيتعرض في قارئ اليوم السابع."}
];
function cairoNow(){
  var s=new Date().toLocaleString("en-GB",{timeZone:"Africa/Cairo"});
  var p=s.split(",")[0].split("/"); // dd/mm/yyyy
  return {d:p[0],m:p[1],y:p[2],ymd:p[2]+p[1]+p[0],dmy:p[0]+"-"+p[1]+"-"+p[2]};
}
function paperURL(p){var c=cairoNow();return p.pat?p.pat.replace("{dmy}",c.dmy).replace("{ymd}",c.ymd):p.url}
function renderPapers(){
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
function openPaper(p){
  var box=$("#ppv"),u=p.pdf?paperURL(p):"";
  box.classList.add("on");
  box.innerHTML='<div class="pvh"><span>'+esc(p.n)+'</span><span style="color:var(--dim2)">'+esc(p.sub)+'</span><button id="ppx">✕</button></div>'+
    '<div class="ppb"><div class="ppn">'+esc(p.note)+'</div>'+
    (p.pdf?'<a class="pva" href="'+esc(u)+'" download target="_blank" rel="noopener">تنزيل PDF عدد اليوم ⤓</a><div class="ppurl">'+esc(u)+'</div>':'<div class="ppn" style="color:var(--dim2)">مفيش ملف PDF مباشر عام للعدد ده، ومش هنحط نسخة منقولة.</div>')+
    '</div>';
  $("#ppx").onclick=function(){box.classList.remove("on");box.innerHTML=""};
}
