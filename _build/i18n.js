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
  "layers":        { ar: "الطبقات", en: "LAYERS" },
  "ly.density":    { ar: "كثافة الأخبار", en: "NEWS DENSITY" },
  "ly.quake":      { ar: "الزلازل", en: "EARTHQUAKES" },
  "ly.conflict":   { ar: "مناطق الصراع", en: "CONFLICT ZONES" },
  "head.worldnews":{ ar: "أخبار العالم", en: "WORLD NEWS" },
  "head.insights": { ar: "تحليلات", en: "INSIGHTS" },
  "head.brief":    { ar: "ملخص", en: "BRIEF" },
  "head.cwatch":   { ar: "مراقبة الدول", en: "COUNTRY WATCH" },
  "head.ourscore": { ar: "تقييمنا", en: "OUR SCORE" },
  "st.reading":    { ar: "بيقرا المصادر…", en: "reading feeds…" },
  "wx.loading":    { ar: "بيجيب الطقس…", en: "loading weather…" },
  "cache.stale":   { ar: "معروض من آخر مرة فتحت الصفحة", en: "showing the last snapshot" },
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
  "lang.title":      { ar: "English", en: "العربية" },
  "cat.all":       { ar: "الكل", en: "ALL" },
  "cat.conflict":  { ar: "صراعات", en: "CONFLICT" },
  "cat.politics":  { ar: "سياسة", en: "POLITICS" },
  "cat.economy":   { ar: "اقتصاد", en: "ECONOMY" },
  "cat.energy":    { ar: "طاقة", en: "ENERGY" },
  "cat.technology":{ ar: "تكنولوجيا", en: "TECH" },
  "cat.sports":    { ar: "رياضة", en: "SPORTS" },
  "cat.culture":   { ar: "ثقافة", en: "CULTURE" },
  "cat.me":        { ar: "الشرق الأوسط", en: "M. EAST" },
  "legend.quake":  { ar: "زلزال M2.5+", en: "M2.5+ QUAKE" },
  "legend.conflict":{ ar: "صراع", en: "CONFLICT" },
  "wx.city":       { ar: "الإسكندرية", en: "ALEXANDRIA" },
  "wx.feels":      { ar: "بيحس كأنه", en: "feels" },
  "wx.hum":        { ar: "رطوبة", en: "humidity" },
  "wx.wind":       { ar: "رياح", en: "wind" },
  "wx.unavail":    { ar: "الطقس مش راضي يرد دلوقتي", en: "weather unavailable right now" },
  "mk.gold":       { ar: "الدهب / أونصة", en: "GOLD /oz" },
  "mk.silver":     { ar: "الفضة / أونصة", en: "SILVER /oz" },
  "mk.spot":       { ar: "سعر فوري", en: "spot" },
  "mk.note":       { ar: "المؤشرات (S&P 500 وناسداك وداكس) والنفط محتاجين مفتاح بيانات مدفوع، فمش معروضين. الكريبتو والمعادن والعملات اللي فوق لايف.", en: "Indices (S&P 500, Nasdaq, DAX) and oil need a paid data key, so they are not shown. Crypto, metals and currencies above are live." },
  "mk.missing":    { ar: "مش راضي يرد دلوقتي: ", en: "Unavailable right now: " },
  "mk.miss.crypto":{ ar: "الكريبتو", en: "crypto" },
  "mk.miss.metals":{ ar: "المعادن", en: "metals" },
  "mk.miss.fx":    { ar: "العملات", en: "currencies" },
  "pv.nosum":      { ar: "الفيد ده مابيجيبش ملخص للخبر، افتح الأصل للنص الكامل.", en: "This feed carries no summary for this item. Open the original for the full story." },
  "pv.open":       { ar: "افتح الأصل على ", en: "OPEN ORIGINAL AT " },
  "pv.note":       { ar: "العنوان والمقتطف من فيد الناشر، والمقال الكامل على موقع الناشر.", en: "Headline and excerpt come from the publisher feed. The full article stays on the publisher's site." },
  "note.score":    { ar: "التقييم ده حسابنا احنا، مش مؤشر World Monitor: كمية الأخبار في المدى الزمني، وقربها من دلوقتي، ونسبة اللي متوسّم صراع أو كارثة، وعدد المنصات المستقلة اللي ناقلاه، متحسب على ١٠٠. السهم بيقارن بالمدى اللي قبله بنفس الطول. اضغط على أي بلد تفلتر عمود الأخبار.", en: "Score is our own calculation, not World Monitor's index: story volume in the window, how recent they are, the share tagged conflict or disaster, and how many independent outlets carry them, scaled 0-100. The arrow compares the previous window of the same length. Tap a country to filter the news column." },
  "live.cad.worker":{ ar: "بيتجدد كل ٥ دقايق", en: "refreshes every 5 min" },
  "live.cad.gh":   { ar: "بيتجدد كل ١٥ دقيقة، ولو اتأخر ساعة هيتكتب إنه قديم", en: "refreshes every 15 min, flagged stale after an hour" },
  "live.nofeed":   { ar: "النسخة المحفوظة هي المعروضة دلوقتي، والتحديث هيرجع لوحده.", en: "Showing the saved copy right now; the live update will come back on its own." },
  "live.last":     { ar: "آخر تحديث", en: "last update" },
  "head.global":   { ar: "الوضع العالمي", en: "GLOBAL SITUATION" },
  "ui.refresh":    { ar: "تحديث", en: "REFRESH" },
  "ui.refreshall": { ar: "تحديث كل المصادر", en: "refresh every source" },
  "foot.note": { ar: "العناوين بتيجي من فيد كل مصدر بنفسه وبتتجدد كل دقيقة؛ المصادر بتنشر كل كام دقيقة، فالموقع قريب من اللحظة مش لحظي. الزلازل من USGS بقوة 2.5 وأكبر، ومفلترة حسب المدى المختار. الطقس من Open-Meteo. الأسواق للعملات الرقمية والمعادن والعملات؛ مؤشرات البورصة وأسعار البترول مش معروضة. تقييم البلد حسابنا إحنا، مش مؤشر World Monitor. مفيش حاجة هنا منقولة من PDF صحيفة ولا معاد نشرها من نسخة على موقع مشاركة ملفات.", en: "Headlines come from each publisher's own feed and refresh every minute; publishers post every few minutes, so the site is close to the moment but not live. Earthquakes from USGS, magnitude 2.5 and up, filtered by the chosen range. Weather from Open-Meteo. Markets cover crypto, metals and currencies; stock indices and oil prices are not shown. Country scores are our own calculation, not World Monitor's index. Nothing here is copied from a newspaper PDF or reposted from a file-sharing copy." },
  "ev.cyber":   { ar: "أمن سيبراني", en: "Cyber security" },
  "ev.halt":    { ar: "هل تعلم", en: "Did you know" },
  "ev.matches": { ar: "مباريات اليوم", en: "Today's matches" },
  "ev.trend":   { ar: "تريند مصر", en: "Egypt trends" },
  "ev.snapshot":{ ar: "لقطة محفوظة", en: "saved snapshot" },
  "ev.adab":    { ar: "أخبار الأدب", en: "Literature" },
  "ev.alex":    { ar: "فعاليات إسكندرية", en: "Alexandria events" },
  "ev.cairo":   { ar: "بتوقيت القاهرة", en: "Cairo time" },
  "ev.lit":     { ar: "مضيء", en: "lit" },
  "unit.topic": { ar: "موضوع", en: "topics" },
  "unit.article":{ ar: "مقال", en: "articles" },
  "unit.event": { ar: "فعالية", en: "event" },
  "unit.none.stories": { ar: "مفيش أخبار", en: "no stories yet" },
  "unit.none.topics":  { ar: "مفيش مواضيع", en: "no topics yet" },
  "unit.none.articles":{ ar: "مفيش مقالات", en: "no articles yet" },
  "unit.none.events":  { ar: "مفيش فعاليات متسجلة", en: "no events listed" },
  "moon.new":   { ar: "القمر الجديد الجاي", en: "Next new moon" },
  "moon.full":  { ar: "البدر الجاي", en: "Next full moon" },
  "moon.age":   { ar: "عمر القمر", en: "Moon age" },
  "moon.cycle": { ar: "من الدورة", en: "of the cycle" },
  "moon.cal":   { ar: "تقويم القمر", en: "Moon calendar" },
  "sky.head":   { ar: "سماء الإسكندرية الليلة", en: "Alexandria sky tonight" },
  "sky.sun":    { ar: "الشمس", en: "Sun" },
  "sky.moon":   { ar: "القمر", en: "Moon" },
  "sky.planets":{ ar: "الكواكب", en: "Planets" },
  "sky.rise":   { ar: "شروق", en: "rise" },
  "sky.set":    { ar: "غروب", en: "set" },
  "sky.pr":     { ar: "يشرق", en: "rises" },
  "sky.ps":     { ar: "يغرب", en: "sets" },
  "sky.up":     { ar: "ظاهر ٨ م", en: "up at 8 PM" },
  "sky.down":   { ar: "تحت الأفق ٨ م", en: "below horizon at 8 PM" },
  "sky.sum":    { ar: "ظاهر فوق الأفق الساعة ٨ بالليل: ", en: "Above the horizon at 8 PM: " },
  "sky.sum.none":{ ar: "مفيش كوكب من الخمسة فوق الأفق الساعة ٨ بالليل.", en: "None of the five planets is above the horizon at 8 PM." },
  "ev.pagan":   { ar: "بيجن وويتش كرافت", en: "Pagan & witchcraft" },
  "ui.refreshing": { ar: "بيتم التحديث…", en: "refreshing…" },
  "ui.refreshfail":{ ar: "التحديث فشل ↻", en: "refresh failed ↻" },
  "tr.x":       { ar: "الأكثر تداولًا على X في مصر", en: "Trending on X in Egypt" },
  "tr.g":       { ar: "الأكثر بحثًا في مصر على جوجل", en: "Most searched in Egypt on Google" },
  "tv.live":    { ar: "قنوات مباشرة", en: "Live channels" },
  "ev.f.all":   { ar: "كل الفعاليات", en: "All events" },
  "ev.f.week":  { ar: "الأسبوع الجاي", en: "Next week" },
  "ev.f.month": { ar: "الشهر ده", en: "This month" },
  "ui.all":     { ar: "الكل", en: "All" },
  "ui.loading": { ar: "بيتم التحميل…", en: "loading…" },
  "ui.search":  { ar: "ابحث", en: "Search" },
  "ui.sortby":  { ar: "ترتيب:", en: "Sort:" },
  "unit.events":{ ar: "فعاليات", en: "events" },
  "unit.day":   { ar: "يوم", en: "days" },
  "ev.tba":     { ar: "الوقت مش معلن", en: "time TBA" },
  "ev.none":    { ar: "مفيش فعاليات في الفترة دي.", en: "No events in this period." },
  "ev.page":    { ar: "صفحة الفعالية", en: "Event page" },
  "top.one":    { ar: "بلد واحد", en: "One country" },
  "top.all":    { ar: "كل البلدان", en: "All countries" },
  "ar.head":    { ar: "📚 بحث في أرشيف الإنترنت", en: "📚 Search the Internet Archive" },
  "ar.ph":      { ar: "اكتب كلمة أو عبارة… مثال: old cairo photos", en: "Type a word or phrase… e.g. old cairo photos" },
  "ar.relevance":{ ar: "الأقرب", en: "Relevance" },
  "ar.downloads":{ ar: "الأكثر تحميلًا", en: "Most downloaded" },
  "ar.newest":  { ar: "الأحدث", en: "Newest" },
  "sp.none":    { ar: "مفيش مباريات النهاردة", en: "No matches today" },
  "ar.nores":   { ar: "مفيش نتايج للبحث ده", en: "No results for this search" },
  "ar.withfilters":{ ar: "بالفلاتر المختارة", en: "with the selected filters" },
  "ar.trywider":{ ar: "جرّب كلمة أوسع أو شيل بعض الفلاتر.", en: "Try a broader word or clear some filters." },
  "ar.start":   { ar: "اكتب كلمة فوق وابدأ البحث.", en: "Type a word above to start searching." },
  "ar.filters": { ar: "الفلاتر", en: "Filters" },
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
  try { if (document.body) document.body.classList.toggle("ltr", NW_LANG === "en"); } catch (e) {}
  var q = document.getElementById("q"); if (q) q.placeholder = T("search.ph");
  var lv = document.querySelector(".live"); if (lv) lv.innerHTML = "<i></i>" + T("live");
  if (window.nwPaintNav) window.nwPaintNav();
  try { if (typeof renderAll === "function") renderAll(); } catch (e) {}
  try { if (typeof renderMusic === "function") renderMusic(); } catch (e) {}
  try { if (typeof renderIa === "function") renderIa(); } catch (e) {}
  try { if (typeof renderSit === "function") renderSit(); } catch (e) {}
  try { if (typeof buildTVBar === "function") buildTVBar(); } catch (e) {}
  document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = T(el.getAttribute("data-i18n")); });
  var b = document.getElementById("langbtn");
  if (b) { b.textContent = T("lang.toggle"); b.title = T("lang.title"); b.style.display = "inline-block"; b.onclick = function () { nwToggleLang(); }; }
  try { if (typeof buildCats === "function") buildCats(); } catch (e) {}
  try { if (typeof buildSrcBar === "function") buildSrcBar(); } catch (e) {}
  try { if (typeof renderWeather === "function") renderWeather(); } catch (e) {}
  try { if (typeof renderMarkets === "function") renderMarkets(); } catch (e) {}
  try { if (typeof renderBrief === "function" && typeof lastGroups !== "undefined" && lastGroups) renderBrief(lastGroups); } catch (e) {}
  try { if (typeof nwSnapRepaint === "function") nwSnapRepaint(); } catch (e) {}
  try { if (typeof window.nwComicsPaint === "function") window.nwComicsPaint(); } catch (e) {}
  try { if (typeof renderPapers === "function") renderPapers(); } catch (e) {}
  try { if (typeof renderSec === "function") renderSec(); } catch (e) {}
  try { if (typeof renderHalt === "function") renderHalt(); } catch (e) {}
  try { if (typeof renderSports === "function") renderSports(); } catch (e) {}
  try { if (typeof renderTrends === "function") renderTrends(); } catch (e) {}
  try { if (typeof renderAdab === "function") renderAdab(); } catch (e) {}
  try { if (typeof renderEvents === "function") renderEvents(); } catch (e) {}
  try { if (typeof renderMoon === "function") renderMoon(); } catch (e) {}
  try { if (typeof renderSky === "function") renderSky(); } catch (e) {}
  try { if (typeof renderPagan === "function") renderPagan(); } catch (e) {}
  try { if (typeof renderTimeChips === "function") renderTimeChips(); } catch (e) {}
  try { if (typeof liveFoot === "function") liveFoot(); } catch (e) {}
  try { var _r = document.getElementById("rfbtn"); if (_r) { _r.title = T("ui.refreshall"); var _rb = _r.querySelector("b"); if (_rb) _rb.textContent = T("ui.refresh"); } } catch (e) {}
}
function nwSetLang(l) {
  NW_LANG = (l === "en") ? "en" : "ar";
  try { localStorage.setItem("nwlang", NW_LANG); } catch (e) {}
  try { document.documentElement.lang = NW_LANG; } catch (e) {}
  try { document.body.classList.toggle("ltr", NW_LANG === "en"); } catch (e) {}
  nwApply();
}
function nwToggleLang() { nwSetLang(NW_LANG === "en" ? "ar" : "en"); }
window.T = T; window.nwNum = nwNum; window.nwIsEn = nwIsEn; window.nwApply = nwApply;
window.nwSetLang = nwSetLang; window.nwToggleLang = nwToggleLang;
try { var _b0 = document.getElementById("langbtn"); if (_b0) { _b0.onclick = function () { nwToggleLang(); }; } } catch (e) {}
setTimeout(function () { try { nwApply(); } catch (e) {} }, 0);
