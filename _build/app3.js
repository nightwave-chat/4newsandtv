/* ---------- utility / non-story filter ---------- */
var UTIL=[/مواقيت\s*(ال)?صلاة/,/أوقات\s*(ال)?صلاة/,/مواعيد\s*(ال)?صلاة/,/جدول\s*(مباريات|البث|الحلقات|البرامج)/,/ترددات\s*(القنوات|الفضائيات)/,/العدد\s*(اليومى|اليومي|الورقي|رقم)/,/عدد\s+اليوم\s+السابع/,/^العدد\b/,/نسخة\s*(pdf|إلكترونية|الكترونية)/i,/\bpdf\b/i,/epaper/i,/prayer\s*times?/i,/tv\s*(schedule|listings)/i,/^\s*جدول\b/,
 /العدد\s*[٠-٩0-9]/,/(مواقيت|أوقات|مواعيد|أذان|اذان)\s*(ال)?(صلاة|صلاه|فجر|ظهر|عصر|مغرب|عشاء)/,/(ال)?إفطار\s*(و)?(ال)?سحور/,/(ال)?سحور\s*(و)?(ال)?إفطار/,
 /^\s*[٠-٩0-9]{1,4}\s*[-/.]\s*[٠-٩0-9]{1,2}\s*[-/.]\s*[٠-٩0-9]{2,4}/,/دليل\s*(ال)?(قنوات|مشاهدة)/,/(ال)?نسخة\s*(ال)?(ورقية|الورقية|الإلكترونية|الالكترونية)/,
 /(ال)?جريدة\s*(ال)?يوم/,/(ال)?صحف\s*(ال)?يوم/,/ملحق\s*(ال)?(ال)?جريدة/,
 /دعاء\s*(ال)?(صباح|مساء|يوم|فجر|استخارة)/,/(ال)?أدعية\s*(ال)?(يوم|صباح|مساء)/,/(ال)?أذكار\s*(ال)?(صباح|مساء|يوم)/,/^\s*(دعاء|أدعية|أذكار)\b/,
 /حظ(ك|كم)?\s*(اليوم|برج|الأبراج)/,/(ال)?أبراج\s*(اليوم|غدًا|غدا)/,/أسعار\s*(ال)?(ذهب|دولار|عملات|الدولار)\s*(اليوم|الآن)/,
 /مواعيد\s*(ال)?(قطارات|مترو|القطارات)/,/(حالة\s*)?(ال)?طقس\s*(اليوم|غدا|غدًا)/];
var PAPERW=/(الجريدة|جريدة|الصحف|صحف|الصحيفة|صحيفة|العدد|النسخة)/;
var ISSUEW=/(العدد|النسخة|ورقي|ورقية|إلكتروني|إلكترونية|الكتروني|الكترونية|pdf|epaper)/i;
function isUtility(i){
  var t=(i.title||"");
  for(var k=0;k<UTIL.length;k++){if(UTIL[k].test(t))return true}
  if(PAPERW.test(t)&&ISSUEW.test(t))return true;
  if(PAPERW.test(t)&&/^\s*[٠-٩0-9]/.test(t))return true;
  if(/^\s*[٠-٩0-9]{1,4}\s*[-/.]\s*[٠-٩0-9]{1,2}\s*[-/.]\s*[٠-٩0-9]{2,4}\s*$/.test(t))return true;
  return false;
}
/* ---------- window / filters ---------- */
function inWin(i,w){ if(w===Infinity)return true; if(!i.ts)return true; return (Date.now()-i.ts)<=w }
function baseList(){
  return Object.keys(items).map(function(k){return items[k]}).filter(function(i){
    if(!activeSrc[i.src])return false;
    if(state.cat!=="all"&&i.cat!==state.cat)return false;
    if(state.me&&!isME(i))return false;
    if(state.country&&(!i.geo||i.geo.en!==state.country))return false;
    if(state.q&&txt(i).indexOf(state.q)<0)return false;
    if(isUtility(i))return false;
    return true;
  });
}
function winList(){var w=state.win;return baseList().filter(function(i){return inWin(i,w)}).sort(function(a,b){return (b.ts||0)-(a.ts||0)})}
function names(){var m={};FEEDS.forEach(function(f){m[f.id]=f.name});return m}
function ago(ts){if(!ts)return"";var s=(Date.now()-ts)/1000;if(s<3600)return Math.max(1,Math.round(s/60))+"m";if(s<86400)return Math.round(s/3600)+"h";return Math.round(s/86400)+"d"}

/* ---------- clustering ---------- */
var STOP={"the":1,"a":1,"an":1,"and":1,"or":1,"of":1,"to":1,"in":1,"on":1,"for":1,"with":1,"as":1,"at":1,"by":1,"from":1,"after":1,"over":1,"says":1,"said":1,"new":1,"amid":1,"its":1,"his":1,"her":1,"their":1,"is":1,"are":1,"was":1,"were":1,"be":1,"will":1,"has":1,"have":1,"not":1,"but":1,"that":1,"this":1,"than":1,"into":1,"about":1,"more":1,"up":1,"out":1,"who":1,"what":1,"why":1,"how":1,"في":1,"من":1,"على":1,"إلى":1,"عن":1,"أن":1,"إن":1,"مع":1,"هذا":1,"هذه":1,"الذي":1,"التي":1,"كما":1,"بعد":1,"قبل":1,"بين":1,"خلال":1,"ضد":1,"أو":1,"لم":1,"لا":1,"ما":1,"هو":1,"هي":1,"قد":1,"كل":1};
function toks(t){return t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu," ").split(/\s+/).filter(function(w){return w.length>2&&!STOP[w]})}
function clusterList(list){
  var groups=[];
  list.forEach(function(i){
    var t=new Set(toks(i.title)),best=null,bestJ=0;
    for(var g=0;g<groups.length;g++){
      var inter=0;groups[g].t.forEach(function(w){if(t.has(w))inter++});
      var uni=groups[g].t.size+t.size-inter;
      var j=uni?inter/uni:0;
      if(j>=0.3&&j>bestJ){bestJ=j;best=g}
    }
    if(best!=null){groups[best].items.push(i);groups[best].srcs[i.src]=1}
    else{var o={t:t,items:[i],srcs:{}};o.srcs[i.src]=1;groups.push(o)}
  });
  groups.forEach(function(g){g.n=g.items.length;g.ns=Object.keys(g.srcs).length;g.score=g.ns*10+g.n});
  groups.sort(function(a,b){return b.score-a.score||b.n-a.n});
  return groups;
}

/* ---------- map svg ---------- */
var NS="http://www.w3.org/2000/svg",PATHS={};
$$("#map g.land path").forEach(function(p){var t=p.querySelector("title");if(t)PATHS[t.textContent]=p});
function px(lon){return (lon+180)/360*1000}
function py(lat){return (90-lat)/180*500}
function dynG(){var g=document.getElementById("dyn");if(!g){g=document.createElementNS(NS,"g");g.setAttribute("id","dyn");$("#map").appendChild(g)}return g}
function clearDyn(){var g=document.getElementById("dyn");if(g)while(g.firstChild)g.removeChild(g.firstChild)}
function el(n,attrs){var e=document.createElementNS(NS,n);for(var k in attrs)e.setAttribute(k,attrs[k]);return e}

/* ---------- quakes ---------- */
var quakes=null;
var quakesErr=false;
function loadQuakes(){
  return fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson",{signal:timeout(14000)})
   .then(function(r){return r.json()}).then(function(j){
     quakes=(j.features||[]).map(function(f){
       return {m:f.properties.mag,place:f.properties.place,t:f.properties.time,lon:f.geometry.coordinates[0],lat:f.geometry.coordinates[1],depth:f.geometry.coordinates[2]};
     }).filter(function(q){return q.m!=null&&q.lat!=null});
     quakesErr=false;renderAll();
   }).catch(function(){quakes=[];quakesErr=true});
}

/* ---------- time chips ---------- */
function renderTimeChips(){
  var b=$("#timechips");b.innerHTML="";
  WINS.forEach(function(w){
    var e=document.createElement("button");e.textContent=(w[1]===Infinity)?T("cat.all"):w[0];
    if(state.win===w[1])e.className="on";
    e.onclick=function(){state.win=w[1];renderTimeChips();renderAll()};
    b.appendChild(e);
  });
  var _w=WINS.filter(function(w){return w[1]===state.win})[0];
  $("#winlabel").textContent=(_w[1]===Infinity)?T("cat.all"):_w[0];
}
