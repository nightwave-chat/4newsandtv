/* ---------- أخبار الأدب : akhbarelyom.com/adab ---------- */
function adabDate(i) {
  if (!i.d) return "";
  var p = i.d.split("-");
  var mo = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  return parseInt(p[2], 10) + " " + mo[parseInt(p[1], 10) - 1] + " " + p[0] + (i.hm ? " · " + i.hm : "");
}
function openAdab(idx) {
  var i = (window.ADAB || [])[idx];
  if (!i) return;
  $("#pv").classList.add("on");
  $("#pv").innerHTML = '<div class="pvh"><span>أخبار الأدب</span>' +
    '<span style="color:var(--dim2)">' + esc(adabDate(i)) + '</span>' +
    '<button id="pvx" aria-label="close">✕</button></div>' +
    '<div class="pvb">' +
    (i.img ? '<img class="pvi" src="' + esc(i.img) + '" alt="">' : '') +
    '<div class="pvt" dir="rtl" style="text-align:right">' + esc(i.t) + '</div>' +
    (i.ex ? '<div class="pvd" dir="rtl" style="text-align:right">' + esc(i.ex) + '</div>' : '') +
    '<div class="pvn">ده نص مقدمة المقال زي ما اتنشر على موقع أخبار اليوم، محفوظ عندنا وقت التحديث. باقي المقال على موقع الجريدة.</div></div>';
  $("#pvx").onclick = closePreview;
}
function renderAdab() {
  var box = $("#adab");
  if (!box) return;
  var list = (window.ADAB || []).slice().sort(function (a, b) { return (b.d || "").localeCompare(a.d || ""); });
  var head = '<div class="evh">أخبار الأدب <span>' + (list.length ? list.length + " مقال · akhbarelyom.com" : "مفيش مقالات") + '</span></div>';
  var bar = '<div class="evch"><button class="evchip" onclick="refreshAdab()">تحديث ↻</button></div>';
  var note = '<div class="secn">لقطة محفوظة وقت النشر · آخر تحديث ' + stampHtml(window.ADABSTAMP,36) + ' · الموقع مش بيقبل القراءة من المتصفح، وبتتجدد مرة في اليوم، ولو عدّى عليها أكتر من يوم ونص هيتكتب إنها قديمة</div>';
  var body = list.map(function (i, idx) {
    return '<div class="halt" onclick="openAdab(' + idx + ')" role="button" tabindex="0">' +
      (i.img ? '<img class="himg" src="' + esc(i.img) + '" alt="" loading="lazy">' : '<div class="himg ph"></div>') +
      '<div class="hbody"><div class="ht">' + esc(i.t) + '</div>' +
      '<div class="hm">' + esc(adabDate(i)) + '</div>' +
      (i.ex ? '<div class="hd">' + esc(i.ex.slice(0, 150)) + '…</div>' : '') +
      '</div></div>';
  }).join("");
  box.innerHTML = head + bar + note + '<div class="hlist">' + (body || '<div class="status">مفيش مقالات.</div>') + '</div>';
}
function refreshAdab() {
  var btn = document.querySelector("#adab .evchip");
  if (btn) btn.textContent = "بيتم التحديث…";
  fetch("adab.js?v=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.text(); })
    .then(function (t) { (0, eval)(t); renderAdab(); })
    .catch(function () { if (btn) btn.textContent = "التحديث فشل ↻"; });
}
