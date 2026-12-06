/* ---------- مباريات اليوم : ESPN public scoreboard, live ---------- */
var SPORTS = [
  { id: "egy.1", sport: "soccer", ar: "الدوري المصري" },
  { id: "esp.1", sport: "soccer", ar: "الدوري الإسباني" },
  { id: "eng.1", sport: "soccer", ar: "الدوري الإنجليزي" },
  { id: "uefa.champions", sport: "soccer", ar: "دوري أبطال أوروبا" },
  { id: "nfl", sport: "football", ar: "الدوري الأمريكي (NFL)" }
];
var sportCache = {}, sportTimer = null;
function cairoYmd() {
  var p = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }).split("-");
  return p[0] + p[1] + p[2];
}
function cairoTime(iso) {
  if (!iso) return "";
  var d = new Date(iso);
  return d.toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" });
}
function statusLabel(st) {
  if (!st) return { ar: "لم تبدأ", cls: "pre" };
  if (st.state === "in") return { ar: "مباشر", cls: "live" };
  if (st.state === "post") return { ar: "انتهت", cls: "post" };
  return { ar: "لم تبدأ", cls: "pre" };
}
function renderSports() {
  var box = $("#sports");
  if (!box) return;
  var html = '<div class="evh">' + T("ev.matches") + ' <span>' + T("ev.cairo") + ' · ESPN</span></div>';
  html += '<div class="secn" id="sportnote">' + (sportTimer ? "" : "بيتم التحميل…") + '</div>';
  var groups = SPORTS.map(function (lg) {
    var d = sportCache[lg.id];
    var evs = (d && d.events) || [];
    return { lg: lg, evs: evs, ok: !!d, err: d && d.err };
  });
  var liveFirst = [];
  groups.forEach(function (g) {
    g.evs.forEach(function (e) {
      var c = e.competitions[0];
      if (c.status.type.state === "in") liveFirst.push({ g: g, e: e });
    });
  });
  var out = "";
  liveFirst.forEach(function (x) { out += sportRow(x.g.lg, x.e); });
  groups.forEach(function (g) {
    var rest = g.evs.filter(function (e) { return e.competitions[0].status.type.state !== "in"; });
    if (!g.ok) {
      out += '<div class="lgrow"><b>' + esc(g.lg.ar) + '</b><span class="none">مقدرتش أحمّل الدوري ده</span></div>';
      return;
    }
    if (!rest.length && !g.evs.length) {
      out += '<div class="lgrow"><b>' + esc(g.lg.ar) + '</b><span class="none">مفيش مباريات النهاردة</span></div>';
      return;
    }
    if (!rest.length) return;
    out += '<div class="lgrow"><b>' + esc(g.lg.ar) + '</b><span>' + rest.length + (rest.length === 1 ? " مباراة" : " مباريات") + '</span></div>';
    rest.forEach(function (e) { out += sportRow(g.lg, e); });
  });
  box.innerHTML = html + '<div class="slist">' + out + '</div>';
}
function sportRow(lg, e) {
  var c = e.competitions[0];
  var home = c.competitors.filter(function (x) { return x.homeAway === "home"; })[0] || c.competitors[0];
  var away = c.competitors.filter(function (x) { return x.homeAway === "away"; })[0] || c.competitors[1];
  var st = statusLabel(c.status.type);
  var started = c.status.type.state !== "pre";
  return '<div class="sp">' +
    '<div class="spt">' + esc(cairoTime(e.date)) + '</div>' +
    '<div class="spb"><div class="sph">' + esc(home.team.displayName) + '</div>' +
    '<div class="spv">' + (started ? esc(home.score || "0") + " - " + esc(away.score || "0") : "×") + '</div>' +
    '<div class="spa">' + esc(away.team.displayName) + '</div></div>' +
    '<div class="sps ' + st.cls + '">' + esc(st.ar) + '</div>' +
    '</div>';
}
function loadSports() {
  var d = cairoYmd();
  var jobs = SPORTS.map(function (lg) {
    var u = "https://site.api.espn.com/apis/site/v2/sports/" + lg.sport + "/" + lg.id + "/scoreboard?dates=" + d;
    return fetch(u).then(function (r) { return r.json(); })
      .then(function (j) { sportCache[lg.id] = { events: j.events || [] }; })
      .catch(function () { sportCache[lg.id] = { events: [], err: 1 }; });
  });
  return Promise.all(jobs).then(function () {
    renderSports();
    var n = $("#sportnote");
    if (n) n.textContent = "بيتحدّث كل دقيقة · آخر تحديث " + new Date().toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo" }).slice(0, 5);
  });
}
