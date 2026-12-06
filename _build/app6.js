/* ---------- in-page preview ---------- */
var curKey=null;
function openPreview(key){
  var i=items[key];if(!i)return;
  curKey=key;
  var N=names();
  $("#pv").classList.add("on");
  $("#pv").innerHTML='<div class="pvh"><span>'+esc(N[i.src]||i.src)+'</span>'+
    '<span style="color:var(--dim2)">'+esc(i.tier||"")+' · '+ago(i.ts)+' · '+esc(i.cat)+'</span>'+
    '<button id="pvx" aria-label="close">✕</button></div>'+
    '<div class="pvb"><div class="pvt" dir="auto">'+esc(i.title)+'</div>'+
    (i.desc?'<div class="pvd" dir="auto">'+esc(i.desc)+'</div>':'<div class="pvd" style="color:var(--dim2)">'+T("pv.nosum")+'</div>')+
    (i.geo?'<div class="pvm">'+esc(i.geo.en)+' · '+esc(i.geo.ar)+'</div>':'')+
    '<a class="pva" href="'+esc(i.link)+'" target="_blank" rel="noopener">'+T("pv.open")+esc((N[i.src]||i.src).toUpperCase())+' ↗</a>'+
    '<div class="pvn">'+T("pv.note")+'</div></div>';
  $("#pvx").onclick=closePreview;
}
function closePreview(){$("#pv").classList.remove("on");curKey=null}
document.addEventListener("keydown",function(e){if(e.key==="Escape")closePreview()});

/* ---------- weather (Alexandria) ---------- */
var WX={80:"rain showers",81:"rain showers",82:"heavy showers",61:"light rain",63:"rain",65:"heavy rain",51:"drizzle",53:"drizzle",55:"drizzle",95:"thunderstorm",96:"thunderstorm",99:"thunderstorm",0:"clear",1:"mostly clear",2:"partly cloudy",3:"overcast",45:"fog",48:"fog",71:"light snow",73:"snow",75:"heavy snow"};
var WXA={0:"صافي",1:"صافي أغلب الوقت",2:"غيوم متقطعة",3:"غائم",45:"شبورة",48:"شبورة",51:"رش خفيف",53:"رش خفيف",55:"رش خفيف",61:"مطر خفيف",63:"مطر",65:"مطر غزير",71:"تلج خفيف",73:"تلج",75:"تلج غزير",80:"زخات مطر",81:"زخات مطر",82:"زخات غزيرة",95:"عاصفة رعدية",96:"عاصفة رعدية",99:"عاصفة رعدية"};
var WXIC={0:"☀️",1:"🌤️",2:"⛅",3:"☁️",45:"🌫️",48:"🌫️",51:"🌦️",53:"🌦️",55:"🌦️",61:"🌧️",63:"🌧️",65:"🌧️",71:"❄️",73:"❄️",75:"❄️",80:"🌦️",81:"🌧️",82:"⛈️",95:"⛈️",96:"⛈️",99:"⛈️"};
function wname(c){var ar=NW_LANG==="en"?WX[c]:WXA[c];return ar||(NW_LANG==="en"?"code "+c:"كود "+c)}
function wic(c){return WXIC[c]||"🌡️"}
function wday(dt){
  try{ return new Intl.DateTimeFormat(NW_LANG==="en"?"en-GB":"ar-EG",{weekday:"short"}).format(dt); }
  catch(e){ return ["SUN","MON","TUE","WED","THU","FRI","SAT"][dt.getDay()]; }
}
var wxErr=false,wxOk=0,wxLast=null;
function renderWeather(){
  var el=document.getElementById("weather"); if(!el) return;
  if(!wxLast){ el.innerHTML='<div class="wxh">'+T("wx.city")+'</div><div class="wxs">'+T("wx.unavail")+'</div>'; return; }
  var c=wxLast.current||{},d=wxLast.daily||{};
  var rows=(d.time||[]).map(function(t,k){
    var dt=new Date(t+"T12:00:00");
    return '<div class="wxr"><span class="d">'+wday(dt)+'</span><span class="c">'+wname(d.weather_code[k])+'</span><span class="t">'+Math.round(d.temperature_2m_min[k])+'° / '+Math.round(d.temperature_2m_max[k])+'°</span></div>';
  }).join("");
  el.innerHTML='<div class="wxh">'+T("wx.city")+' <span>'+esc(c.temperature_2m)+'°C '+wic(c.weather_code)+' '+esc(wname(c.weather_code))+'</span></div>'+
    '<div class="wxs">'+T("wx.feels")+' '+esc(c.apparent_temperature)+'° · '+T("wx.hum")+' '+esc(c.relative_humidity_2m)+'% · '+T("wx.wind")+' '+esc(c.wind_speed_10m)+' km/h</div>'+rows+
    '<div class="wxn">Open-Meteo, live</div>';
}
function loadWeather(){
  var u="https://api.open-meteo.com/v1/forecast?latitude=31.2001&longitude=29.9187&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Africa%2FCairo&forecast_days=3";
  return fetch(u,{signal:timeout(12000)}).then(function(r){return r.json()}).then(function(j){
    var c=j.current||{},d=j.daily||{};if(c.temperature_2m==null)throw new Error("wx");wxErr=false;wxOk=(d.time||[]).length+1;wxLast=j;renderWeather();
  }).catch(function(){wxErr=true;wxLast=null;renderWeather()});
}
window.renderWeather=renderWeather;

/* ---------- markets ---------- */
function num(n,d){if(n==null||isNaN(n))return "-";return Number(n).toLocaleString("en-US",{minimumFractionDigits:d||0,maximumFractionDigits:d||0})}
function mcard(k,v,c,cls){return '<div class="mkt"><div class="k">'+esc(k)+'</div><div class="v">'+esc(v)+'</div>'+(c?'<div class="c '+(cls||"flat")+'">'+esc(c)+'</div>':'')+'</div>'}
var mktRes=null,mktLast=null;
function renderMarkets(){
  var res=mktLast||[],cg=res[0],au=res[1],ag=res[2],fx=res[3],out=[];
  if(cg&&cg.bitcoin)out.push(mcard("BTC","$"+num(cg.bitcoin.usd,0),(cg.bitcoin.usd_24h_change>=0?"+":"")+num(cg.bitcoin.usd_24h_change,1)+"% 24h",cg.bitcoin.usd_24h_change>=0?"up":"down"));
  if(cg&&cg.ethereum)out.push(mcard("ETH","$"+num(cg.ethereum.usd,0),(cg.ethereum.usd_24h_change>=0?"+":"")+num(cg.ethereum.usd_24h_change,1)+"% 24h",cg.ethereum.usd_24h_change>=0?"up":"down"));
  if(au&&au.price)out.push(mcard(T("mk.gold"),"$"+num(au.price,0),T("mk.spot"),"flat"));
  if(ag&&ag.price)out.push(mcard(T("mk.silver"),"$"+num(ag.price,2),T("mk.spot"),"flat"));
  if(fx&&fx.rates){
    [["EGP","USD / EGP"],["EUR","EUR / USD"],["GBP","GBP / USD"],["JPY","USD / JPY"],["TRY","USD / TRY"],["AED","USD / AED"]].forEach(function(p){
      var r=fx.rates[p[0]];if(!r)return;
      var v=(p[0]==="EUR"||p[0]==="GBP")?num(1/r,4):num(r,2);
      out.push(mcard(p[1],v,"","flat"));
    });
  }
  var el=document.getElementById("mkts"); if(el) el.innerHTML=out.join("")||'<div class="mkt"><div class="k">MARKETS</div><div class="v">-</div></div>';
  var missing=[];if(!cg)missing.push(T("mk.miss.crypto"));if(!au)missing.push(T("mk.miss.metals"));if(!fx)missing.push(T("mk.miss.fx"));
  var nt=document.getElementById("mktnote");
  if(nt) nt.textContent=missing.length?(T("mk.missing")+missing.join(", ")+"."):T("mk.note");
}
function loadMarkets(){
  return Promise.all([
    fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true",{signal:timeout(12000)}).then(function(r){return r.json()}).catch(function(){return null}),
    fetch("https://api.gold-api.com/price/XAU",{signal:timeout(12000)}).then(function(r){return r.json()}).catch(function(){return null}),
    fetch("https://api.gold-api.com/price/XAG",{signal:timeout(12000)}).then(function(r){return r.json()}).catch(function(){return null}),
    fetch("https://open.er-api.com/v6/latest/USD",{signal:timeout(12000)}).then(function(r){return r.json()}).catch(function(){return null})
  ]).then(function(res){
    var cg=res[0],au=res[1],ag=res[2],fx=res[3];
    mktLast=res;
    mktRes={crypto:!!(cg&&cg.bitcoin),metals:!!(au&&au.price)&&!!(ag&&ag.price),fx:!!(fx&&fx.rates),n:0};
    renderMarkets();
    var el=document.getElementById("mkts"); if(el) mktRes.n=el.children.length;
  });
}
window.renderMarkets=renderMarkets;
