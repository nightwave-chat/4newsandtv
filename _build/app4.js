/* ---------- news ---------- */
function tierTag(t){var m={wire:[T("tier.wire"),"wire"],broadcaster:[T("tier.bcast"),"broadcaster"],specialist:[T("tier.spec"),"specialist"]};var v=m[t];return v?'<span class="tier '+v[1]+'">'+v[0]+'</span>':''}
function itemHTML(i,ns){
  return '<a class="it" href="'+esc(i.link)+'" data-open="'+esc(i.key)+'">'+
   '<div class="m"><span class="src">'+esc(names()[i.src]||i.src)+'</span>'+tierTag(i.tier)+'<span>'+ago(i.ts)+'</span>'+
   (ns>1?'<span class="badge">'+nwNum(ns)+' '+T("unit.sources")+'</span>':'')+'<span>'+esc(catLabel(i.cat))+'</span></div>'+
   '<div class="t" dir="auto">'+esc(i.title)+'</div></a>';
}
var CATAR={};CATS.forEach(function(c){CATAR[c[1]]=c[0]});
function catLabel(c){if(!c)return "";var k=CATAR[c];return k?T("cat."+k):c}
function renderNews(list,cmap){
  var buckets={};REGIONS.forEach(function(r){buckets[r[0]]=[]});
  list.forEach(function(i){buckets[i.geo?i.geo.reg:"ot"].push(i)});
  var html="";
  REGIONS.forEach(function(r){
    var arr=buckets[r[0]];if(!arr.length)return;
    html+='<div class="reg"><div class="rhead"><span>'+T("reg."+r[0])+'</span><em>'+nwNum(arr.length)+'</em></div>';
    html+=arr.slice(0,14).map(function(i){return itemHTML(i,cmap[i.key]||1)}).join("");
    if(arr.length>14)html+='<div class="status">+'+nwNum(arr.length-14)+' '+T("unit.more")+'</div>';
    html+='</div>';
  });
  var cached=(typeof items!=="undefined"&&items)?Object.keys(items).length:0;
  $("#regions").innerHTML=html||('<div class="status">'+(cached===0?T("loading.news"):T("empty.window"))+'</div>');
  $("#newscount").textContent=nwNum(list.length)+" "+T("unit.story");
  var cf=$("#cfilter");
  if(state.country){
    var g=GBY[state.country];
    cf.innerHTML='<button class="chip on" id="clr">'+(g?esc(g[1])+" / "+esc(state.country):esc(state.country))+' ✕</button>';
    $("#clr").onclick=function(){state.country=null;renderAll()};
  }else cf.innerHTML="";
  $$("#regions .it").forEach(function(a){a.onclick=function(e){e.preventDefault();openPreview(a.dataset.open)}});
}
/* ---------- brief ---------- */
var lastGroups=null;
function renderBrief(groups){
  lastGroups=groups;
  var top=groups.slice(0,5),N=names();
  if(!top.length){$("#brief").innerHTML='<div class="bh">'+T("brief.short")+'</div><div class="status">'+T("loading")+'</div>';return}
  $("#brief").innerHTML='<div class="bh">'+T("brief.h")+'</div><ol>'+top.map(function(g){
    var lead=g.items.slice().sort(function(a,b){return (b.ts||0)-(a.ts||0)})[0];
    var srcs=Object.keys(g.srcs).map(function(s){return N[s]||s}).slice(0,5).join(" · ");
    return '<li><a href="'+esc(lead.link)+'" data-open="'+esc(lead.key)+'" dir="auto">'+esc(lead.title)+'</a>'+
      '<span class="srcs">'+esc(srcs)+' · '+nwNum(g.ns)+' '+T("unit.source")+' · '+nwNum(g.n)+' '+T("unit.story")+'</span></li>';
  }).join("")+'</ol>';
  $$("#brief a").forEach(function(a){a.onclick=function(e){e.preventDefault();openPreview(a.dataset.open)}});
}
