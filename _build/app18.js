
/* ---------- manual refresh: same loaders the automatic cycle uses, with a per-source report ---------- */
var rfBusy=false;
function rfFile(url,render,names){
  return fetch(url+"?v="+Date.now(),{cache:"no-store",signal:timeout(15000)}).then(function(r){
    if(!r.ok)throw new Error("HTTP "+r.status);return r.text();
  }).then(function(t){
    (0,eval)(t);try{render()}catch(e){}
    var n=0;names.forEach(function(k){var v=window[k];if(Array.isArray(v))n+=v.length});
    if(!n)throw new Error("empty");
    return n;
  });
}
function rfProbe(url){
  return fetch(url,{cache:"no-store",signal:timeout(9000)}).then(function(r){
    if(!r.ok)throw new Error("HTTP "+r.status);return r.text();
  }).then(function(t){if(t.indexOf("#EXTM3U")<0)throw new Error("not a playlist");return 1});
}
function rfGroups(){
  var G=[];
  G.push({g:"أخبار (RSS)",rows:FEEDS.map(function(f){
    return {n:f.name||f.id,run:function(){
      return loadFeed(f).then(function(){
        if(statusMap[f.id]!=="ok")throw new Error("failed");
        var c=0;for(var k in items)if(items[k].src===f.id)c++;return c;
      });
    },unit:"خبر"};
  })});
  G.push({g:"بيانات حية",rows:[
    {n:"الزلازل (USGS)",run:function(){return loadQuakes().then(function(){if(quakesErr)throw new Error("failed");return quakes.length})},unit:"زلزال"},
    {n:"الطقس (Open-Meteo)",run:function(){return loadWeather().then(function(){if(wxErr)throw new Error("failed");return wxOk})},unit:"قراءة"},
    {n:"الأسواق: كريبتو",run:function(){return loadMarkets().then(function(){if(!mktRes||!mktRes.crypto)throw new Error("failed");return 2})},unit:"عملة",shared:"mk"},
    {n:"الأسواق: معادن",run:function(){return (rfMk||Promise.resolve()).then(function(){if(!mktRes||!mktRes.metals)throw new Error("failed");return 2})},unit:"معدن",dep:"mk"},
    {n:"الأسواق: عملات",run:function(){return (rfMk||Promise.resolve()).then(function(){if(!mktRes||!mktRes.fx)throw new Error("failed");return 6})},unit:"سعر",dep:"mk"},
    {n:"المباريات (ESPN)",run:function(){return loadSports().then(function(){
      var ok=0,bad=0,ev=0;SPORTS.forEach(function(lg){var c=sportCache[lg.id];if(!c||c.err)bad++;else{ok++;ev+=c.events.length}});
      if(!ok)throw new Error("failed");if(bad)return {n:ev,note:bad+" من "+SPORTS.length+" دوري فشل"};return ev}) },unit:"مباراة"}
  ]});
  G.push({g:"ملفات البيانات (بتتحدث يوميًا)",rows:[
    {n:"فعاليات إسكندرية",run:function(){return rfFile("events.js",renderEvents,["EVENTS"])},unit:"فعالية"},
    {n:"أمن سيبراني",run:function(){return rfFile("secnews.js",renderSec,["SECNEWS"])},unit:"خبر"},
    {n:"بيجن",run:function(){return rfFile("pagannews.js",renderPagan,["PAGANNEWS"])},unit:"خبر"},
    {n:"هل تعلم",run:function(){return rfFile("haltaalam.js",renderHalt,["HALTAALAM"])},unit:"مقال"},
    {n:"تريند (X + جوجل)",run:function(){return rfFile("trends.js",renderTrends,["XTRENDS","GTRENDS"])},unit:"تريند"},
    {n:"أخبار الأدب",run:function(){return rfFile("adab.js",renderAdab,["ADAB"])},unit:"مقال"}
  ]});
  var tv=TV.filter(function(c){return c.direct}).map(function(c){return {n:c.n,run:function(){return rfProbe(c.direct)},unit:"بث"}});
  var jer=JER.map(function(c){
    if(c.direct)return {n:c.n,run:function(){return rfProbe(c.direct)},unit:"بث"};
    return {n:c.n+" (يوتيوب)",skip:"يوتيوب: مش بيتفحص من المتصفح"};
  });
  G.push({g:"قنوات التلفزيون (فحص البث المباشر)",rows:tv});
  G.push({g:"كاميرات القدس",rows:jer});
  return G;
}
var rfMk=null;
function rfRun(){
  if(rfBusy)return;rfBusy=true;
  var btn=$("#rfbtn"),panel=$("#rfpanel");
  btn.classList.add("busy");btn.querySelector("b").textContent="بيحدّث…";
  var G=rfGroups(),all=[];
  panel.innerHTML='<div class="rfh"><b>تحديث كل المصادر</b><span id="rfprog">0/0</span><button id="rfx" aria-label="close">×</button></div><div class="rfbar"><i id="rfbi"></i></div><div class="rfft" id="rfft">بيجيب من كل المصادر…</div><div id="rfbody"></div>';
  panel.classList.add("open");
  $("#rfx").onclick=function(){panel.classList.remove("open")};
  var body=$("#rfbody");
  G.forEach(function(g){
    var sec=document.createElement("div");sec.className="rfg";sec.innerHTML='<div class="rfgt">'+esc(g.g)+'</div>';body.appendChild(sec);
    g.rows.forEach(function(r){
      var row=document.createElement("div");row.className="rfr "+(r.skip?"skip":"wait");
      row.innerHTML='<span class="rn">'+esc(r.n)+'</span><span class="rs">'+(r.skip?esc(r.skip):"…")+'</span>';
      sec.appendChild(row);r.el=row;if(!r.skip)all.push(r);
    });
  });
  var done=0,okc=0,failc=0,total=all.length;
  function prog(){$("#rfprog").textContent=done+"/"+total;$("#rfbi").style.width=(total?done*100/total:100)+"%"}
  prog();
  var market=G[1].rows.filter(function(r){return r.dep||r.shared});
  rfMk=null;
  function finish(r,res,err){
    done++;var rs=r.el.querySelector(".rs");
    if(err){failc++;r.el.className="rfr bad";rs.textContent="فشل"}
    else{okc++;r.el.className="rfr ok";var n=(typeof res==="object")?res.n:res;rs.textContent=n+" "+r.unit+(res&&res.note?" · "+res.note:"")}
    prog();
  }
  var jobs=all.map(function(r){
    if(r.dep)return null;
    var p;try{p=Promise.resolve(r.run())}catch(e){p=Promise.reject(e)}
    if(r.shared)rfMk=p.catch(function(){});
    return p.then(function(x){finish(r,x)},function(e){finish(r,null,e)});
  });
  /* the dependent market rows read the same fetch, they do not trigger a second one */
  Promise.all(jobs.filter(Boolean)).then(function(){
    return Promise.all(all.filter(function(r){return r.dep}).map(function(r){
      return Promise.resolve(r.run()).then(function(x){finish(r,x)},function(e){finish(r,null,e)});
    }));
  }).then(function(){
    lastUpdate=Date.now();buildSrcBar();renderAll();tickAgo();
    try{ if(window.nwRefreshTab) window.nwRefreshTab(); }catch(e){}
    var t=new Date().toLocaleTimeString("en-GB",{timeZone:"Africa/Cairo"});
    $("#rfft").textContent="خلص "+t+" (القاهرة) · نجح "+okc+" · فشل "+failc+" · من "+total+" مصدر";
    btn.classList.remove("busy");btn.querySelector("b").textContent="تحديث";rfBusy=false;
    try{window.__rf={ok:okc,fail:failc,total:total}}catch(e){}
  });
}
(function(){
  var b=document.createElement("button");b.id="rfbtn";b.type="button";b.title=T("ui.refreshall");b.innerHTML='<span>↻</span><b>'+T("ui.refresh")+'</b>';
  var top=$("#top"),clock=$("#clock");top.insertBefore(b,clock);
  var p=document.createElement("div");p.id="rfpanel";document.body.appendChild(p);
  b.onclick=rfRun;
})();
