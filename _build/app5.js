/* ---------- country watch ---------- */
function statsFor(list,w,now,offset){
  var m={};
  list.forEach(function(i){
    if(!i.geo)return;
    var n=i.geo.en,o=m[n]||(m[n]={n:0,srcs:{},sev:0,rec:0,tsn:0});
    o.n++;o.srcs[i.src]=1;
    if(i.ts)o.tsn++;
    if(i.conf||i.dis)o.sev++;
    var age=now-(i.ts||now)-offset;
    o.rec+=Math.max(0,Math.min(1,1-age/w));
  });
  return m;
}
function rawScore(o){return 0.30*Math.min(1,o.n/12)+0.20*(o.rec/o.n)+0.30*(o.sev/o.n)+0.20*Math.min(1,Object.keys(o.srcs).length/5)}
function scoreList(list){
  var now=Date.now(),w=state.win;
  var cur=statsFor(list,w,now,0),prev=null;
  if(w!==Infinity){
    var all=Object.keys(items).map(function(k){return items[k]}).filter(function(i){return activeSrc[i.src]&&i.geo&&i.ts&&((now-i.ts)>w&&(now-i.ts)<=2*w)});
    prev=statsFor(all,w,now,w);
  }
  var out=[];
  Object.keys(cur).forEach(function(k){
    var c=cur[k],s=rawScore(c),tr=null;
    if(prev&&prev[k]&&prev[k].n>=3&&prev[k].tsn>=3)tr=Math.round((s-rawScore(prev[k]))*100);
    out.push({en:k,ar:(GBY[k]||[])[1]||k,score:Math.round(s*100),n:c.n,ns:Object.keys(c.srcs).length,sev:c.sev,tr:tr});
  });
  out.sort(function(a,b){return b.score-a.score||b.n-a.n});
  return out;
}
function renderCountries(list){
  var rows=scoreList(list).slice(0,14);
  if(!rows.length){$("#countries").innerHTML='<div class="status">'+T("empty.placed")+'</div>';return}
  $("#countries").innerHTML=rows.map(function(r){
    var tr=r.tr==null?'<span class="tr fl">-</span>':(r.tr>0?'<span class="tr up">+'+r.tr+'</span>':(r.tr<0?'<span class="tr dn">-'+Math.abs(r.tr)+'</span>':'<span class="tr fl">0</span>'));
    return '<div class="crow'+(state.country===r.en?" on":"")+'" data-c="'+esc(r.en)+'">'+
      '<div class="cname">'+esc(nwIsEn()?r.en.toUpperCase():nwCountry(GBY[r.en]))+' <span style="color:var(--dim2);font-size:8px">'+nwNum(r.n)+' '+T("unit.story")+'</span></div>'+
      '<div class="cbar'+(r.sev>0?" hot":"")+'"><i style="width:'+r.score+'%"></i></div>'+
      '<div class="cval">'+r.score+tr+'</div></div>';
  }).join("");
  $$("#countries .crow").forEach(function(e){
    e.onclick=function(){var c=e.dataset.c;state.country=(state.country===c?null:c);renderAll();if(state.country)setSub("news")};
  });
}
/* ---------- map render ---------- */
function renderMap(list){
  if(!$("#map"))return;
  for(var k in PATHS)PATHS[k].classList.remove("d1","d2","d3","cz");
  clearDyn();
  var counts={},conf={};
  list.forEach(function(i){
    if(!i.geo)return;
    counts[i.geo.en]=(counts[i.geo.en]||0)+1;
    if(i.conf)conf[i.geo.en]=(conf[i.geo.en]||0)+1;
  });
  var keys=Object.keys(counts),max=1;
  keys.forEach(function(k){if(counts[k]>max)max=counts[k]});
  var t2=Math.max(2,Math.ceil(max*0.35)),t3=Math.max(3,Math.ceil(max*0.7));
  var g=dynG(),nd=0,nc=0,nq=0;
  if(state.layers.density){
    keys.forEach(function(k){
      var gd=GBY[k];if(!gd)return;nd++;
      var p=PATHS[gd[4]];
      if(p)p.classList.add(counts[k]>=t3?"d3":(counts[k]>=t2?"d2":"d1"));
      var cx=px(gd[3]).toFixed(1),cy=py(gd[2]).toFixed(1);
      var h=el("circle",{cx:cx,cy:cy,r:11,"class":"hit"});
      var c=el("circle",{cx:cx,cy:cy,r:Math.min(14,3+Math.sqrt(counts[k])*1.6),"class":"pin"+(state.country===k?" sel":"")});
      var t=el("title",{});t.textContent=k+" - "+counts[k]+" stories";c.appendChild(t);
      var click=function(){state.country=(state.country===k?null:k);renderAll();if(state.country)setSub("news")};
      c.onclick=click;h.onclick=click;
      g.appendChild(c);g.appendChild(h);
    });
  }
  if(state.layers.conflict){
    Object.keys(conf).forEach(function(k){
      var gd=GBY[k];if(!gd)return;nc++;
      var p=PATHS[gd[4]];if(p)p.classList.add("cz");
      var r=el("circle",{cx:px(gd[3]).toFixed(1),cy:py(gd[2]).toFixed(1),r:6,"class":"czp"});
      var t=el("title",{});t.textContent=k+" - "+conf[k]+" conflict stories";r.appendChild(t);g.appendChild(r);
    });
  }
  if(state.layers.quake&&quakes&&quakes.length){
    var now=Date.now(),w=state.win;
    var qs=quakes.filter(function(q){return q.m>=2.5&&(w===Infinity||(now-q.t)<=w)});
    if(qs.length>500)qs=qs.filter(function(q){return q.m>=3.5});
    qs.forEach(function(q){
      var c=el("circle",{cx:px(q.lon).toFixed(1),cy:py(q.lat).toFixed(1),r:Math.max(1.1,Math.min(9,q.m*1.15)),"class":"qk"});
      var t=el("title",{});t.textContent="M"+q.m.toFixed(1)+" - "+(q.place||"")+" - "+new Date(q.t).toISOString().slice(0,16).replace("T"," ")+" UTC";c.appendChild(t);
      g.appendChild(c);nq++;
    });
  }
  $("#lyd").textContent=nd;$("#lyq").textContent=nq;$("#lyc").textContent=nc;
  $("#legend").innerHTML='<span><u style="background:#1d3350"></u>1-'+t2+'</span><span><u style="background:#2a5680"></u>'+t2+'-'+t3+'</span><span><u style="background:#3f86b8"></u>'+t3+'+</span><span><u style="background:#ffb020;border-radius:50%"></u>زلزال M2.5+</span><span><u style="background:#ff5a5a"></u>صراع</span>';
}
/* ---------- status + all ---------- */
function renderStatus(list){
  var pubs={};list.forEach(function(i){pubs[i.src]=1});
  var ok=FEEDS.filter(function(f){return statusMap[f.id]==="ok"}).length;
  var ar=FEEDS.filter(function(f){return statusMap[f.id]==="ok"&&f.lang==="ar"}).length;
  $("#statusstrip").innerHTML='<span>'+T("st.pubs")+' <b>'+nwNum(Object.keys(pubs).length)+'</b></span><span>'+T("st.feeds")+' <b>'+ok+'/'+FEEDS.length+'</b> ('+nwNum(ar)+' '+T("st.arabic")+')</span><span>'+T("st.stories")+' <b>'+nwNum(list.length)+'</b></span><span>'+T("st.window")+' <b>'+$("#winlabel").textContent+'</b></span><span>'+T("st.updated")+' <b id=lastup>–</b></span>';
  $("#fstatus").innerHTML=ok+"/"+FEEDS.length+" "+T("fst.feeds")+' · '+nwNum(Object.keys(items).length)+' '+T("fst.saved")+' · <b id=lastup>'+T("st.updated")+' –</b> · '+T("fst.refresh");
}
function renderAll(){
  var list=winList();
  var groups=clusterList(list);
  var cmap={};
  groups.forEach(function(g){g.items.forEach(function(i){cmap[i.key]=g.ns})});
  renderNews(list,cmap);
  renderBrief(groups);
  renderCountries(list);
  renderMap(list);
  renderStatus(list);
}
