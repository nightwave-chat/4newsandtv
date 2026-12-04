/* ---------- classification ---------- */
var CATS=[["conflict","CONFLICT"],["politics","POLITICS"],["economy","ECONOMY"],["energy","ENERGY"],["technology","TECH"],["sports","SPORT"],["culture","CULTURE"]];
var KW={
 conflict:["war","strike","strikes","attack","attacks","killed","kill","missile","drone","ceasefire","troops","military","offensive","bomb","hostage","militant","clash","clashes","shelling","airstrike","gunmen","insurgent","massacre","fighting","wounded","raid","idf","hezbollah","houthi","hamas","isis","taliban","حرب","هجوم","هجمات","قتل","مقتل","غارة","غارات","صاروخ","صواريخ","مسيرة","مسيّرة","هدنة","جيش","قوات","تفجير","اشتباك","اشتباكات","معارك","جرحى","أسرى","رهائن","عدوان","قصف"],
 politics:["election","elections","parliament","president","prime minister","minister","government","party","vote","votes","summit","diplomat","diplomacy","sanctions","cabinet","coup","talks","resign","treaty","referendum","coalition","انتخابات","البرلمان","الرئيس","رئيس الوزراء","وزير","الحكومة","حزب","تصويت","قمة","دبلوماسي","عقوبات","استقالة","محادثات","تحالف","مجلس النواب"],
 economy:["inflation","economy","economic","gdp","stocks","shares","market","markets","currency","trade","tariff","tariffs","bank","debt","budget","prices","unemployment","imf","growth","recession","investors","billion","اقتصاد","التضخم","الأسهم","البورصة","العملة","التجارة","الرسوم","البنك","الديون","الموازنة","الأسعار","النمو","مليار","استثمار","الدولار"],
 energy:["oil","gas","opec","pipeline","refinery","electricity","power plant","nuclear","renewable","solar","energy","fuel","lng","barrel","نفط","النفط","غاز","الغاز","أوبك","أنابيب","مصفاة","الكهرباء","الطاقة","النووي","الشمسية","وقود","برميل"],
 technology:["ai","artificial intelligence","tech","technology","chip","chips","semiconductor","cyber","software","google","apple","microsoft","openai","nvidia","meta","hack","hacked","data breach","satellite","robot","الذكاء الاصطناعي","تكنولوجيا","التقنية","رقائق","سيبراني","اختراق","جوجل","أبل","مايكروسوفت","بيانات","أقمار"],
 sports:["football","soccer","goal","goals","match","league","cup","coach","striker","transfer","premier league","champions league","world cup","afcon","olympic","tennis","basketball","nba","fifa","uefa","مباراة","مباريات","الدوري","كأس","هدف","أهداف","مدرب","لاعب","لاعبين","المنتخب","الأهلي","الزمالك","صلاح","كرة القدم","دوري أبطال","أولمبياد","مونديال","انتقالات","التعادل","الفوز"],
 culture:["book","books","novel","poet","poetry","literature","culture","cultural","museum","film festival","theatre","theater","author","writer","أدب","الأدب","رواية","روايات","شاعر","شعر","ثقافة","الثقافة","مهرجان","معرض الكتاب","كاتب","كتاب","مسرح","سينما","متحف"]
};
var DIS=["earthquake","quake","flood","floods","storm","hurricane","typhoon","wildfire","famine","drought","tsunami","landslide","eruption","زلزال","زلازل","فيضان","فيضانات","عاصفة","إعصار","حريق","مجاعة","جفاف","تسونامي","انهيار","بركان"];
var ME=["gaza","israel","palestine","lebanon","syria","iran","iraq","saudi","yemen","houthi","egypt","jordan","qatar","emirates","uae","kuwait","bahrain","oman","turkey","türkiye","hezbollah","west bank","jerusalem","tehran","beirut","damascus","cairo","riyadh","sanaa","amman","doha","غزة","إسرائيل","اسرائيل","فلسطين","لبنان","سوريا","إيران","ايران","العراق","السعودية","اليمن","الحوثي","مصر","الأردن","قطر","الإمارات","الكويت","البحرين","عُمان","عمان","تركيا","حزب الله","الضفة","القدس","طهران","بيروت","دمشق","القاهرة","الرياض","صنعاء","الدوحة"];
function txt(i){return (i.title+" "+(i.desc||"")).toLowerCase()}
var STRONG=["war","missile","airstrike","air strike","drone","killed","shelling","offensive","troops","militant","ceasefire","bomb","hostage","massacre","gunmen","insurgent","idf","hezbollah","houthi","hamas","isis","taliban","clashes","fighting","wounded","raid","حرب","صاروخ","غارة","غارات","قصف","مقتل","قتل","اشتباكات","معارك","تفجير","مسيّرة","هدنة","رهائن","أسرى","عدوان"];
function hits(t,list){return list.reduce(function(a,k){return a+(t.indexOf(k)>=0?1:0)},0)}
function classify(i){
  var t=txt(i);
  var cf=hits(t,KW.conflict),strong=hits(t,STRONG);
  if(strong>=1||cf>=2)return "conflict";
  var best="politics",bestN=0;
  CATS.forEach(function(c){
    if(c[0]==="conflict")return;
    var n=hits(t,KW[c[0]]);
    if(n>bestN){bestN=n;best=c[0]}
  });
  return best;
}
function isME(i){var t=txt(i);return ME.some(function(k){return t.indexOf(k)>=0})}
function isDisaster(i){var t=txt(i);return DIS.some(function(k){return t.indexOf(k)>=0})}

/* ---------- geo ---------- */
/* [en, ar, lat, lon, svg title, region, keywords] */
var GEO=[
 ["Egypt","مصر",26.8,30.8,"Egypt","me",["egypt","cairo","suez","sinai","alexandria","القاهرة","مصر","السويس","سيناء","الإسكندرية"]],
 ["Israel","إسرائيل",31.4,35.0,"Israel","me",["israel","tel aviv","jerusalem","idf","إسرائيل","اسرائيل","تل أبيب","القدس"]],
 ["Palestine","فلسطين",31.9,35.2,"Palestine","me",["gaza","west bank","palestinian","rafah","فلسطين","غزة","الضفة","رفح"]],
 ["Lebanon","لبنان",33.9,35.9,"Lebanon","me",["lebanon","beirut","لبنان","بيروت"]],
 ["Syria","سوريا",34.8,38.9,"Syria","me",["syria","damascus","aleppo","سوريا","دمشق","حلب"]],
 ["Iran","إيران",32.4,53.7,"Iran","me",["iran","tehran","hormuz","إيران","ايران","طهران","هرمز"]],
 ["Iraq","العراق",33.2,43.7,"Iraq","me",["iraq","baghdad","mosul","العراق","بغداد","الموصل"]],
 ["Saudi Arabia","السعودية",23.9,45.1,"Saudi Arabia","me",["saudi","riyadh","jeddah","السعودية","الرياض","جدة"]],
 ["UAE","الإمارات",24.3,54.4,"United Arab Emirates","me",["emirates","dubai","abu dhabi","الإمارات","دبي","أبوظبي"]],
 ["Qatar","قطر",25.3,51.2,"Qatar","me",["qatar","doha","قطر","الدوحة"]],
 ["Kuwait","الكويت",29.3,47.5,"Kuwait","me",["kuwait","الكويت"]],
 ["Oman","عُمان",21.0,57.0,"Oman","me",["oman","muscat","عُمان","مسقط"]],
 ["Bahrain","البحرين",26.0,50.5,"Bahrain","me",["bahrain","البحرين"]],
 ["Turkey","تركيا",39.0,35.2,"Turkey","me",["turkey","türkiye","turkiye","ankara","istanbul","تركيا","أنقرة","إسطنبول"]],
 ["Yemen","اليمن",15.6,48.0,"Yemen","me",["yemen","sanaa","houthi","اليمن","صنعاء","الحوثي"]],
 ["Jordan","الأردن",31.3,36.5,"Jordan","me",["jordan","amman","الأردن","عمّان"]],
 ["Russia","روسيا",61.5,90,"Russia","eu",["russia","moscow","kremlin","putin","روسيا","موسكو","الكرملين","بوتين"]],
 ["Ukraine","أوكرانيا",48.4,31.2,"Ukraine","eu",["ukraine","kyiv","kiev","zelensky","أوكرانيا","كييف","زيلينسكي"]],
 ["Britain","بريطانيا",54.0,-2.9,"United Kingdom","eu",["britain","uk","london","westminster","بريطانيا","لندن"]],
 ["France","فرنسا",46.6,2.4,"France","eu",["france","paris","macron","فرنسا","باريس","ماكرون"]],
 ["Germany","ألمانيا",51.2,10.4,"Germany","eu",["germany","berlin","ألمانيا","برلين"]],
 ["Italy","إيطاليا",41.9,12.6,"Italy","eu",["italy","rome","milan","إيطاليا","روما","ميلانو"]],
 ["Spain","إسبانيا",40.5,-3.7,"Spain","eu",["spain","madrid","إسبانيا","مدريد"]],
 ["Greece","اليونان",39.0,22.0,"Greece","eu",["greece","athens","اليونان","أثينا"]],
 ["Poland","بولندا",51.9,19.1,"Poland","eu",["poland","warsaw","بولندا","وارسو"]],
 ["Netherlands","هولندا",52.1,5.3,"Netherlands","eu",["netherlands","amsterdam","هولندا","أمستردام"]],
 ["Romania","رومانيا",45.9,25.0,"Romania","eu",["romania","bucharest","رومانيا"]],
 ["United States","أمريكا",39.8,-98.6,"United States of America","us",["united states","u.s.","washington","trump","white house","أمريكا","واشنطن","ترامب","البيت الأبيض"]],
 ["China","الصين",35.9,104.2,"China","as",["china","beijing","shanghai","الصين","بكين","شنغهاي"]],
 ["India","الهند",21.0,78.0,"India","as",["india","delhi","mumbai","الهند","دلهي","مومباي"]],
 ["Pakistan","باكستان",30.4,69.3,"Pakistan","as",["pakistan","islamabad","باكستان","إسلام آباد"]],
 ["Afghanistan","أفغانستان",33.9,67.7,"Afghanistan","as",["afghanistan","kabul","أفغانستان","كابل"]],
 ["Japan","اليابان",36.2,138.3,"Japan","as",["japan","tokyo","اليابان","طوكيو"]],
 ["South Korea","كوريا الجنوبية",35.9,127.8,"South Korea","as",["south korea","seoul","كوريا"]],
 ["North Korea","كوريا الشمالية",40.3,127.5,"North Korea","as",["north korea","pyongyang","كوريا الشمالية"]],
 ["Bangladesh","بنغلاديش",23.7,90.4,"Bangladesh","as",["bangladesh","dhaka","بنغلاديش"]],
 ["Indonesia","إندونيسيا",-0.8,113.9,"Indonesia","as",["indonesia","jakarta","إندونيسيا"]],
 ["Sudan","السودان",15.6,32.5,"Sudan","af",["sudan","khartoum","darfur","السودان","الخرطوم","دارفور"]],
 ["South Sudan","جنوب السودان",7.3,30.3,"South Sudan","af",["south sudan","juba","جنوب السودان"]],
 ["Libya","ليبيا",26.3,17.2,"Libya","af",["libya","tripoli","benghazi","ليبيا","طرابلس","بنغازي"]],
 ["Morocco","المغرب",31.8,-7.1,"Morocco","af",["morocco","rabat","المغرب","الرباط"]],
 ["Algeria","الجزائر",28.0,1.7,"Algeria","af",["algeria","algiers","الجزائر"]],
 ["Tunisia","تونس",33.9,9.5,"Tunisia","af",["tunisia","tunis","تونس"]],
 ["Nigeria","نيجيريا",9.1,8.7,"Nigeria","af",["nigeria","lagos","abuja","نيجيريا","لاغوس"]],
 ["South Africa","جنوب أفريقيا",-30.6,22.9,"South Africa","af",["south africa","johannesburg","جنوب أفريقيا"]],
 ["Kenya","كينيا",-0.0,37.9,"Kenya","af",["kenya","nairobi","كينيا","نيروبي"]],
 ["Ethiopia","إثيوبيا",9.1,40.5,"Ethiopia","af",["ethiopia","addis","إثيوبيا","أديس"]],
 ["Brazil","البرازيل",-14.2,-51.9,"Brazil","am",["brazil","brasilia","البرازيل"]],
 ["Mexico","المكسيك",23.6,-102.6,"Mexico","am",["mexico","المكسيك"]],
 ["Canada","كندا",56.1,-106.3,"Canada","am",["canada","ottawa","كندا"]],
 ["Venezuela","فنزويلا",6.4,-66.6,"Venezuela","am",["venezuela","كاراكاس","فنزويلا"]],
 ["Argentina","الأرجنتين",-38.4,-63.6,"Argentina","am",["argentina","buenos aires","الأرجنتين"]],
 ["Australia","أستراليا",-25.3,133.8,"Australia","oc",["australia","canberra","أستراليا"]],
 ["Norway","النرويج",61.0,9.0,"Norway","eu",["norway","oslo","النرويج","أوسلو"]],
 ["Sweden","السويد",62.0,15.0,"Sweden","eu",["sweden","stockholm","السويد","ستوكهولم"]],
 ["Denmark","الدنمارك",56.0,10.0,"Denmark","eu",["denmark","copenhagen","الدنمارك"]],
 ["Belgium","بلجيكا",50.6,4.7,"Belgium","eu",["belgium","brussels","nato","بلجيكا","بروكسل"]],
 ["Switzerland","سويسرا",46.8,8.2,"Switzerland","eu",["switzerland","geneva","zurich","سويسرا","جنيف"]],
 ["Austria","النمسا",47.6,14.1,"Austria","eu",["austria","vienna","النمسا","فيينا"]],
 ["Ireland","أيرلندا",53.2,-8.0,"Ireland","eu",["ireland","dublin","أيرلندا"]],
 ["Czechia","التشيك",49.8,15.5,"Czechia","eu",["czech","prague","التشيك"]],
 ["Hungary","المجر",47.0,19.5,"Hungary","eu",["hungary","budapest","المجر"]],
 ["Serbia","صربيا",44.0,20.9,"Republic of Serbia","eu",["serbia","belgrade","صربيا"]],
 ["Bulgaria","بلغاريا",42.7,25.5,"Bulgaria","eu",["bulgaria","sofia","بلغاريا"]],
 ["Belarus","بيلاروسيا",53.7,27.9,"Belarus","eu",["belarus","minsk","بيلاروسيا"]],
 ["Kazakhstan","كازاخستان",48.0,66.9,"Kazakhstan","as",["kazakhstan","astana","almaty","كازاخستان"]],
 ["Philippines","الفلبين",12.9,121.8,"Philippines","as",["philippines","manila","الفلبين"]],
 ["Vietnam","فيتنام",14.1,108.3,"Vietnam","as",["vietnam","hanoi","فيتنام"]],
 ["Thailand","تايلاند",15.9,101.0,"Thailand","as",["thailand","bangkok","تايلاند"]],
 ["Myanmar","ميانمار",21.9,95.9,"Myanmar","as",["myanmar","burma","ميانمار"]],
 ["Malaysia","ماليزيا",4.2,102.0,"Malaysia","as",["malaysia","kuala lumpur","ماليزيا"]],
 ["Sri Lanka","سريلانكا",7.6,80.7,"Sri Lanka","as",["sri lanka","colombo","سريلانكا"]],
 ["Nepal","نيبال",28.4,84.1,"Nepal","as",["nepal","kathmandu","نيبال"]],
 ["Azerbaijan","أذربيجان",40.3,47.9,"Azerbaijan","as",["azerbaijan","baku","أذربيجان"]],
 ["Armenia","أرمينيا",40.1,45.0,"Armenia","as",["armenia","yerevan","أرمينيا"]],
 ["Georgia","جورجيا",42.3,43.4,"Georgia","as",["tbilisi","جورجيا"]],
 ["Somalia","الصومال",5.2,46.2,"Somalia","af",["somalia","mogadishu","الصومال"]],
 ["Chad","تشاد",15.5,18.7,"Chad","af",["chad","n'djamena","تشاد"]],
 ["Niger","النيجر",17.6,8.1,"Niger","af",["niger","niamey","النيجر"]],
 ["Mali","مالي",17.6,-4.0,"Mali","af",["mali","bamako","مالي"]],
 ["Tanzania","تنزانيا",-6.4,34.9,"United Republic of Tanzania","af",["tanzania","dar es salaam","تنزانيا"]],
 ["Uganda","أوغندا",1.4,32.3,"Uganda","af",["uganda","kampala","أوغندا"]],
 ["Colombia","كولومبيا",4.6,-74.3,"Colombia","am",["colombia","bogota","كولومبيا"]],
 ["Peru","بيرو",-9.2,-75.0,"Peru","am",["peru","lima","بيرو"]],
 ["Chile","تشيلي",-35.7,-71.5,"Chile","am",["chile","santiago","تشيلي"]],
 ["Bolivia","بوليفيا",-16.3,-63.6,"Bolivia","am",["bolivia","la paz","بوليفيا"]],
 ["Ecuador","الإكوادور",-1.8,-78.2,"Ecuador","am",["ecuador","quito","الإكوادور"]],
 ["Cuba","كوبا",21.5,-77.8,"Cuba","am",["cuba","havana","كوبا"]],
 ["Haiti","هايتي",19.0,-72.3,"Haiti","am",["haiti","port-au-prince","هايتي"]],
 ["Guatemala","غواتيمالا",15.8,-90.2,"Guatemala","am",["guatemala","غواتيمالا"]],
 ["New Zealand","نيوزيلندا",-41.8,172.8,"New Zealand","oc",["new zealand","wellington","auckland","نيوزيلندا"]]
];
var GBY={};GEO.forEach(function(g){GBY[g[0]]=g});
function geoOf(i){
  var t=txt(i);
  for(var k=0;k<GEO.length;k++){
    for(var j=0;j<GEO[k][6].length;j++){
      if(t.indexOf(GEO[k][6][j])>=0)return {en:GEO[k][0],ar:GEO[k][1],lat:GEO[k][2],lon:GEO[k][3],svg:GEO[k][4],reg:GEO[k][5]};
    }
  }
  return null;
}
var REGIONS=[["me","MIDDLE EAST"],["eu","EUROPE"],["us","UNITED STATES"],["as","ASIA"],["af","AFRICA"],["am","AMERICAS"],["oc","OCEANIA"],["ot","OTHER"]];
