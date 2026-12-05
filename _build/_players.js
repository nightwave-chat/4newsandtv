/* ---------- players ---------- */
var YT="https://www.youtube.com/embed/";
function ytLive(ch){return YT+"live_stream?channel="+ch+"&autoplay=1&mute=1&playsinline=1"}
function ytVid(id){return YT+id+"?autoplay=1&mute=1&playsinline=1"}
var TV=[
 {n:"Al Jazeera English",direct:"https://live-hls-apps-aje-v3-fa.getaj.net/AJE/index.m3u8",yt:ytLive("UCNye-wNBqNL5ZzHSJj3l8Bg"),page:"https://www.aljazeera.com/live"},
 {n:"Al Jazeera Arabic",direct:"https://live-hls-web-aja.getaj.net/AJA/index.m3u8",yt:ytVid("bNyUyrR0PHo"),page:"https://www.aljazeera.net/live"},
 {n:"الجزيرة مباشر",direct:"https://live-hls-web-ajm.getaj.net/AJM/index.m3u8",page:"https://www.aljazeera.net/live"},
 {n:"Al Hadath",direct:"https://live.alarabiya.net/alarabiapublish/alhadath.smil/playlist.m3u8",yt:ytLive("UCrj5BGAhtWxDfqbza9T9hqA"),page:"https://www.alarabiya.net/live"},
 {n:"Al Arabiya",direct:"https://live.alarabiya.net/alarabiapublish/alarabiya.smil/playlist.m3u8",yt:ytLive("UCahpxixMCwoANAftn6IxkTg"),page:"https://www.alarabiya.net/live"},
 {n:"Sky News Arabia",direct:"https://stream.skynewsarabia.com/hls/sna.m3u8",yt:ytLive("UCIJXOvggjKtCagMfxvcCzAA"),page:"https://www.skynewsarabia.com/live"},
 {n:"France 24 English",yt:ytLive("UCQfwfsi5VrQ8yKZ-UWmAEFg"),page:"https://www.france24.com/en/live"},
 {n:"France 24 Arabic",yt:ytLive("UCdTyuXgmJkG_O8_75eqej-w"),page:"https://www.france24.com/ar/live"},
 {n:"DW News",direct:"https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8",yt:ytLive("UCknLrEdhRCp1aegoMqRaCZg"),page:"https://www.dw.com/en/live-tv/channel-english"},
 {n:"Euronews",direct:"https://cdn-euronews.akamaized.net/live/eds/euronews-en/25002/index.m3u8",yt:ytLive("UCSrZ3UV4jOidv8ppoVuvW9Q"),page:"https://www.euronews.com/live"},
 {n:"TRT World",direct:"https://tv-trtworld.medya.trt.com.tr/master.m3u8",yt:ytLive("UC7fWeaHhqgM4Ry-RMpM2YYw"),page:"https://www.trtworld.com/live"},
 {n:"DW Arabic",direct:"https://dwamdstream103.akamaized.net/hls/live/2015526/dwstream103/index.m3u8",yt:ytLive("UC30ditU5JI16o5NbFsHde_Q"),page:"https://www.dw.com/ar/live-tv/channel-arabic"}
];

/* ---------- Coptic / Christian satellite channels: direct HLS only, verified playing ---------- */
var TVX=[
 {n:"CTV · القبطية", direct:"https://ctv.icopts.app/CTV/index.fmp4.m3u8", page:"https://coptic.tv/"},
 {n:"أغابي", direct:"https://5b622f07944df.streamlock.net/aghapy.tv/aghapy.smil/playlist.m3u8", page:"https://aghapy.tv/"},
 {n:"كوجي", direct:"https://5d658d7e9f562.streamlock.net/koogi.tv/koogi.smil/playlist.m3u8", page:"https://koogi.tv/"},
 {n:"الحرية", direct:"https://m3.livecdn.io/alhorreya.tv/alhorreya.smil/playlist.m3u8", page:"https://alhorreya.tv/live"},
 {n:"نورسات", direct:"https://live.kwikmotion.com/nour4satlive/livestream/playlist.m3u8", page:"https://noursat.tv/"},
 {n:"تيلي لوميار", direct:"https://live.kwikmotion.com/nour8satlive/livestream/playlist.m3u8", page:"https://telelumiere.com/"},
 {n:"نور القداس", direct:"https://live.kwikmotion.com/nour1satlive/livestream/playlist.m3u8", page:"https://noursat.tv/"},
 {n:"الحياة", direct:"https://cdn3.wowza.com/5/OE5HREpIcEkySlNT/alhayat-live/ngrp:livestream_all/playlist.m3u8", page:"https://alhayat.tv/"},
 {n:"سريويو سات", direct:"https://stream-hls.castr.net/66c326077b2f5e54001a1b38/live_e7ebb6206aa411efb410076c4d9f632e/index.m3u8", page:"https://suryoyosat.com/live"},
 {n:"الفادي", direct:"https://m3.livecdn.io/alfadytv.tv/alfadytv.smil/playlist.m3u8", page:"https://alfadytv.tv/"},
 {n:"CYC · الشباب القبطي", direct:"https://nightwave-live.emanoera2-3b7.workers.dev/hls?u=http%3A%2F%2Fmedia3.smc-host.com%3A1935%2Fcycnow.com%2Fsmil%3Acyc.smil%2Fplaylist.m3u8", page:"https://cycnow.com/"},
 {n:"الكرمة", direct:"https://m1.livecdn.io/alkarmatv.com/alkarmaME1.smil/playlist.m3u8", page:"https://en.alkarmatv.com/live?ch=me"},
 {n:"الكرمة تلمذة", direct:"https://m1.livecdn.io/alkarmatv.com/alkarmaME2.smil/playlist.m3u8", page:"https://en.alkarmatv.com/live?ch=tl"},
 {n:"الكرمة أمريكا الشمالية", direct:"https://m1.livecdn.io/alkarmatv.com/alkarmaNA1.smil/playlist.m3u8", page:"https://en.alkarmatv.com/live?ch=na"},
 {n:"الكرمة عيلة", direct:"https://m1.livecdn.io/alkarmatv.com/alkarmaNA2.smil/playlist.m3u8", page:"https://en.alkarmatv.com/live?ch=fm"},
 {n:"الكرمة أستراليا", direct:"https://m1.livecdn.io/alkarmatv.com/alkarmaAU.smil/playlist.m3u8", page:"https://en.alkarmatv.com/live?ch=au"},
 {n:"الكرمة جيل جديد", direct:"https://m1.livecdn.io/alkarmatv.com/alkarmaUS.smil/playlist.m3u8", page:"https://en.alkarmatv.com/live?ch=ng"},
 {n:"الكرمة All Nations", direct:"https://m1.livecdn.io/alkarmatv.com/alkallnations.smil/playlist.m3u8", page:"https://en.alkarmatv.com/live?ch=an"},
 {n:"الكرمة تسبيح", direct:"https://m1.livecdn.io/alkarmatv.com/alkarmaPA.smil/playlist.m3u8", page:"https://en.alkarmatv.com/live?ch=pw"},
 {n:"نور كيدز", direct:"https://live.kwikmotion.com/noursatenglive/noursateng/playlist.m3u8", page:"https://www.noursat.tv/watch?ch=nour-kids"},
 {n:"المجد", direct:"https://hugh.cdn.rumble.cloud/live/t34ch9px/live-hls/euu7-upbk/chunklist_i0.m3u8", page:"https://elmajd.tv/live"},
 {n:"الأنبا مقار", direct:"https://ctv.icopts.app/ElmaqarTVHD/index.m3u8", page:"https://coptic.tv/"},
 {n:"سبيستون", direct:"https://live-uae-next.spacetoongo.com/ST_MENA_NEXT/hls/r9p2hjipmw2kl.m3u8", page:"https://spacetoon.com/ar/tv-programs-new"},
 {n:"المعجزة", fjs:1, direct:"https://live.miracleonline.org/hls/miracle1.m3u8", page:"https://miracleonline.org/live/"}
];
var TVALL=TV.concat(TVX), TVX_START=TV.length;

var JER=[
 {n:"Western Wall: prayer hall",direct:"https://cdn1.cast-tv.com/23595/Live_Kotel1_ABR/playlist.m3u8",src:"https://wm.cast-tv.com/player;clid=23595;movId=djkmfc",page:"https://thekotel.org/en/western-wall/western-wall-cameras"},
 {n:"Western Wall: the Wall",direct:"https://cdn2.cast-tv.com/23595/Live_Kotel2_ABR/playlist.m3u8",src:"https://wm.cast-tv.com/player;clid=23595;movId=djkmfd",page:"https://thekotel.org/en/western-wall/western-wall-cameras"},
 {n:"Western Wall: plaza",direct:"https://cdn2.cast-tv.com/23595/Live_Kotel3_ABR/playlist.m3u8",src:"https://wm.cast-tv.com/player;clid=23595;movId=djkmgg",page:"https://thekotel.org/en/western-wall/western-wall-cameras"},
 {n:"Western Wall & Dome of the Rock",yt:ytVid("AKGqd20ik_A"),page:"https://www.youtube.com/watch?v=AKGqd20ik_A",tag:"YT"},
 {n:"Western Wall: EarthCam",yt:ytVid("LAo1ww3zkkQ"),page:"https://www.youtube.com/watch?v=LAo1ww3zkkQ",tag:"YT"},
 {n:"Old City (Daystar)",yt:ytVid("3CGGTwSf9Q4"),page:"https://www.youtube.com/watch?v=3CGGTwSf9Q4",tag:"YT"}
];
function mkBar(sel,list,fn){
  var b=$(sel);b.innerHTML="";
  list.forEach(function(c,i){
    var e=document.createElement("button");e.className="chip";e.textContent=c.n;
    e.onclick=function(){fn(i)};b.appendChild(e);
  });
}
var tvMode="direct",tvPref=null,curTV=0;
function hlsPlay(box,url,onFail,forceJs){
  if(window.__hls){try{window.__hls.destroy()}catch(e){}window.__hls=null}
  box.innerHTML='<video id="vw" muted playsinline autoplay controls></video>';
  var v=box.querySelector("#vw");
  if(!forceJs&&v.canPlayType("application/vnd.apple.mpegurl")){v.src=url;v.play().catch(function(){});return}
  if(window.Hls&&window.Hls.isSupported()){
    var h=new window.Hls({enableWorker:true,lowLatencyMode:false});window.__hls=h;
    h.on(window.Hls.Events.MANIFEST_PARSED,function(){v.play().catch(function(){})});
    h.on(window.Hls.Events.ERROR,function(_e,d){if(d&&d.fatal){if(onFail){onFail();return}box.innerHTML='<div class="errbox">This direct stream is not reachable right now. Switch to YouTube above.</div>'}});
    h.loadSource(url);h.attachMedia(v);return;
  }
  if(onFail){onFail();return}
  box.innerHTML='<div class="errbox">This browser cannot play the direct stream. Switch to YouTube above.</div>';
}
function ytPlay(box,src){
  if(window.__hls){try{window.__hls.destroy()}catch(e){}window.__hls=null}
  box.innerHTML='<iframe src="'+esc(src)+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
}
function playTV(i,mode){
  var c=TVALL[i];curTV=i;
  if(mode)tvPref=mode;
  tvMode=(tvPref==="yt"&&c.direct)?"yt":(c.direct?"direct":"yt");
  var box=$("#tvframe");
  if(tvMode==="yt")ytPlay(box,c.yt);else hlsPlay(box,c.direct,null,c.fjs);
  $("#tvname").innerHTML="<b>"+esc(c.n)+"</b>";
  $("#tvlink").href=c.page;
  $("#tvbar").querySelectorAll(".chip").forEach(function(x,k){x.classList.toggle("on",+x.dataset.i===i)});
  document.querySelectorAll("#tvswitch button").forEach(function(b){b.classList.toggle("on",b.dataset.m===tvMode)});
  document.querySelector("#tvswitch button[data-m=direct]").style.display=c.direct?"":"none";
  var yb=document.querySelector("#tvswitch button[data-m=yt]");if(yb)yb.style.display=c.yt?"":"none";
}
function playJer(i){
  var c=JER[i],box=$("#jerframe");
  var src=c.src||c.yt;
  var frame=function(){if(window.__hls){try{window.__hls.destroy()}catch(e){}window.__hls=null}box.innerHTML='<iframe src="'+esc(src)+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>'};
  if(c.direct)hlsPlay(box,c.direct,frame);else frame();
  $("#jername").innerHTML="<b>"+esc(c.n)+"</b>"+(c.tag?" <span style='color:var(--mg);font-size:11px'>"+c.tag+"</span>":"");
  $("#jerlink").href=c.page;
  $("#jerbar").querySelectorAll(".chip").forEach(function(x,k){x.classList.toggle("on",k===i)});
}
function buildTVBar(){
  var b=$("#tvbar");b.innerHTML="";
  TVALL.forEach(function(c,i){
    if(i===TVX_START){var s=document.createElement("span");s.className="tvgrp";s.textContent="قنوات مباشرة";b.appendChild(s);}
    var e=document.createElement("button");e.className="chip";e.dataset.i=i;e.textContent=c.n;
    e.onclick=function(){playTV(i)};b.appendChild(e);
  });
}
buildTVBar();mkBar("#jerbar",JER,playJer);
document.querySelectorAll("#tvswitch button").forEach(function(b){b.onclick=function(){playTV(curTV,b.dataset.m)}});

