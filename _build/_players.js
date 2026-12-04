/* ---------- players ---------- */
var YT="https://www.youtube.com/embed/";
function ytLive(ch){return YT+"live_stream?channel="+ch+"&autoplay=1&mute=1&playsinline=1"}
function ytVid(id){return YT+id+"?autoplay=1&mute=1&playsinline=1"}
var TV=[
 {n:"Al Jazeera English",direct:"https://live-hls-apps-aje-v3-fa.getaj.net/AJE/index.m3u8",yt:ytLive("UCNye-wNBqNL5ZzHSJj3l8Bg"),page:"https://www.aljazeera.com/live"},
 {n:"Al Jazeera Arabic",direct:"https://live-hls-web-aja.getaj.net/AJA/index.m3u8",yt:ytVid("bNyUyrR0PHo"),page:"https://www.aljazeera.net/live"},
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
function hlsPlay(box,url,onFail){
  if(window.__hls){try{window.__hls.destroy()}catch(e){}window.__hls=null}
  box.innerHTML='<video id="vw" muted playsinline autoplay controls></video>';
  var v=box.querySelector("#vw");
  if(v.canPlayType("application/vnd.apple.mpegurl")){v.src=url;v.play().catch(function(){});return}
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
  var c=TV[i];curTV=i;
  if(mode)tvPref=mode;
  tvMode=(tvPref==="yt"&&c.direct)?"yt":(c.direct?"direct":"yt");
  var box=$("#tvframe");
  if(tvMode==="yt")ytPlay(box,c.yt);else hlsPlay(box,c.direct);
  $("#tvname").innerHTML="<b>"+esc(c.n)+"</b>";
  $("#tvlink").href=c.page;
  $("#tvbar").querySelectorAll(".chip").forEach(function(x,k){x.classList.toggle("on",k===i)});
  document.querySelectorAll("#tvswitch button").forEach(function(b){b.classList.toggle("on",b.dataset.m===tvMode)});
  document.querySelector("#tvswitch button[data-m=direct]").style.display=c.direct?"":"none";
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
mkBar("#tvbar",TV,playTV);mkBar("#jerbar",JER,playJer);
document.querySelectorAll("#tvswitch button").forEach(function(b){b.onclick=function(){playTV(curTV,b.dataset.m)}});

