/* ---------- القمر : computed moon phase + moon calendar + pagan news ---------- */
var SYN = 29.530588853;
var MOON_REF = Date.UTC(2000, 0, 6, 18, 14);
function moonAge(ts) {
  var d = (ts - MOON_REF) / 86400000;
  var a = d % SYN;
  if (a < 0) a += SYN;
  return a;
}
function moonName(p) {
  var i = Math.floor(p * 8 + 0.5) % 8;
  var _ar = ["محاق", "هلال متزايد", "تربيع أول", "أحدب متزايد", "بدر", "أحدب متناقص", "تربيع أخير", "هلال متناقص"];
  var _en = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  return ((typeof nwIsEn === "function" && nwIsEn()) ? _en : _ar)[i];
}
function moonInfo(ts) {
  var p = moonAge(ts) / SYN;
  var illum = Math.round((1 - Math.cos(2 * Math.PI * p)) / 2 * 100);
  return { p: p, illum: illum, name: moonName(p), newAt: nextPhase(ts, false), fullAt: nextPhase(ts, true) };
}
/* lit limb path: waxing lit on the right (northern hemisphere) */
function moonPath(cx, cy, r, p) {
  var k = Math.cos(2 * Math.PI * p);      /* +1 new, -1 full */
  var rx = Math.abs(k) * r;
  var outer = p < 0.5 ? 1 : 0;            /* lit limb: right while waxing */
  var inner = ((k > 0) === (p < 0.5)) ? 0 : 1; /* crescent hugs the lit limb, gibbous crosses the centre */
  return "M " + cx + " " + (cy - r) + " A " + r + " " + r + " 0 0 " + outer + " " + cx + " " + (cy + r) +
         " A " + rx + " " + r + " 0 0 " + inner + " " + cx + " " + (cy - r);
}
function moonDisc(size, p, ts) {
  var r = size / 2 - 1, c = size / 2;
  return '<svg class="moonsvg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
    '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="#141c2b" stroke="#22314a"/>' +
    '<path d="' + moonPath(c, c, r, p) + '" fill="#dfe7f3"/>' + '</svg>';
}
function moonWhen(ts) {
  var d = new Date(ts);
  var days = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  var mo = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  try { return new Intl.DateTimeFormat((typeof nwIsEn === "function" && nwIsEn()) ? "en-GB" : "ar-EG", {weekday:"long", day:"numeric", month:"long", hour:"2-digit", minute:"2-digit"}).format(d); } catch (e) {}
  return days[d.getDay()] + " " + d.getDate() + " " + mo[d.getMonth()] + " · " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
}
function renderMoon() {
  var box = $("#moon");
  if (!box) return;
  var now = Date.now(), m = moonInfo(now);
  var head = '<div class="evh">' + T("tab.moon") + ' <span>' + esc(m.name) + ' · ' + m.illum + '% ' + T("ev.lit") + '</span></div>';
  var card = '<div class="mcard">' +
    '<div class="mdisc">' + moonDisc(132, m.p, now) + '</div>' +
    '<div class="mmeta">' +
      '<div class="mpn">' + esc(m.name) + '</div>' +
      '<div class="mbig">' + m.illum + '<span>%</span></div>' +
      '<div class="mrow"><b>' + T("moon.new") + '</b><span>' + esc(moonWhen(m.newAt)) + '</span></div>' +
      '<div class="mrow"><b>' + T("moon.full") + '</b><span>' + esc(moonWhen(m.fullAt)) + '</span></div>' +
      '<div class="mrow"><b>' + T("moon.age") + '</b><span>' + m.p.toFixed(2) + ' ' + T("moon.cycle") + '</span></div>' +
    '</div></div>';

  var d = new Date();
  var y = d.getFullYear(), mo = d.getMonth();
  var first = new Date(y, mo, 1);
  var startDow = first.getDay();
  var dim = new Date(y, mo + 1, 0).getDate();
  var todayNum = d.getDate();
  var wd = (function(){ try { var f = new Intl.DateTimeFormat((typeof nwIsEn === "function" && nwIsEn()) ? "en-GB" : "ar-EG", {weekday:"short"}); var a = []; for (var k = 0; k < 7; k++) a.push(f.format(new Date(2024, 0, 7 + k))); return a; } catch (e) { return ["أحد", "اثن", "ثلا", "أرب", "خمي", "جمع", "سبت"]; } })();
  var cells = "";
  for (var i = 0; i < startDow; i++) cells += '<div class="mcell pad"></div>';
  for (var day = 1; day <= dim; day++) {
    var ts = new Date(y, mo, day, 12, 0, 0).getTime();
    var p = moonAge(ts) / SYN;
    var isToday = day === todayNum;
    cells += '<div class="mcell' + (isToday ? " today" : "") + '">' +
      '<div class="mdn">' + day + '</div>' + moonDisc(30, p, ts) + '</div>';
  }
  var cal = '<div class="mcalh">' + T("moon.cal") + ' · ' + (function(){ try { return new Intl.DateTimeFormat((typeof nwIsEn === "function" && nwIsEn()) ? "en-GB" : "ar-EG", {month:"long"}).format(new Date(y, mo, 1)); } catch (e) { return ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"][mo]; } })() + ' ' + y + '</div>' +
    '<div class="mcal">' + wd.map(function (w) { return '<div class="mwd">' + w + '</div>'; }).join("") + cells + '</div>';

  box.innerHTML = head + card + cal;
}
function openPagan(idx) {
  var i = (window.PAGANNEWS || [])[idx];
  if (!i) return;
  $("#pv").classList.add("on");
  $("#pv").innerHTML = '<div class="pvh"><span>' + esc(i.sn || "") + '</span>' +
    '<span style="color:var(--dim2)">بيجن وويتش كرافت · ' + esc(secFull(i.ts)) + '</span>' +
    '<button id="pvx" aria-label="close">✕</button></div>' +
    '<div class="pvb"><div class="pvt" dir="ltr" style="text-align:left">' + esc(i.t) + '</div>' +
    (i.d ? '<div class="pvd" dir="ltr" style="text-align:left">' + esc(i.d) + '</div>' : '') +
    '<a class="pva" href="' + esc(i.u) + '" target="_blank" rel="noopener">OPEN ORIGINAL AT ' + esc((i.sn || "").toUpperCase()) + ' ↗</a>' +
    '<div class="pvn">العنوان والملخص من فيد الناشر. المقال الكامل على موقع الناشر.</div></div>';
  $("#pvx").onclick = closePreview;
}
function renderPagan() {
  var box = $("#pagan");
  if (!box) return;
  var list = (window.PAGANNEWS || []).slice().sort(function (a, b) { return (b.ts || "").localeCompare(a.ts || "") });
  var head = '<div class="evh">' + T("ev.pagan") + ' <span>' + (list.length ? nwNum(list.length) + " " + T("unit.story") : T("unit.none.stories")) + '</span></div>';
  var note = '<div class="secn">' + T("st.updated") + ' ' + stampHtml(window.PAGANSTAMP, 1) + '</div>';
  var body = list.map(function (i, idx) {
    return '<div class="sec" onclick="openPagan(' + idx + ')" role="button" tabindex="0">' +
      '<div class="sech"><span class="sect">' + esc(i.t) + '</span><span class="seca">' + esc(secAgo(i.ts)) + '</span></div>' +
      (i.d ? '<div class="secd">' + esc(i.d) + '</div>' : '') +
      '<div class="secm">' + esc(i.sn || "") + ' · ' + esc(secFull(i.ts)) + '</div></div>';
  }).join("");
  box.innerHTML = head + note + '<div class="seclist">' + (body || '<div class="status">مفيش أخبار.</div>') + '</div>';
}
