/* ---------- section nav: five sections, each with its own sub-tab row ---------- */
(function () {
  var SECTIONS = [
    { k: "news", ar: "أخبار", en: "News", tabs: [
      ["mon", "الرئيسية", "Home"], ["feed", "أخبار عالمية", "World news"], ["pap", "صحف اليوم", "Today's papers"],
      ["adab", "أخبار الأدب", "Literature"], ["tr", "تريند", "Trending"], ["top", "بالبلد", "By country"]] },
    { k: "watch", ar: "مشاهدة", en: "Watch", tabs: [
      ["tv", "تلفزيون", "TV"], ["moon", "القمر", "Moon"], ["jer", "كاميرات القدس", "Jerusalem cams"], ["sp", "مباريات", "Matches"]] },
    { k: "world", ar: "العالم", en: "World", tabs: [
      ["sit", "الوضع العالمي", "Global situation"], ["sec", "أمن سيبراني", "Cyber security"], ["ev", "فعاليات", "Events"]] },
    { k: "lib", ar: "مكتبة", en: "Library", tabs: [
      ["ia", "أرشيف", "Archive"], ["comic", "كوميكس", "Comics"]] },
    { k: "fun", ar: "ترفيه", en: "Fun", tabs: [
      ["music", "موسيقى", "Music"], ["halt", "هل تعلم", "Did you know"]] }
  ];
  var DL_URL = "/nightwave-dl/";
  var curTab = "mon", curSec = "news";
  var lastIn = {};

  function secOf(t) {
    for (var i = 0; i < SECTIONS.length; i++)
      for (var j = 0; j < SECTIONS[i].tabs.length; j++)
        if (SECTIONS[i].tabs[j][0] === t) return SECTIONS[i].k;
    return "news";
  }
  function byKey(k) { for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].k === k) return SECTIONS[i]; return SECTIONS[0]; }

  function showTab(t) {
    document.querySelectorAll("main section").forEach(function (s) { s.classList.remove("on"); });
    if (t === "feed") {
      var m = document.getElementById("t-mon"); if (m) m.classList.add("on");
      if (typeof window.setSub === "function") { try { window.setSub("news"); } catch (e) {} }
    } else {
      var el = document.getElementById("t-" + t); if (el) el.classList.add("on");
    }
    if (t === "music" && window.nwMusicEnsure) { try { window.nwMusicEnsure(); } catch (e) {} }
    try { window.scrollTo(0, 0); } catch (e) {}
  }
  function paint() {
    var nav = document.getElementById("nav");
    if (nav) {
      nav.innerHTML = SECTIONS.map(function (s) {
        return '<button data-sec="' + s.k + '" class="' + (s.k === curSec ? "on" : "") + '">' + esc(nwIsEn() ? s.en : s.ar) + '</button>';
      }).join("");
      nav.querySelectorAll("button").forEach(function (b) {
        b.onclick = function () { openSec(b.getAttribute("data-sec")); };
      });
    }
    var box = document.getElementById("tabs");
    if (box) {
      var s = byKey(curSec);
      box.innerHTML = s.tabs.map(function (t) {
        if (t[0] === "dl") return '<button data-dl="1">' + esc(nwIsEn() ? t[2] : t[1]) + '</button>';
        return '<button data-t="' + t[0] + '" class="' + (t[0] === curTab ? "on" : "") + '">' + esc(nwIsEn() ? t[2] : t[1]) + '</button>';
      }).join("");
      box.querySelectorAll("button[data-t]").forEach(function (b) {
        b.onclick = function () { openTab(b.getAttribute("data-t")); };
      });
      var d = box.querySelector("button[data-dl]");
      if (d) d.onclick = function () { window.location.href = DL_URL; };
    }
  }
  function openTab(t) {
    curTab = t; curSec = secOf(t); lastIn[curSec] = t;
    showTab(t); paint();
  }
  function openSec(k) {
    curSec = k;
    var t = lastIn[k] || byKey(k).tabs[0][0];
    if (t === "dl") t = byKey(k).tabs[0][0];
    curTab = t; lastIn[k] = t;
    showTab(t); paint();
  }
  window.nwPaintNav = paint;
  window.nwCurTab = function () { return curTab; };
  window.nwOpenTab = openTab;
  window.nwOpenSec = openSec;

  var initial = "mon";
  if (window.matchMedia && window.matchMedia("(max-width:999px)").matches) initial = "feed";
  curTab = initial; curSec = secOf(initial); lastIn[curSec] = initial;
  showTab(initial); paint();
})();

/* ---------- comics shelf + in-page reader ---------- */
(function () {
  var CDN = "https://archive.org/download/";
  var SECTIONS = [
    { k: "horror", ar: "رعب وخيال", en: "Horror & sci-fi", items: [
      { id: "tales-from-the-crypt-17", ar: "حكايات من القبو #١٧", en: "Tales from the Crypt #17", y: 1950 },
      { id: "AtomicWar002195212", ar: "الحرب الذرية #٢", en: "Atomic War! #2", y: 1952 },
      { id: "high-heels-in-the-heavens", ar: "كعب عالٍ في السما", en: "High Heels in the Heavens", y: 1955 },
      { id: "CityOfTheLivingDead1952", ar: "مدينة الموتى الأحياء", en: "City of the Living Dead", y: 1952 },
      { id: "strange-terrors-6", ar: "أهوال غريبة #٦", en: "Strange Terrors #6", y: 1953 }
    ] },
    { k: "heroes", ar: "أبطال ومغامرات", en: "Heroes & adventure", items: [
      { id: "ShadowComicsV102", ar: "كوميكس الظل", en: "Shadow Comics", y: 1940 },
      { id: "DickWingateoftheUnitedStatesNavy", ar: "ديك وينجيت #١", en: "Dick Wingate #1", y: 1951 },
      { id: "JudyJoinsTheWAVES", ar: "جودي تنضم للبحرية", en: "Judy Joins the WAVES", y: 1951 },
      { id: "AbbottAndCostelloN21948", ar: "أبوت وكوستيلو #٢", en: "Abbott and Costello #2", y: 1948 },
      { id: "ComicsNovel01AnarchoDictatorOfDeath1947", ar: "أناركو: ديكتاتور الموت", en: "Anarcho, Dictator of Death", y: 1947 },
      { id: "AtomicSpyCases01", ar: "قضايا الجواسيس الذرية #١", en: "Atomic Spy Cases #1", y: 1950 }
    ] },
    { k: "world", ar: "كوميكس عالمية", en: "Comics from the world", items: [
      { id: "TITANESPLANETARIOSN94Agosto1961", ar: "عمالقة الكواكب #٩٤", en: "Titanes Planetarios #94 (Spain)", y: 1961 },
      { id: "LorenzoYPepitaN851957", ar: "لورينزو وبيبِتا #٨٥", en: "Lorenzo y Pepita #85 (Spain)", y: 1957 },
      { id: "LUISCICLONN128Setiembre1956", ar: "لويس سيكلون #١٢٨", en: "Luis Ciclón #128 (Spain)", y: 1956 },
      { id: "rocket-to-the-moon-nn-avon-1951", ar: "صاروخ للقمر", en: "Rocket to the Moon (Avon)", y: 1951 }
    ] },
    { k: "edu", ar: "كتب مصورة", en: "Illustrated books", items: [
      { id: "GeneralElectricCompanyAdventuresInsideTheAtom1948", ar: "مغامرات جوّه الذرة", en: "Adventures Inside the Atom", y: 1948 },
      { id: "CreaturesOfTheAbyss", ar: "مخلوقات الهاوية (كتاب)", en: "Creatures of the Abyss (book)", y: 1961 },
      { id: "woman-from-another-planet-frank-belknap-long", ar: "امرأة من كوكب آخر (كتاب)", en: "Woman From Another Planet (book)", y: 1960 }
    ] }
  ];
  var cur = SECTIONS[0].k;
  var R = { item: null, page: 0, zoom: 1, done: false };

  function L(ar, en) { return (typeof nwIsEn === "function" && nwIsEn()) ? en : ar; }
  function num(n) { return (typeof nwNum === "function") ? nwNum(n) : String(n); }
  function fmtTitle(t) {
    var m = /^(.*?)\s*#\s*([^\s#]+)\s*$/.exec(t || "");
    if (!m) return t;
    return m[1] + ' <bdi dir="ltr">#' + m[2] + "</bdi>";
  }
  function key(id) { return "nwc.cm." + id; }
  function savedPage(id) { try { var v = parseInt(localStorage.getItem(key(id)) || "0", 10); return isNaN(v) || v < 0 ? 0 : v; } catch (e) { return 0; } }
  function savePage(id, p) { try { localStorage.setItem(key(id), String(p)); } catch (e) {} }
  function cover(it) { return "https://archive.org/services/img/" + it.id; }
  function coverFallback(it) { return CDN + it.id + "/page/n0_w400.jpg"; }
  function pageURL(it, p, w) { return CDN + it.id + "/page/n" + p + "_w" + (w || 800) + ".jpg"; }

  function paintSecs() {
    var box = document.getElementById("cmSecs"); if (!box) return;
    box.innerHTML = SECTIONS.map(function (s) {
      return '<button data-k="' + s.k + '" class="' + (s.k === cur ? "on" : "") + '">' + s.ar ? '' : '';
    }).join("");
    box.innerHTML = SECTIONS.map(function (s) {
      var lbl = (typeof nwIsEn === "function" && nwIsEn()) ? s.en : s.ar;
      return '<button data-k="' + s.k + '" class="' + (s.k === cur ? "on" : "") + '">' + lbl + '<b>' + num(s.items.length) + '</b></button>';
    }).join("");
    box.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () { cur = b.getAttribute("data-k"); paintSecs(); paintShelf(); };
    });
  }

  function paintShelf() {
    var box = document.getElementById("cmShelf"); if (!box) return;
    var sec = null;
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].k === cur) sec = SECTIONS[i];
    if (!sec) return;
    box.innerHTML = sec.items.map(function (it) {
      var t = (typeof nwIsEn === "function" && nwIsEn()) ? it.en : it.ar;
      var sp = savedPage(it.id);
      var badge = sp > 0 ? '<span class="pg">' + L("كمّلت " + num(sp + 1) + " صفحة", "page " + (sp + 1)) + '</span>' : '';
      return '<button class="cmcard" data-id="' + it.id + '">' +
        '<span class="cv"><img loading="lazy" src="' + cover(it) + '" alt="" onerror="this.onerror=null;this.src=\'' + coverFallback(it) + '\'"><span class="pg">' + num(it.y) + '</span>' + badge + '</span>' +
        '<span class="tx"><span class="nm">' + fmtTitle(t) + '</span></span></button>';
    }).join("");
    box.querySelectorAll(".cmcard").forEach(function (b) {
      b.onclick = function () { open(find(b.getAttribute("data-id"))); };
    });
  }

  function find(id) {
    for (var i = 0; i < SECTIONS.length; i++)
      for (var j = 0; j < SECTIONS[i].items.length; j++)
        if (SECTIONS[i].items[j].id === id) return SECTIONS[i].items[j];
    return null;
  }

  function open(it) {
    if (!it) return;
    R.item = it; R.page = savedPage(it.id); R.zoom = 1; R.done = false;
    var rd = document.getElementById("cmReader");
    rd.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    document.getElementById("cmTitle").innerHTML = fmtTitle((typeof nwIsEn === "function" && nwIsEn()) ? it.en : it.ar);
    show();
  }

  function close() {
    document.getElementById("cmReader").classList.add("hidden");
    document.body.style.overflow = "";
    if (R.item) savePage(R.item.id, R.page);
    R.item = null;
  }

  function show() {
    if (!R.item) return;
    var img = document.getElementById("cmPage");
    var load = document.getElementById("cmLoad");
    load.classList.remove("hidden");
    img.style.transform = "scale(" + R.zoom + ")";
    img.onload = function () { load.classList.add("hidden"); };
    img.onerror = function () {
      if (img.getAttribute("data-fb") !== "1" && /_w1200/.test(img.src)) { img.setAttribute("data-fb", "1"); img.src = pageURL(R.item, R.page, 800); return; }
      load.classList.add("hidden");
      R.done = true;
      document.getElementById("cmNext").disabled = true;
      document.getElementById("cmCount").textContent = L("آخر صفحة", "last page");
    };
    img.removeAttribute("data-fb");
    img.src = pageURL(R.item, R.page, 1200);
    document.getElementById("cmCount").textContent = L("صفحة " + num(R.page + 1), "page " + (R.page + 1));
    document.getElementById("cmPrev").disabled = R.page === 0;
    document.getElementById("cmNext").disabled = false;
    var prog = document.getElementById("cmProg");
    if (prog) prog.style.width = Math.min(100, ((R.page + 1) / 20) * 100) + "%";
    savePage(R.item.id, R.page);
    var stage = document.getElementById("cmStage");
    if (stage) stage.scrollTop = 0;
  }

  function go(d) {
    if (!R.item) return;
    if (d > 0 && R.done) return;
    var p = R.page + d;
    if (p < 0) return;
    R.page = p; R.done = false;
    show();
  }

  function zoom(d) {
    R.zoom = Math.max(1, Math.min(3, Math.round((R.zoom + d) * 10) / 10));
    document.getElementById("cmPage").style.transform = "scale(" + R.zoom + ")";
  }

  function wire() {
    var q = function (id) { return document.getElementById(id); };
    if (!q("cmReader")) return;
    q("cmClose").onclick = close;
    q("cmNext").onclick = function () { go(1); };
    q("cmPrev").onclick = function () { go(-1); };
    q("cmZoomIn").onclick = function () { zoom(0.3); };
    q("cmZoomOut").onclick = function () { zoom(-0.3); };
    q("cmZoomFit").onclick = function () { R.zoom = 1; q("cmPage").style.transform = "scale(1)"; };
    document.addEventListener("keydown", function (e) {
      if (!R.item) return;
      var rtl = document.documentElement.dir === "rtl" || document.documentElement.lang === "ar";
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(rtl ? -1 : 1);
      if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
      if (e.key === "+") zoom(0.3);
      if (e.key === "-") zoom(-0.3);
    });
    if (typeof window.nwSetLang === "function") {
      var old = window.nwSetLang;
      window.nwSetLang = function (l) { old(l); try { paintSecs(); paintShelf(); } catch (e) {} };
    }
  }

  window.nwComicsPaint = function () { try { paintSecs(); paintShelf(); } catch (e) {} };
  wire();
  paintSecs(); paintShelf();
})();
