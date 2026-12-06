/* ---------- فعاليات إسكندرية ---------- */
var evFilter="all";
function evDate(d){
  if(!d)return "";
  var p=d.split("-");
  var days=nwIsEn()?["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]:["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
  var dt=new Date(+p[0],+p[1]-1,+p[2]);
  return days[dt.getDay()]+" "+p[2]+"/"+p[1];
}
function evToday(){
  var n=new Date();
  return n.getFullYear()+"-"+("0"+(n.getMonth()+1)).slice(-2)+"-"+("0"+n.getDate()).slice(-2);
}
function evLimit(){
  var t=evToday();
  if(evFilter==="all")return "9999-12-31";
  var n=new Date();var add=evFilter==="7"?7:30;
  n.setDate(n.getDate()+add);
  return n.getFullYear()+"-"+("0"+(n.getMonth()+1)).slice(-2)+"-"+("0"+n.getDate()).slice(-2);
}
function evSetFilter(f){evFilter=f;renderEvents();}
function renderEvents(){
  var box=$("#events");
  if(!box)return;
  var all=(window.EVENTS||[]).slice().sort(function(a,b){
    var x=(a.date||"")+(a.time||""),y=(b.date||"")+(b.time||"");
    return x.localeCompare(y);
  });
  var t0=evToday(),t1=evLimit();
  var list=all.filter(function(e){return e.date>=t0 && e.date<=t1;});
  var srcs=(window.EVENT_SOURCES||[]);
  var names={};srcs.forEach(function(s){names[s.id]=s.n});
  var head='<div class="evh">'+T("ev.alex")+' <span>'+(list.length?nwNum(list.length)+" "+T(list.length===1?"unit.event":"unit.events"):T("unit.none.events"))+'</span></div>';
  var chips=[["all",T("ev.f.all")],["7",T("ev.f.week")],["30",T("ev.f.month")]];
  var bar='<div class="evch">'+chips.map(function(c){
    return '<button class="evchip'+(evFilter===c[0]?" on":"")+'" onclick="evSetFilter(\''+c[0]+'\')">'+esc(c[1])+'</button>';
  }).join("")+'<button class="evchip" onclick="refreshEvents()">'+T("ui.refresh")+' ↻</button></div>';
  var html="",lastDate="";
  list.forEach(function(e){
    if(e.date!==lastDate){
      var n=list.filter(function(x){return x.date===e.date}).length;
      html+='<div class="evg"><b>'+esc(evDate(e.date))+'</b><i>'+nwNum(n)+' '+T(n===1?"unit.event":"unit.events")+'</i></div>';
      lastDate=e.date;
    }
    html+='<div class="ev"><div class="evd">'+(e.time?esc(e.time):T("ev.tba"))+'</div>'+
      '<div class="evt">'+esc(e.ar||e.t)+'</div>'+
      '<div class="evm">'+esc(e.venue||names[e.src]||"")+(e.price?' · '+esc(e.price):"")+'</div>'+
      (e.desc?'<div class="evs" dir="auto">'+esc(e.desc)+'</div>':'')+
      (e.link?'<a class="evl" href="'+esc(e.link)+'" target="_blank" rel="noopener">'+T("ev.page")+' ↗</a>':'')+
      '</div>';
  });
  var foot='<div class="evf">المصادر: '+srcs.map(function(s){return esc(s.n)+(s.state==="ok"?"":" (لسه متقراش)")}).join(" · ")+'</div>';
  box.innerHTML=head+bar+'<div class="evlist">'+(html||'<div class="status">'+T("ev.none")+'</div>')+'</div>'+foot;
}

/* force a fresh copy of events.js, bypassing any cached copy */
function refreshEvents(){
  var box=$("#events");
  var btn=box?box.querySelector(".evchip:last-child"):null;
  if(btn)btn.textContent="بيتم التحديث…";
  fetch("events.js?v="+Date.now(),{cache:"no-store"}).then(function(r){
    if(!r.ok)throw new Error("HTTP "+r.status);
    return r.text();
  }).then(function(txt){
    (0,eval)(txt);
    renderEvents();
  }).catch(function(e){
    if(btn)btn.textContent="التحديث فشل ↻";
    setTimeout(function(){if(btn)btn.textContent="تحديث ↻"},2500);
  });
}
