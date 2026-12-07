/* ---------- SITUATION tab: our own cards, our own tiers ---------- */
var sitCat="all",sitCards=[];
var SIT_T=[["S1","MINOR","🔵"],["S2","NOTABLE","🟡"],["S3","SIGNIFICANT","🟠"],["S4","CRITICAL","🔴"]];
var SIT_C={conflict:"⚔️ Conflict",politics:"🏛️ Political",energy:"⛽ Energy",technology:"💻 Tech",sports:"🏅 Sport",economy:"💹 Economy",culture:"🎭 Culture",quake:"🌍 Quake",disaster:"🌪️ Disaster"};
var SIT_DEATH=/\b(killed|dead|deaths?|died|casualt\w*|massacre|wounded|injured)\b|قتلى|قتيل|شهداء|مقتل|وفاة/i;
function sitTier(p){return p>=11?3:(p>=7?2:(p>=4?1:0))}
function sitBuild(){
  var now=Date.now(),N=names(),cards=[];
  var list=Object.keys(items).map(function(k){return items[k]}).filter(function(i){return i.ts&&now-i.ts<=24*3600*1000&&!isUtility(i)}).sort(function(a,b){return b.ts-a.ts});
  clusterList(list).forEach(function(g){
    var f=g.items[0],cat=f.cat,p=g.ns*2+(g.n-g.ns);
    var geo=null;g.items.forEach(function(i){if(!geo&&i.geo)geo=i.geo});
    var strong=hits(txt(f),STRONG);
    if(cat==="conflict")p+=2+(strong>=2?2:0);
    if(g.items.some(function(i){return SIT_DEATH.test(i.title)}))p+=2;
    var dis=cat!=="conflict"&&g.items.some(function(i){return i.dis});
    if(dis){cat="disaster";p+=1}
    if(g.ns<2&&cat!=="conflict"&&!dis)return;
    var best=g.items.slice().sort(function(a,b){return (b.desc||"").length-(a.desc||"").length})[0];
    var srcs=[];g.items.forEach(function(i){var n=N[i.src]||i.src;if(srcs.indexOf(n)<0)srcs.push(n)});
    cards.push({title:f.title,sum:(best.desc||"").replace(/\s+/g," ").trim(),cat:cat,geo:geo,tier:sitTier(p),ts:Math.max.apply(null,g.items.map(function(i){return i.ts})),srcs:srcs,n:g.n,items:g.items});
  });
  (quakes||[]).forEach(function(q){
    if(q.m<5||now-q.t>24*3600*1000)return;
    cards.push({title:"M"+q.m.toFixed(1)+" earthquake · "+(q.place||"unknown location"),sum:"Depth "+Math.round(q.depth||0)+" km. Reported by the USGS network.",cat:"quake",geo:null,place:q.place,tier:q.m>=7?3:(q.m>=6?2:1),ts:q.t,srcs:["USGS"],n:1,items:[]});
  });
  cards.sort(function(a,b){return b.tier-a.tier||b.ts-a.ts});
  return cards.slice(0,80);
}
function sitPlace(c){
  if(c.geo)return esc(c.geo.en)+" · <bdi dir=\"rtl\">"+esc(c.geo.ar)+"</bdi>";
  if(c.place){var m=c.place.split(", ");return esc(m[m.length-1])}
  return "Global";
}
window.openSit=function(idx){
  var c=sitCards[idx];if(!c)return;var T=SIT_T[c.tier];
  $("#pv").classList.add("on");
  $("#pv").innerHTML='<div class="pvh"><span>'+T[2]+' '+T[0]+' · '+T[1]+'</span><span style="color:var(--dim2)">'+esc(SIT_C[c.cat]||c.cat)+' · '+ago(c.ts)+'</span><button id="pvx" aria-label="close">✕</button></div>'+
   '<div class="pvb"><div class="pvt" dir="auto">'+esc(c.title)+'</div>'+
   (c.sum?'<div class="pvd" dir="auto">'+esc(c.sum)+'</div>':'')+
   '<div class="pvm">📍 '+sitPlace(c)+'</div>'+
   (c.items.length?'<div class="pvd" style="margin-top:12px;color:var(--dim2)">'+c.items.map(function(i){return '📡 <b>'+esc(names()[i.src]||i.src)+'</b>: <span dir="auto">'+esc(i.title)+'</span>'}).join('<br>')+'</div>':'')+
   '<div class="pvn">The importance tier and category are computed on this page from how many outlets carry the story and its wording. They are not an official rating. The full articles stay on each outlet\'s own site.</div></div>';
  $("#pvx").onclick=closePreview;
};
function renderSit(){
  var box=$("#sit");if(!box)return;
  sitCards=sitBuild();
  var cats=["all","conflict","politics","energy","technology","sports","economy","disaster","quake"];
  var chips='<div class="sitc">'+cats.map(function(k){return '<button data-k="'+k+'" class="'+(sitCat===k?"on":"")+'">'+esc(k==="all"?T("ui.all"):(SIT_C[k]||k))+'</button>'}).join("")+'</div>';
  var body=sitCards.map(function(c,idx){
    if(sitCat!=="all"&&c.cat!==sitCat)return "";
    var T=SIT_T[c.tier];
    return '<div class="sit t'+c.tier+'" onclick="openSit('+idx+')" role="button" tabindex="0">'+
     '<div class="sith">'+T[2]+' <span dir="auto">'+esc(c.title)+'</span></div>'+
     (c.sum?'<div class="sits" dir="auto">'+esc(c.sum)+'</div>':'')+
     '<div class="sitm">📍 '+sitPlace(c)+'</div>'+
     '<div class="sitm">'+esc(SIT_C[c.cat]||c.cat)+' · '+T[0]+' - '+T[1]+' · '+ago(c.ts)+'</div>'+
     '<div class="sitm sitsrc">📡 '+c.srcs.slice(0,4).map(esc).join(" · ")+(c.srcs.length>4?" +"+(c.srcs.length-4):"")+'</div></div>';
  }).join("");
  box.innerHTML='<div class="evh">SITUATION <span>'+sitCards.length+' cards · last 24h</span></div>'+chips+
   '<div class="sitl">'+(body||'<div class="status">No cards yet. Feeds are still loading or nothing matches.</div>')+'</div>'+
   '<div class="secn" style="padding-top:10px">Built from this dashboard\'s own sources: the publisher RSS feeds and USGS earthquakes (M5+). Stories carried by 2+ outlets, or conflict stories, become cards. The categories and the S1 to S4 importance tiers are ours, computed by simple rules on this page (outlet count, conflict and casualty wording, quake magnitude). They are not Monitor the Situation\'s ratings and this tab is not affiliated with it.</div>';
  $$("#sit .sitc button").forEach(function(b){b.onclick=function(){sitCat=b.dataset.k;renderSit()}});
}
(function(){var ra=renderAll;renderAll=function(){ra();try{renderSit()}catch(e){}};})();

/* ---------- snapshot stamps: always shown in Cairo time; say so in Arabic when a snapshot is past its refresh window ---------- */
function stampHtml(s, maxH){
  var en = (typeof nwIsEn === "function") && nwIsEn();
  if(!s) return '<b style="color:#ff9d5c">⚠️ ' + (en ? "no timestamp for this snapshot" : "مفيش تاريخ للّقطة دي") + '</b>';
  var m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(String(s));
  if(!m) return esc(s);
  var d = new Date(Date.UTC(+m[1], +m[2]-1, +m[3], +m[4], +m[5]));
  var txt;
  try{ txt = new Intl.DateTimeFormat(en ? "en-GB" : "ar-EG", {timeZone:"Africa/Cairo", weekday:"long", day:"numeric", month:"long", hour:"numeric", minute:"2-digit"}).format(d) + (en ? " Cairo time" : " بتوقيت القاهرة"); }
  catch(e){ txt = esc(s); }
  var h = (Date.now() - d.getTime()) / 3600000;
  if(h > maxH){
    var age = en ? (h >= 48 ? Math.floor(h/24) + " days" : Math.floor(h) + " hours") : (h >= 48 ? Math.floor(h/24) + " يوم" : Math.floor(h) + " ساعة");
    return '<b style="color:#ff9d5c">⚠️ ' + (en ? "stale, last update " : "قديمة، آخر تحديث من ") + age + ' · ' + esc(txt) + '</b>';
  }
  return esc(txt);
}

/* ---------- live data: newest snapshot from the data branch, baked files stay as the fallback ---------- */
var LIVE_WORKER = "https://nightwave-live.ayman-edu-club.workers.dev/live.json";
var LIVE_API = "https://api.github.com/repos/nightwave-chat/nightwave-live/contents/live.json?ref=data";
var LIVE_RAW = "https://raw.githubusercontent.com/nightwave-chat/nightwave-live/data/live.json";
var liveInfo = { src: "baked", gen: "", err: "" };
function liveGet(url, headers){
  var ac = new AbortController(), tm = setTimeout(function(){ ac.abort(); }, 10000);
  return fetch(url, { headers: headers || {}, signal: ac.signal }).then(function(r){
    clearTimeout(tm);
    if(!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }, function(e){ clearTimeout(tm); throw e; });
}
function liveApply(d){
  var map = { "secnews.js": ["SECSTAMP", renderSec], "trends.js": ["TRENDSTAMP", renderTrends],
              "haltaalam.js": ["HALTSTAMP", renderHalt], "pagannews.js": ["PAGANSTAMP", renderPagan],
              "keywords.js": ["KWSTAMP", renderTop] };
  var n = 0;
  Object.keys(d.files || {}).forEach(function(f){
    var m = map[f]; if(!m) return;
    var txt = d.files[f], sm = /var \w*STAMP="([^"]+)"/.exec(txt);
    if(sm && sm[1] > (window[m[0]] || "")){
      try{ (0, eval)(txt); m[1](); n++; }catch(e){ liveInfo.err = "apply " + f; }
    }
  });
  return n;
}
function liveCadence(){
  var s = String(liveInfo.src || "");
  if(s.indexOf("Worker") >= 0) return T("live.cad.worker");
  return T("live.cad.gh");
}
function liveFoot(){
  var f = document.getElementById("livefoot");
  if(!f){ f = document.createElement("div"); f.id = "livefoot"; f.style.cssText = "font-size:10px;color:var(--dim2);padding:4px 10px;line-height:1.5"; var ft = document.querySelector("footer"); if(ft) ft.appendChild(f); }
  f.innerHTML = liveInfo.gen
    ? T("live.last") + ': ' + stampHtml(liveInfo.gen, 1) + ' · ' + liveCadence()
    : T("live.nofeed");
}
function loadLive(){
  liveGet(LIVE_WORKER + "?t=" + Date.now())
    .then(function(d){ if(!d || !d.gen) throw new Error("no gen"); liveInfo.src = "Worker"; return d; })
    .catch(function(){
      return liveGet(LIVE_API, { Accept: "application/vnd.github.raw" })
        .then(function(d){ liveInfo.src = "GitHub API"; return d; });
    })
    .catch(function(){
      return liveGet(LIVE_RAW + "?t=" + Date.now()).then(function(d){ liveInfo.src = "raw.githubusercontent (كاش ٥ دقايق)"; return d; });
    })
    .then(function(d){ liveInfo.gen = d.gen || ""; liveInfo.err = ""; liveApply(d); liveFoot(); })
    .catch(function(e){ liveInfo.err = String(e && e.message || e); liveInfo.gen = ""; liveInfo.src = "baked"; liveFoot(); });
}
window.liveInfo = liveInfo; window.loadLive = loadLive;
setTimeout(loadLive, 1500);
setInterval(loadLive, 4 * 60 * 1000);
document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible") loadLive(); });
