/* ---------- فعاليات إسكندرية ---------- */
function evDate(d){
  if(!d)return "";
  var p=d.split("-");
  var days=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
  var dt=new Date(+p[0],+p[1]-1,+p[2]);
  return days[dt.getDay()]+" "+p[2]+"/"+p[1];
}
function renderEvents(){
  var box=$("#events");
  if(!box)return;
  var list=(window.EVENTS||[]).slice().sort(function(a,b){return (a.date||"").localeCompare(b.date||"")});
  var srcs=(window.EVENT_SOURCES||[]);
  var names={};srcs.forEach(function(s){names[s.id]=s.n});
  var head='<div class="evh">فعاليات إسكندرية <span>'+(list.length?list.length+" فعالية":"مفيش فعاليات متسجلة")+'</span></div>';
  var body=list.map(function(e){
    return '<div class="ev"><div class="evd">'+esc(evDate(e.date))+(e.time?' · '+esc(e.time):'')+'</div>'+
      '<div class="evt">'+esc(e.ar||e.t)+'</div>'+
      '<div class="evm">'+esc(names[e.src]||e.venue||"")+(e.ticket?' · '+esc(e.ticket):'')+'</div>'+
      (e.desc?'<div class="evs" dir="auto">'+esc(e.desc)+'</div>':'')+
      (e.link?'<a class="evl" href="'+esc(e.link)+'" target="_blank" rel="noopener">صفحة الفعالية ↗</a>':'')+
      '</div>';
  }).join("");
  var foot='<div class="evf">المصادر: '+srcs.map(function(s){return esc(s.n)+(s.state==="ok"?"":" (لسه متقراش)")}).join(" · ")+'</div>';
  box.innerHTML=head+'<div class="evlist">'+(body||'<div class="status">مفيش فعاليات متسجلة لحد دلوقتي.</div>')+'</div>'+foot;
}
