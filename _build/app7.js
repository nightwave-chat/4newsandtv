/* ---------- category + source bars ---------- */
function buildCats(){
  var b=$("#cats");b.innerHTML="";
  var all=[["all",T("cat.all")]].concat(CATS.map(function(c){return[c[0],T("cat."+c[0])]}));
  all.forEach(function(c){
    var e=document.createElement("button");e.className="chip"+(state.cat===c[0]?" on":"");e.textContent=c[1];
    e.onclick=function(){state.cat=c[0];buildCats();renderAll()};b.appendChild(e);
  });
  var me=document.createElement("button");me.className="chip"+(state.me?" on":"");me.textContent=T("cat.me");
  me.onclick=function(){state.me=!state.me;buildCats();renderAll()};b.appendChild(me);
}
function buildSrcBar(){
  var b=$("#srcbar");b.innerHTML="";
  FEEDS.forEach(function(f){
    if(statusMap[f.id]!=="ok")return;
    var e=document.createElement("button");
    e.className="chip"+(f.lang==="ar"?" ar":"")+(activeSrc[f.id]?" on":"");
    e.textContent=f.name;
    e.onclick=function(){activeSrc[f.id]=!activeSrc[f.id];buildSrcBar();renderAll()};
    b.appendChild(e);
  });
}

/* ---------- refresh ---------- */
var lastUpdate=0;
function agoWord(s){var n=s<60?[s,T("unit.sec")]:(s<3600?[Math.floor(s/60),T("unit.min")]:[Math.floor(s/3600),T("unit.hr")]);return T("ago.pre")+" "+nwNum(n[0])+" "+n[1]}
function tickAgo(){var e=document.getElementById("lastup");if(!e)return;if(!lastUpdate){e.textContent="-";return}e.textContent=agoWord(Math.max(0,Math.floor((Date.now()-lastUpdate)/1000)))}
function refresh(){
  Promise.all(FEEDS.map(loadFeed)).then(function(){
    var keys=Object.keys(items);
    if(seen){keys.forEach(function(k){if(!seen[k])items[k].isNew=true})}
    seen={};keys.forEach(function(k){seen[k]=1});
    lastUpdate=Date.now();buildSrcBar();renderAll();tickAgo();
    try{ if(FEEDS.some(function(f){return statusMap[f.id]==="ok"}) && typeof nwSnapHide==="function") nwSnapHide(); }catch(e){}
  });
}

/* ---------- layer toggles + search ---------- */
$$(".layers input").forEach(function(cb){
  cb.onchange=function(){state.layers[cb.dataset.l]=cb.checked;renderAll()};
});
$("#q").oninput=function(){state.q=this.value.trim().toLowerCase();renderAll()};

