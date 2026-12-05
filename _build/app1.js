(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
var $$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function toAr(n){var d=String(Math.round(Number(n)||0));return d.replace(/[0-9]/g,function(c){return "٠١٢٣٤٥٦٧٨٩"[c]})}
function tick(){var d=new Date();$("#clock").textContent=d.toISOString().slice(11,19)+" UTC"}
tick();setInterval(tick,1000);

/* ---------- nav ---------- */
function goTab(t){
  $$("#nav button").forEach(function(x){x.classList.toggle("on",x.dataset.t===t)});
  $$("main section").forEach(function(s){s.classList.remove("on")});
  if(t==="feed"){
    $("#t-mon").classList.add("on");
    if(typeof setSub==="function")setSub("news");
  }else{
    $("#t-"+t).classList.add("on");
  }
}
$$("#nav button").forEach(function(b){b.onclick=function(){goTab(b.dataset.t)}});
/* phones land on the news feed; desktop keeps the three-column map view */
if(window.matchMedia&&window.matchMedia("(max-width:999px)").matches){goTab("feed")}
function setSub(s){
  var g=$("#grid3");if(!g)return;
  g.setAttribute("data-sub",s);
  $$("#subnav button").forEach(function(b){b.classList.toggle("on",b.dataset.s===s)});
}
$$("#subnav button").forEach(function(b){b.onclick=function(){setSub(b.dataset.s)}});

/* ---------- feeds ---------- */
var FEEDS=[
 {id:"aje",name:"Al Jazeera",lang:"en",tier:"broadcaster",grp:"news",url:"https://www.aljazeera.com/xml/rss/all.xml"},
 {id:"bbc",name:"BBC",lang:"en",tier:"broadcaster",grp:"news",url:"https://feeds.bbci.co.uk/news/world/rss.xml"},
 {id:"dw",name:"DW",lang:"en",tier:"broadcaster",grp:"news",url:"https://rss.dw.com/rdf/rss-en-all",direct:true},
 {id:"f24",name:"France 24",lang:"en",tier:"broadcaster",grp:"news",url:"https://www.france24.com/en/rss"},
 {id:"sky",name:"Sky News",lang:"en",tier:"broadcaster",grp:"news",url:"https://feeds.skynews.com/feeds/rss/world.xml"},
 {id:"npr",name:"NPR",lang:"en",tier:"broadcaster",grp:"news",url:"https://feeds.npr.org/1004/rss.xml"},
 {id:"aa",name:"Anadolu",lang:"en",tier:"wire",grp:"news",url:"https://www.aa.com.tr/en/rss/default?cat=world"},
 {id:"irna",name:"IRNA",lang:"en",tier:"wire",grp:"news",url:"https://en.irna.ir/rss"},
 {id:"un",name:"UN News",lang:"en",tier:"specialist",grp:"news",url:"https://news.un.org/feed/subscribe/en/news/all/rss.xml"},
 {id:"guardian",name:"Guardian",lang:"en",tier:"specialist",grp:"news",url:"https://www.theguardian.com/world/rss"},
 {id:"mee",name:"MEE",lang:"en",tier:"specialist",grp:"news",url:"https://www.middleeasteye.net/rss"},
 {id:"ajear",name:"الجزيرة",lang:"ar",tier:"broadcaster",grp:"news",url:"https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9"},
 {id:"bbcar",name:"BBC عربي",lang:"ar",tier:"broadcaster",grp:"news",url:"https://feeds.bbci.co.uk/arabic/rss.xml"},
 {id:"dwar",name:"DW عربية",lang:"ar",tier:"broadcaster",grp:"news",url:"https://rss.dw.com/rdf/rss-ar-all"},
 {id:"f24ar",name:"فرانس 24",lang:"ar",tier:"broadcaster",grp:"news",url:"https://www.france24.com/ar/rss"},
 {id:"skyar",name:"سكاي نيوز عربية",lang:"ar",tier:"broadcaster",grp:"news",url:"https://www.skynewsarabia.com/rss"},
 {id:"bbcsport",name:"BBC Sport",lang:"en",tier:"broadcaster",grp:"sport",url:"https://feeds.bbci.co.uk/sport/rss.xml"},
 {id:"skysport",name:"Sky Sports",lang:"en",tier:"broadcaster",grp:"sport",url:"https://www.skysports.com/rss/12040"},
 {id:"espn",name:"ESPN",lang:"en",tier:"specialist",grp:"sport",url:"https://www.espn.com/espn/rss/news"},
 {id:"rtsport",name:"RT عربية رياضة",lang:"ar",tier:"broadcaster",grp:"sport",url:"https://arabic.rt.com/rss/sport/"},
 {id:"youm7",name:"اليوم السابع",lang:"ar",tier:"specialist",grp:"egy",url:"https://www.youm7.com/rss/SectionRss?SectionID=65"},
 {id:"dostor",name:"الدستور",lang:"ar",tier:"specialist",grp:"egy",url:"https://www.dostor.org/rss"},
 {id:"veto",name:"فيتو",lang:"ar",tier:"specialist",grp:"egy",url:"https://www.vetogate.com/rss"},
 {id:"mada",name:"مدى مصر",lang:"ar",tier:"specialist",grp:"egy",url:"https://www.madamasr.com/feed"},
 {id:"dwcul",name:"DW ثقافة",lang:"ar",tier:"broadcaster",grp:"cul",url:"https://rss.dw.com/rdf/rss-ar-cul"}
];
var items={},seen=null,statusMap={},activeSrc={},langOf={},tierOf={},grpOf={};
FEEDS.forEach(function(f){activeSrc[f.id]=true;langOf[f.id]=f.lang;tierOf[f.id]=f.tier;grpOf[f.id]=f.grp});
var state={cat:"all",me:false,country:null,q:"",win:24*3600*1000,layers:{density:true,quake:true,conflict:true},allChips:false};
var WINS=[["1h",3600e3],["6h",6*3600e3],["24h",24*3600e3],["48h",48*3600e3],["7d",7*86400e3],["الكل",Infinity]];

function timeout(ms){var c=new AbortController();setTimeout(function(){c.abort()},ms);return c.signal}
function strip(h){var d=document.createElement("div");d.innerHTML=h||"";return (d.textContent||"").replace(/\s+/g," ").trim()}
function parseXML(txt,f){
  var x=new DOMParser().parseFromString(txt,"text/xml"),out=[];
  x.querySelectorAll("item").forEach(function(n){
    function g(t){var e=n.getElementsByTagName(t)[0];return e?e.textContent:""}
    var link=(g("link")||g("guid")).trim();
    out.push({src:f.id,title:strip(g("title")),link:link,desc:strip(g("description")).slice(0,400),ts:Date.parse(g("pubDate")||g("dc:date"))||0});
  });
  return out;
}
function viaR2J(f){
  return fetch("https://api.rss2json.com/v1/api.json?count=40&rss_url="+encodeURIComponent(f.url),{signal:timeout(12000)})
   .then(function(r){return r.json()}).then(function(j){
     if(j.status!=="ok"||!j.items||!j.items.length)throw new Error("r2j");
     return j.items.map(function(i){return{src:f.id,title:strip(i.title),link:i.link,desc:strip(i.description).slice(0,400),ts:Date.parse((i.pubDate||"").replace(" ","T")+"Z")||Date.parse(i.pubDate)||0}});
   });
}
function viaProxy(f){
  return fetch("https://api.allorigins.win/raw?url="+encodeURIComponent(f.url),{signal:timeout(14000)})
   .then(function(r){if(!r.ok)throw new Error("ao");return r.text()}).then(function(t){var a=parseXML(t,f);if(!a.length)throw new Error("empty");return a});
}
function viaDirect(f){
  return fetch(f.url,{signal:timeout(12000)}).then(function(r){if(!r.ok)throw new Error("d");return r.text()}).then(function(t){var a=parseXML(t,f);if(!a.length)throw new Error("empty");return a});
}
function loadFeed(f){
  var chain=f.direct?[viaDirect,viaR2J,viaProxy]:[viaR2J,viaProxy,viaDirect];
  return chain.reduce(function(p,fn){return p.catch(function(){return fn(f)})},Promise.reject())
   .then(function(list){
     statusMap[f.id]="ok";
     list.forEach(function(i){
       var k=i.link||i.title;
       if(k&&!items[k]){items[k]=i;i.key=k;i.tier=f.tier;i.grp=f.grp;i.lang=f.lang;i.cat=classify(i);i.geo=geoOf(i);i.conf=i.cat==="conflict";i.dis=isDisaster(i)}
     });
   })
   .catch(function(){statusMap[f.id]="fail"});
}
