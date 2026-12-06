/* ---------- سماء الإسكندرية الليلة : computed, no API ---------- */
var SKY_LAT = 31.2001, SKY_LON = 29.9187;
function skyMidnight() {
  var now = new Date();
  var s = now.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  return Date.parse(s + "T00:00:00+02:00");
}
function skyHM(ms) {
  if (!ms) return "—";
  return new Date(ms).toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" });
}
function skyAltAt(name, ms) {
  var d = dayNum(ms), sun = sunPos(d), rd = bodyRaDec(name, ms, sun, d);
  return altAz(rd.ra, rd.dec, ms, SKY_LON, SKY_LAT, sun, d);
}
function renderSky() {
  var box = $("#sky");
  if (!box) return;
  var ms0 = skyMidnight();
  var sunRS = riseSet("sun", ms0, SKY_LON, SKY_LAT, -0.833);
  var moonRS = riseSet("moon", ms0, SKY_LON, SKY_LAT, 0.125);
  var night = ms0 + 20 * 3600000; /* 20:00 Cairo */
  var planets = [
    { id: "mercury", ar: "عطارد", en: "Mercury" },
    { id: "venus", ar: "الزهرة", en: "Venus" },
    { id: "mars", ar: "المريخ", en: "Mars" },
    { id: "jupiter", ar: "المشتري", en: "Jupiter" },
    { id: "saturn", ar: "زحل", en: "Saturn" }
  ].map(function (p) {
    var rs = riseSet(p.id, ms0, SKY_LON, SKY_LAT, -0.583);
    var alt = skyAltAt(p.id, night);
    return { ar: p.ar, name: ((typeof nwIsEn === "function" && nwIsEn()) ? p.en : p.ar), rise: rs.rise, set: rs.set, alt: alt };
  });
  var upTonight = planets.filter(function (p) { return p.alt > 5; });
  var head = '<div class="evh">' + T("sky.head") + '</div>';
  var sunRow = '<div class="skrow"><b>' + T("sky.sun") + '</b><span>' + T("sky.rise") + ' ' + skyHM(sunRS.rise) + ' · ' + T("sky.set") + ' ' + skyHM(sunRS.set) + '</span></div>';
  var moonRow = '<div class="skrow"><b>' + T("sky.moon") + '</b><span>' + T("sky.rise") + ' ' + skyHM(moonRS.rise) + ' · ' + T("sky.set") + ' ' + skyHM(moonRS.set) + '</span></div>';
  var rows = planets.map(function (p) {
    var vis = p.alt > 5;
    return '<div class="skrow"><b>' + esc(p.name || p.ar) + '</b><span>' + T("sky.pr") + ' ' + skyHM(p.rise) + ' · ' + T("sky.ps") + ' ' + skyHM(p.set) +
      '</span><i class="' + (vis ? "on" : "off") + '">' + (vis ? T("sky.up") : T("sky.down")) + '</i></div>';
  }).join("");
  var summary = '<div class="sksum">' + (upTonight.length
    ? T("sky.sum") + upTonight.map(function (p) { return p.name || p.ar; }).join(" · ")
    : T("sky.sum.none")) + '</div>';
  box.innerHTML = head + sunRow + moonRow + '<div class="sklg">' + T("sky.planets") + '</div>' + rows + summary;
}
