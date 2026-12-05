/* ---------- interface language ---------- */
var NW_T = {
  "live":            { ar: "مباشر", en: "LIVE" },
  "search.ph":       { ar: "دوّر في الأخبار", en: "search stories" },
  "sec.news":        { ar: "أخبار", en: "News" },
  "sec.watch":       { ar: "مشاهدة", en: "Watch" },
  "sec.world":       { ar: "العالم", en: "World" },
  "sec.lib":         { ar: "مكتبة", en: "Library" },
  "sec.fun":         { ar: "ترفيه", en: "Fun" },
  "tab.mon":         { ar: "الرئيسية", en: "Home" },
  "tab.feed":        { ar: "أخبار عالمية", en: "World news" },
  "tab.pap":         { ar: "صحف اليوم", en: "Today's papers" },
  "tab.adab":        { ar: "أخبار الأدب", en: "Literature" },
  "tab.tr":          { ar: "تريند", en: "Trending" },
  "tab.top":         { ar: "بالبلد", en: "By country" },
  "tab.tv":          { ar: "تلفزيون", en: "TV" },
  "tab.moon":        { ar: "القمر", en: "Moon" },
  "tab.jer":         { ar: "كاميرات القدس", en: "Jerusalem cams" },
  "tab.sp":          { ar: "مباريات", en: "Matches" },
  "tab.sit":         { ar: "الوضع العالمي", en: "Global situation" },
  "tab.sec":         { ar: "أمن سيبراني", en: "Cyber security" },
  "tab.ev":          { ar: "فعاليات", en: "Events" },
  "tab.ia":          { ar: "أرشيف", en: "Archive" },
  "tab.dl":          { ar: "تحميل", en: "Downloader" },
  "tab.music":       { ar: "موسيقى", en: "Music" },
  "tab.halt":        { ar: "هل تعلم", en: "Did you know" },
  "sub.map":         { ar: "خريطة", en: "MAP" },
  "sub.news":        { ar: "أخبار", en: "NEWS" },
  "sub.ins":         { ar: "تحليلات", en: "INSIGHTS" },
  "reg.me":          { ar: "الشرق الأوسط", en: "MIDDLE EAST" },
  "reg.eu":          { ar: "أوروبا", en: "EUROPE" },
  "reg.us":          { ar: "الولايات المتحدة", en: "UNITED STATES" },
  "reg.as":          { ar: "آسيا", en: "ASIA" },
  "reg.af":          { ar: "أفريقيا", en: "AFRICA" },
  "reg.am":          { ar: "الأمريكتان", en: "AMERICAS" },
  "reg.oc":          { ar: "أوقيانوسيا", en: "OCEANIA" },
  "reg.ot":          { ar: "أخرى", en: "OTHER" },
  "st.pubs":         { ar: "المصادر", en: "PUBLISHERS" },
  "st.feeds":        { ar: "الفيدات", en: "FEEDS" },
  "st.stories":      { ar: "الأخبار", en: "STORIES" },
  "st.window":       { ar: "المدى", en: "WINDOW" },
  "st.updated":      { ar: "آخر تحديث", en: "LAST UPDATE" },
  "st.arabic":       { ar: "عربي", en: "Arabic" },
  "brief.h":         { ar: "ملخص · أهم الموضوعات في الفترة", en: "BRIEF · TOP CLUSTERS IN WINDOW" },
  "brief.short":     { ar: "ملخص", en: "BRIEF" },
  "loading":         { ar: "بيقرا الفيدات…", en: "Reading feeds…" },
  "loading.news":    { ar: "بنجيب الأخبار…", en: "Loading headlines…" },
  "empty.window":    { ar: "مفيش حاجة في الفترة دي. جرّب مدى زمني أطول.", en: "Nothing in this window yet. Try a longer time range." },
  "tier.wire":       { ar: "وكالة", en: "WIRE" },
  "tier.bcast":      { ar: "بث", en: "BCAST" },
  "tier.spec":       { ar: "متخصص", en: "SPEC" },
  "unit.story":      { ar: "خبر", en: "stories" },
  "unit.more":       { ar: "كمان", en: "more" },
  "unit.sources":    { ar: "مصادر", en: "sources" },
  "unit.source":     { ar: "مصدر", en: "source" },
  "fst.feeds":       { ar: "فيد شغال", en: "feeds live" },
  "fst.saved":       { ar: "خبر محفوظ", en: "stories cached" },
  "fst.refresh":     { ar: "بيتجدد كل دقيقة", en: "refreshes every minute" },
  "ago.now":         { ar: "الآن", en: "now" },
  "ago.pre":         { ar: "من", en: "" },
  "unit.sec":        { ar: "ثانية", en: "sec ago" },
  "unit.min":        { ar: "دقيقة", en: "min ago" },
  "unit.hr":         { ar: "ساعة", en: "hr ago" },
  "empty.placed":    { ar: "مفيش أخبار مرتبطة بمكان في الفترة دي.", en: "No placed stories in this window." },
  "lang.toggle":     { ar: "EN", en: "ع" },
  "lang.title":      { ar: "English", en: "العربية" }
};
var NW_LANG = "ar";
try { var _l = localStorage.getItem("nwlang"); if (_l === "en" || _l === "ar") NW_LANG = _l; } catch (e) {}
function T(k) { var e = NW_T[k]; return e ? (NW_LANG === "en" ? e.en : e.ar) : k; }
function nwIsEn() { return NW_LANG === "en"; }
function nwNum(n) { return NW_LANG === "en" ? String(n) : toAr(n); }
function nwCountry(g) {
  if (!g) return "";
  if (Object.prototype.toString.call(g) === "[object Array]") return NW_LANG === "en" ? g[0] : (g[1] || g[0]);
  return String(g);
}
function nwApply() {
  document.documentElement.setAttribute("lang", NW_LANG === "en" ? "en" : "ar");
  var q = document.getElementById("q"); if (q) q.placeholder = T("search.ph");
  var lv = document.querySelector(".live"); if (lv) lv.innerHTML = "<i></i>" + T("live");
  if (window.nwPaintNav) window.nwPaintNav();
  try { if (typeof renderAll === "function") renderAll(); } catch (e) {}
  try { if (typeof renderMusic === "function") renderMusic(); } catch (e) {}
  try { if (typeof renderIa === "function") renderIa(); } catch (e) {}
  document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = T(el.getAttribute("data-i18n")); });
  var b = document.getElementById("langbtn");
  if (b) { b.textContent = T("lang.toggle"); b.title = T("lang.title"); }
}
function nwSetLang(l) {
  NW_LANG = (l === "en") ? "en" : "ar";
  try { localStorage.setItem("nwlang", NW_LANG); } catch (e) {}
  nwApply();
}
function nwToggleLang() { nwSetLang(NW_LANG === "en" ? "ar" : "en"); }
setTimeout(function () { try { nwApply(); } catch (e) {} }, 0);
