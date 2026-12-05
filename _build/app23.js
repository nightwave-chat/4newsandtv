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
      ["ia", "أرشيف", "Archive"], ["dl", "تحميل", "Downloader"]] },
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
