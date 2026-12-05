/* ---------- BY-COUNTRY tab: Google Trends keywords + Chrome popular sites, per country ---------- */
var TOP_MENA=["EG","SA","AE","KW","QA","JO","LB","IQ","PS","SY","MA","DZ","TN","LY","TR","IL"];
var topGeo="EG",topMode="one",topQ="",topShow=150,topSitesBusy=false;

function topList(){ return (typeof KWCOUNTRIES!=="undefined"&&KWCOUNTRIES)?KWCOUNTRIES:[]; }
function topMeta(g){ var L=topList(); for(var i=0;i<L.length;i++){ if(L[i].g===g) return L[i]; } return {g:g,n:g,f:"🌍"}; }
function topKw(g){ var d=(typeof KWDATA!=="undefined")?KWDATA:null; return (d&&d[g])?d[g]:null; }
function topSites(g){ var d=(typeof SITES!=="undefined")?SITES:null; return d?(d[g]||[]):null; }
function topGSet(){ var o={}; if(typeof GLOBAL1000!=="undefined"){ for(var i=0;i<GLOBAL1000.length;i++){ o[GLOBAL1000[i]]=1; } } return o; }
function topMonth(m){
  var N=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
  var x=/^(\d{4})(\d\d)$/.exec(String(m||"")); if(!x) return String(m||"?");
  return N[(+x[2])-1]+" "+x[1];
}
function topNum(v){
  if(!v) return "";
  var n=String(v).replace(/[^\d]/g,"");
  if(!n) return String(v);
  return n.replace(/\B(?=(\d{3})+(?!\d))/g,",")+(/\+/.test(String(v))?"+":"");
}
function topLoadSites(cb){
  if(typeof SITES!=="undefined"){ cb(); return; }
  if(topSitesBusy) return;
  topSitesBusy=true;
  var s=document.createElement("script");
  s.src="sites.js?t="+Date.now();
  s.onload=function(){ topSitesBusy=false; cb(); };
  s.onerror=function(){ topSitesBusy=false; cb(); };
  document.head.appendChild(s);
}
function topKwPanel(g){
  var M=topMeta(g), it=topKw(g), stamp=(typeof KWSTAMP!=="undefined")?KWSTAMP:"";
  var h='<div class="ph">🔎 أكثر ما يُبحث عنه الآن في جوجل · '+esc(M.n)+' <i class="gc">'+esc(M.g)+'</i>'+'<span>'+(stamp?stampHtml(stamp,1):"")+'</span></div>';
  if(!it||!it.length) return h+'<div class="status">جوجل مبترجّعش قائمة بحث للبلد دي دلوقتي. البيانات بتتحدّث كل شوية.</div>';
  h+='<ol class="kwl">'+it.map(function(x,i){
    return '<li><span class="kwi">'+(i+1)+'</span><span class="kwt" dir="auto">'+esc(x.t)+'</span>'+(x.v?'<span class="kwv">'+esc(topNum(x.v))+'</span>':'')+'</li>';
  }).join("")+'</ol>';
  h+='<div class="tn">دي الكلمات اللي بتتصاعد في بحث جوجل في البلد دلوقتي (Google Trends يومي)، مش قائمة ثابتة بأكتر الكلمات بحثًا على مدار السنة. الترتيب ترتيب جوجل نفسه، والرقم تقدير تقريبي لعدد عمليات البحث.</div>';
  return h;
}
function topSitePanel(g){
  var M=topMeta(g), all=topSites(g), month=(typeof SITESMONTH!=="undefined")?SITESMONTH:"", st=(typeof SITESSTAMP!=="undefined")?SITESSTAMP:"";
  var h='<div class="ph">🌐 أشهر المواقع على كروم · '+esc(M.n)+' <i class="gc">'+esc(M.g)+'</i>'+'<span>'+(all?(all.length+" نطاق"):"…")+(month?" · "+esc(topMonth(month)):"")+'</span></div>';
  if(all===null){
    h+='<div class="status">بنحمّل قائمة المواقع… لو فضلت كده، الملف بيتبني دلوقتي.</div>';
    topLoadSites(function(){ try{ renderTop(); }catch(e){} });
    return h;
  }
  if(!all.length) return h+'<div class="status">مفيش قائمة مواقع للبلد دي في بيانات كروم.</div>';
  var isG=topGSet(), q=topQ.trim().toLowerCase();
  function hit(d){ return !q||d.indexOf(q)>=0; }
  var gg=all.filter(function(d){ return isG[d]&&hit(d); });
  var ll=all.filter(function(d){ return !isG[d]&&hit(d); });
  var shown=ll.slice(0,topShow);
  h+='<div class="sq"><input id="sqin" type="search" placeholder="فلتر النطاقات…" value="'+esc(topQ)+'" autocomplete="off" spellcheck="false"><span class="sqc">'+(gg.length+ll.length)+'</span></div>';
  h+='<div class="sh">مواقع عالمية كبيرة موجودة في البلد <i>'+gg.length+'</i></div>';
  h+='<div class="sg">'+(gg.length?gg.map(function(d){ return '<b>'+esc(d)+'</b>'; }).join(""):'<span class="sqc">مفيش نتايج</span>')+'</div>';
  h+='<div class="sh">مواقع محلية وأخرى <i>'+ll.length+'</i></div>';
  h+='<div class="sg">'+(shown.length?shown.map(function(d){ return '<b>'+esc(d)+'</b>'; }).join(""):'<span class="sqc">مفيش نتايج</span>')+'</div>';
  if(ll.length>shown.length) h+='<button class="more" id="sqmore">عرض '+Math.min(400,ll.length-shown.length)+' كمان · فاضل '+(ll.length-shown.length)+'</button>';
  h+='<div class="tn">المصدر: Google Chrome UX Report — أعلى 1000 موقع لكل بلد، شهر '+esc(topMonth(month))+'، آخر فحص '+(st?stampHtml(st,26):"?")+'. الرقم ده عدد تحميل صفحات في متصفح كروم، مش كل الزيارات، وكل المواقع اللي تحت دي في فئة واحدة و<b>بدون ترتيب جوه الفئة</b>، فالقوائم مرتّبة أبجديًا مش بالأكثر. «مواقع عالمية» يعني إنها موجودة كمان في أعلى 1000 موقع عالميًا. استبعدنا مواقع البالغين والمراهنات.</div>';
  return h;
}
function topCard(c){
  var it=topKw(c.g)||[];
  var body=it.length?it.slice(0,3).map(function(x,i){ return '<div class="ccl"><span>'+(i+1)+'</span><bdi dir="auto">'+esc(x.t)+'</bdi></div>'; }).join(""):'<div class="ccl"><span>·</span>لا توجد بيانات</div>';
  return '<div class="cc" data-g="'+esc(c.g)+'" role="button" tabindex="0"><div class="cch">'+esc(c.n)+' <i class="gc">'+esc(c.g)+'</i></div>'+body+'</div>';
}
function renderTop(){
  var box=document.getElementById("topc"); if(!box) return;
  var ae=document.activeElement, wasSq=!!(ae&&ae.id==="sqin"), caret=0;
  if(wasSq){ try{ caret=ae.selectionStart||0; }catch(e){} }
  var C=topList();
  if(!C.length){ box.innerHTML='<div class="status">بيانات البلدان لسه مجتش.</div>'; return; }
  var ok=false; for(var i=0;i<C.length;i++){ if(C[i].g===topGeo) ok=true; }
  if(!ok) topGeo=C[0].g;
  var mena=C.filter(function(c){ return TOP_MENA.indexOf(c.g)>=0; });
  var world=C.filter(function(c){ return TOP_MENA.indexOf(c.g)<0; });
  function chips(list){
    return list.map(function(c){ return '<button data-g="'+esc(c.g)+'" class="'+(topGeo===c.g?"on":"")+'">'+esc(c.n)+' <i class="gc">'+esc(c.g)+'</i></button>'; }).join("");
  }
  var h='<div class="tbar"><button data-m="one" class="'+(topMode==="one"?"on":"")+'">بلد واحد</button><button data-m="all" class="'+(topMode==="all"?"on":"")+'">كل البلدان ('+C.length+')</button></div>';
  if(topMode==="all"){
    h+='<div class="cgrid">'+C.map(topCard).join("")+'</div>';
    h+='<div class="tn">اضغط على أي بلد تشوف تفاصيله كاملة. الترتيب: الشرق الأوسط أولًا، وبعده أكبر بلاد العالم.</div>';
  }else{
    h+='<div class="tcl">الشرق الأوسط</div><div class="sitc tch">'+chips(mena)+'</div>';
    h+='<div class="tcl">باقي العالم</div><div class="sitc tch">'+chips(world)+'</div>';
    h+='<div class="two"><div class="panel">'+topKwPanel(topGeo)+'</div><div class="panel">'+topSitePanel(topGeo)+'</div></div>';
  }
  box.innerHTML=h;
  $$("#topc .tch button").forEach(function(b){ b.onclick=function(){ topGeo=b.dataset.g; topQ=""; topShow=150; renderTop(); }; });
  $$("#topc .tbar button").forEach(function(b){ b.onclick=function(){ topMode=b.dataset.m; renderTop(); }; });
  $$("#topc .cc").forEach(function(b){ b.onclick=function(){ topGeo=b.dataset.g; topMode="one"; topQ=""; topShow=150; renderTop(); }; });
  var si=document.getElementById("sqin");
  if(si){ si.oninput=function(){ topQ=si.value; topShow=150; renderTop(); }; }
  var mo=document.getElementById("sqmore");
  if(mo){ mo.onclick=function(){ topShow+=400; renderTop(); }; }
  if(wasSq){ var n=document.getElementById("sqin"); if(n){ n.focus(); try{ n.setSelectionRange(caret,caret); }catch(e){} } }
}
(function(){ var ra=renderAll; renderAll=function(){ ra(); try{ renderTop(); }catch(e){} }; })();
