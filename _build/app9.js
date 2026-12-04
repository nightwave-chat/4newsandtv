/* ---------- صحف اليوم : Egyptian print editions ---------- */
var PAPERS=[
 {n:"الأهرام",sub:"العدد اليومي",type:"page",url:"https://ahram.org.eg/daily/",note:"النسخة الإلكترونية الكاملة (PDF) تُباع في متجر الأهرام؛ الرابط هنا لصفحة عدد اليوم."},
 {n:"الجمهورية",sub:"العدد الورقي",type:"page",frame:"https://algomhuria.gomhuriaonline.com/",url:"https://algomhuria.gomhuriaonline.com/",note:"صفحة العدد الورقي على موقع الجمهورية، تتحدث كل يوم."},
 {n:"الأخبار",sub:"إصدارات أخبار اليوم",type:"page",url:"https://akhbarelyom.com/Landing/index.aspx",note:"صفحة إصدارات أخبار اليوم الرسمية."},
 {n:"الوفد",sub:"العدد الورقي",type:"pdf",pat:"https://www.alwafd.news/Upload/pdf/{dmy}/1.pdf",url:"https://www.alwafd.news/pdf/",note:"رابط PDF بتاريخ اليوم على موقع الوفد، مع صفحة العدد الورقي كبديل."},
 {n:"المصري اليوم",sub:"الأعداد المطبوعة",type:"page",url:"https://www.almasryalyoum.com/today",note:"صفحة الأعداد المطبوعة الرسمية؛ النسخة الإلكترونية PDF تحتاج اشتراك."},
 {n:"الشروق",sub:"أعداد الجريدة PDF",type:"page",frame:"https://www.shorouknews.com/pdf/default.aspx",url:"https://www.shorouknews.com/pdf/default.aspx",note:"أرشيف الشروق الرسمي: تختار التاريخ ثم تنزّل العدد."},
 {n:"الدستور",sub:"الدستور الورقي",type:"page",frame:"https://www.dostor.org/custom/digital/",url:"https://www.dostor.org/custom/digital/",note:"العدد الورقي الرقمي على موقع الدستور."},
 {n:"الوطن",sub:"العدد الورقي",type:"pdf",pat:"https://www.elwatannews.com/data/iframe/pdf/{ymd}.pdf",url:"https://www.elwatannews.com/",note:"رابط PDF بتاريخ اليوم على موقع الوطن، مع الصفحة الرئيسية كبديل."},
 {n:"اليوم السابع",sub:"العدد اليومي PDF",type:"page",frame:"https://m2.youm7.com/%D8%A7%D9%84%D8%B9%D8%AF%D8%AF-%D8%A7%D9%84%D9%8A%D9%88%D9%85%D9%89-PDF-356",url:"https://www.youm7.com/Section/%D8%A7%D9%84%D8%B9%D8%AF%D8%AF-%D8%A7%D9%84%D9%8A%D9%88%D9%85%D9%89-PDF/356/1",note:"قسم العدد اليومي PDF على موقع اليوم السابع."}
];
function cairoNow(){
  var s=new Date().toLocaleString("en-GB",{timeZone:"Africa/Cairo"});
  var p=s.split(",")[0].split("/"); // dd/mm/yyyy
  return {d:p[0],m:p[1],y:p[2],ymd:p[2]+p[1]+p[0],dmy:p[0]+"-"+p[1]+"-"+p[2]};
}
function paperURL(p){var c=cairoNow();return p.pat?p.pat.replace("{dmy}",c.dmy).replace("{ymd}",c.ymd):p.url}
function renderPapers(){
  var c=cairoNow();
  $("#papers").innerHTML='<div class="pph">صحف اليوم · عدد '+c.d+"/"+c.m+"/"+c.y+' <span>روابط الناشرين فقط، لا نستضيف أي PDF</span></div>'+
   '<div class="pgrid">'+PAPERS.map(function(p,i){
     return '<div class="ptile" data-i="'+i+'"><div class="pn">'+esc(p.n)+'</div><div class="ps">'+esc(p.sub)+'</div>'+
       '<div class="pt">'+(p.type==="pdf"?"PDF بتاريخ اليوم":"صفحة العدد")+'</div></div>';
   }).join("")+'</div>'+
   '<div class="pnote">كل رابط يفتح على موقع الصحيفة نفسها. الصور والملفات ملك أصحابها؛ الصفحة تبني رابط تاريخ اليوم فقط. الصفحات المحمية بـ Cloudflare قد تطلب تحققًا قبل أن تفتح.</div>';
  $$("#papers .ptile").forEach(function(t){
    t.onclick=function(){openPaper(PAPERS[+t.dataset.i])};
  });
}
function openPaper(p){
  var u=paperURL(p);
  var box=$("#ppv");
  box.classList.add("on");
  var head='<div class="pvh"><span>'+esc(p.n)+'</span><span style="color:var(--dim2)">'+esc(p.sub)+'</span><button id="ppx">✕</button></div>';
  var body='<div class="ppb"><div class="ppn">'+esc(p.note)+'</div>'+
    '<a class="pva" href="'+esc(u)+'" target="_blank" rel="noopener">افتح على موقع '+esc(p.n)+' ↗</a>'+
    '<div class="ppurl">'+esc(u)+'</div></div>';
  if(p.frame){
    box.innerHTML=head+'<div class="pframe"><iframe src="'+esc(p.frame)+'" referrerpolicy="no-referrer"></iframe></div>'+
      '<div class="pfb">لو الإطار فوق فاضي، الصحيفة بتمنع العرض جوه الصفحة. '+
      '<a href="'+esc(u)+'" target="_blank" rel="noopener">افتح العدد على موقع '+esc(p.n)+' ↗</a></div>';
  }else{
    box.innerHTML=head+body;
  }
  $("#ppx").onclick=function(){box.classList.remove("on");box.innerHTML=""};
}
