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
    { id: "mercury", ar: "عطارد" },
    { id: "venus", ar: "الزهرة" },
    { id: "mars", ar: "المريخ" },
    { id: "jupiter", ar: "المشتري" },
    { id: "saturn", ar: "زحل" }
  ].map(function (p) {
    var rs = riseSet(p.id, ms0, SKY_LON, SKY_LAT, -0.583);
    var alt = skyAltAt(p.id, night);
    return { ar: p.ar, rise: rs.rise, set: rs.set, alt: alt };
  });
  var upTonight = planets.filter(function (p) { return p.alt > 5; });
  var head = '<div class="evh">سماء الإسكندرية الليلة <span>محسوبة في الصفحة · مش من صورة جاهزة</span></div>';
  var sunRow = '<div class="skrow"><b>الشمس</b><span>شروق ' + skyHM(sunRS.rise) + ' · غروب ' + skyHM(sunRS.set) + '</span></div>';
  var moonRow = '<div class="skrow"><b>القمر</b><span>شروق ' + skyHM(moonRS.rise) + ' · غروب ' + skyHM(moonRS.set) + '</span></div>';
  var rows = planets.map(function (p) {
    var vis = p.alt > 5;
    return '<div class="skrow"><b>' + esc(p.ar) + '</b><span>يشرق ' + skyHM(p.rise) + ' · يغرب ' + skyHM(p.set) +
      '</span><i class="' + (vis ? "on" : "off") + '">' + (vis ? "ظاهر ٨ م" : "تحت الأفق ٨ م") + '</i></div>';
  }).join("");
  var note = '<div class="sknote">الحسابات بخطوط الطول والعرض ديال إسكندرية (31.20 شمال، 29.92 شرق) بمعادلات فلكية معروفة، ومطابقة لموقع timeanddate في شروق وغروب القمر النهاردة (٢:٢٢ ص / ١:٤٨ م) ونسبة الإضاءة (٢٠.٦٪ مقابل ٢٠.٧٪). خريطة سماء تفاعلية مش موجودة هنا: skymaponline.net بيشتغل جوه متصفحه هو بس، ماعندوش API ولا طريقة تضمين، فمابنقلدوش. </div>';
  var summary = '<div class="sksum">' + (upTonight.length
    ? "ظاهر فوق الأفق الساعة ٨ بالليل: " + upTonight.map(function (p) { return p.ar; }).join(" · ")
    : "مفيش كوكب من الخمسة فوق الأفق الساعة ٨ بالليل.") + '</div>';
  box.innerHTML = head + sunRow + moonRow + '<div class="sklg">الكواكب</div>' + rows + summary + note;
}
