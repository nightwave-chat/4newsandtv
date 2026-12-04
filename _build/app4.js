/* ---------- news ---------- */
function tierTag(t){var m={wire:["WIRE","wire"],broadcaster:["BCAST","broadcaster"],specialist:["SPEC","specialist"]};var v=m[t];return v?'<span class="tier '+v[1]+'">'+v[0]+'</span>':''}
function itemHTML(i,ns){
  return '<a class="it" href="'+esc(i.link)+'" data-open="'+esc(i.key)+'">'+
   '<div class="m"><span class="src">'+esc(names()[i.src]||i.src)+'</span>'+tierTag(i.tier)+'<span>'+ago(i.ts)+'</span>'+
   (ns>1?'<span class="badge">'+ns+' sources</span>':'')+'<span>'+esc(i.cat)+'</span></div>'+
   '<div class="t" dir="auto">'+esc(i.title)+'</div></a>';
}
function renderNews(list,cmap){
  var buckets={};REGIONS.forEach(function(r){buckets[r[0]]=[]});
  list.forEach(function(i){buckets[i.geo?i.geo.reg:"ot"].push(i)});
  var html="";
  REGIONS.forEach(function(r){
    var arr=buckets[r[0]];if(!arr.length)return;
    html+='<div class="reg"><div class="rhead"><span>'+r[1]+'</span><em>'+arr.length+'</em></div>';
    html+=arr.slice(0,14).map(function(i){return itemHTML(i,cmap[i.key]||1)}).join("");
    if(arr.length>14)html+='<div class="status">+'+(arr.length-14)+' more</div>';
    html+='</div>';
  });
  $("#regions").innerHTML=html||'<div class="status">Nothing in this window yet. Try a longer time range.</div>';
  $("#newscount").textContent=list.length+" stories";
  var cf=$("#cfilter");
  if(state.country){
    var g=GBY[state.country];
    cf.innerHTML='<button class="chip on" id="clr">'+(g?esc(g[1])+" / "+esc(state.country):esc(state.country))+' ✕</button>';
    $("#clr").onclick=function(){state.country=null;renderAll()};
  }else cf.innerHTML="";
  $$("#regions .it").forEach(function(a){a.onclick=function(e){e.preventDefault();openPreview(a.dataset.open)}});
}
/* ---------- brief ---------- */
function renderBrief(groups){
  var top=groups.slice(0,5),N=names();
  if(!top.length){$("#brief").innerHTML='<div class="bh">BRIEF</div><div class="status">Reading feeds…</div>';return}
  $("#brief").innerHTML='<div class="bh">BRIEF · TOP CLUSTERS IN WINDOW</div><ol>'+top.map(function(g){
    var lead=g.items.slice().sort(function(a,b){return (b.ts||0)-(a.ts||0)})[0];
    var srcs=Object.keys(g.srcs).map(function(s){return N[s]||s}).slice(0,5).join(" · ");
    return '<li><a href="'+esc(lead.link)+'" data-open="'+esc(lead.key)+'" dir="auto">'+esc(lead.title)+'</a>'+
      '<span class="srcs">'+esc(srcs)+' · '+g.ns+' source'+(g.ns>1?'s':'')+' · '+g.n+' item'+(g.n>1?'s':'')+'</span></li>';
  }).join("")+'</ol>';
  $$("#brief a").forEach(function(a){a.onclick=function(e){e.preventDefault();openPreview(a.dataset.open)}});
}
