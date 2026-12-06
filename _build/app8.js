/* ---------- boot ---------- */
try{ nwSnapPaint(); }catch(e){}
renderPapers();renderEvents();renderSec();renderMoon();renderSky();renderPagan();renderHalt();renderTrends();renderAdab();renderSports();loadSports();setInterval(loadSports,60000);
window.evSetFilter=evSetFilter;window.refreshEvents=refreshEvents;window.openSec=openSec;window.openPagan=openPagan;window.moonDisc=moonDisc;window.openHalt=openHalt;window.refreshTrends=refreshTrends;window.openAdab=openAdab;window.refreshAdab=refreshAdab;renderTimeChips();buildCats();buildSrcBar();renderAll();

/* ---------- last snapshot: paint it immediately, then refresh ---------- */
var NW_SNAP = "nw.snap.v3";
function nwSnapSave(){
  try{
    var d = { ts: Date.now(), lang: NW_LANG, items: items,
      wx: (typeof wxLast !== "undefined" && wxLast) ? wxLast : null,
      mkt: (typeof mktLast !== "undefined" && mktLast) ? mktLast : null };
    if(!d.items || !Object.keys(d.items).length) return;
    localStorage.setItem(NW_SNAP, JSON.stringify(d));
  }catch(e){}
}
function nwSnapRead(){
  try{ var raw = localStorage.getItem(NW_SNAP); if(!raw) return null; var d = JSON.parse(raw);
       if(!d || !d.items || !Object.keys(d.items).length) return null; return d; }catch(e){ return null; }
}
function nwSnapBar(ts){
  var sb = document.getElementById("snapbar");
  if(!sb || !ts) return;
  try{
    var t = new Date(ts);
    var df = new Intl.DateTimeFormat(NW_LANG === "en" ? "en-GB" : "ar-EG", { weekday: "short", day: "numeric", month: "short" });
    var tf = new Intl.DateTimeFormat(NW_LANG === "en" ? "en-GB" : "ar-EG", { hour: "2-digit", minute: "2-digit" });
    sb.innerHTML = "<b>" + T("cache.stale") + "</b> \u00b7 " + df.format(t) + " \u00b7 " + tf.format(t);
    sb.hidden = false;
  }catch(e){}
}
function nwSnapHide(){ var sb = document.getElementById("snapbar"); if(sb){ sb.hidden = true; sb.innerHTML = ""; } }
function nwSnapRepaint(){ var d = nwSnapRead(); if(d) nwSnapBar(d.ts); }
window.nwSnapHide = nwSnapHide; window.nwSnapRepaint = nwSnapRepaint;
function nwSnapPaint(){
  var d = nwSnapRead();
  if(!d) return false;
  try{
    var n = 0;
    for(var k in d.items){ if(!items[k]){ items[k] = d.items[k]; n++; } }
    if(d.wx && typeof wxLast !== "undefined" && !wxLast){ wxLast = d.wx; try{ renderWeather(); }catch(e){} }
    if(d.mkt && typeof mktLast !== "undefined" && !mktLast){ mktLast = d.mkt; try{ renderMarkets(); }catch(e){} }
    try{ renderAll(); }catch(e){}
    nwSnapBar(d.ts);
    return n > 0;
  }catch(e){ return false; }
}
try{ nwSnapPaint(); }catch(e){}
setTimeout(function(){ try{ nwSnapSave(); }catch(e){} }, 4000);
setTimeout(function(){ try{ nwSnapSave(); }catch(e){} }, 12000);
setInterval(function(){ try{ nwSnapSave(); }catch(e){} }, 30000);

refresh();loadMarkets();loadWeather();loadQuakes();
setInterval(refresh,60000);
setInterval(loadMarkets,60000);
setInterval(loadWeather,600000);
setInterval(loadQuakes,300000);
setInterval(renderAll,60000);
setInterval(tickAgo,1000);
})();
