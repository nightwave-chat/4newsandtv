/* ---------- أمن سيبراني : The Hacker News ---------- */
function secAgo(ts){
  if(!ts)return "";
  var t=Date.parse(ts);if(isNaN(t))return "";
  var m=Math.max(0,Math.round((Date.now()-t)/60000));
  var _en=(typeof nwIsEn==="function"&&nwIsEn());
  if(m<60)return _en? m+"m" : m+" د";
  var h=Math.round(m/60);if(h<24)return _en? h+"h" : h+" س";
  var d=Math.round(h/24);return _en? d+"d" : d+" ي";
}
function secFull(ts){
  if(!ts)return "";
  var t=Date.parse(ts);if(isNaN(t))return "";
  var d=new Date(t);
  return ("0"+d.getDate()).slice(-2)+"/"+("0"+(d.getMonth()+1)).slice(-2)+" "+("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);
}
function openSec(idx){
  var i=(window.SECNEWS||[])[idx];if(!i)return;
  $("#pv").classList.add("on");
  $("#pv").innerHTML='<div class="pvh"><span>THE HACKER NEWS</span>'+
    '<span style="color:var(--dim2)">أمن سيبراني · '+esc(secFull(i.ts))+(i.c?' · '+esc(i.c):'')+'</span>'+
    '<button id="pvx" aria-label="close">✕</button></div>'+
    '<div class="pvb"><div class="pvt" dir="ltr" style="text-align:left">'+esc(i.t)+'</div>'+
    (i.d?'<div class="pvd" dir="ltr" style="text-align:left">'+esc(i.d)+'</div>':'')+
    '<a class="pva" href="'+esc(i.u)+'" target="_blank" rel="noopener">OPEN ORIGINAL AT THEHACKERNEWS.COM ↗</a>'+
    '<div class="pvn">العنوان والملخص من فيد الناشر. المقال الكامل على موقع The Hacker News.</div></div>';
  $("#pvx").onclick=closePreview;
}
function renderSec(){
  var box=$("#seclist");if(!box)return;
  var list=(window.SECNEWS||[]).slice().sort(function(a,b){return (b.ts||"").localeCompare(a.ts||"")});
  var head='<div class="evh">'+T("ev.cyber")+' <span>'+(list.length?nwNum(list.length)+" "+T("unit.story")+" · The Hacker News":T("unit.none.stories"))+'</span></div>';
  var note='<div class="secn">'+T("st.updated")+' '+stampHtml(window.SECSTAMP, 1)+'</div>';
  var body=list.map(function(i,idx){
    return '<div class="sec" onclick="openSec('+idx+')" role="button" tabindex="0">'+
      '<div class="sech"><span class="sect">'+esc(i.t)+'</span><span class="seca">'+esc(secAgo(i.ts))+'</span></div>'+
      (i.d?'<div class="secd">'+esc(i.d)+'</div>':'')+
      '<div class="secm">'+esc(secFull(i.ts))+(i.c?' · '+esc(i.c):'')+'</div>'+
      '</div>';
  }).join("");
  box.innerHTML=head+note+'<div class="seclist">'+(body||'<div class="status">مفيش أخبار.</div>')+'</div>';
}
