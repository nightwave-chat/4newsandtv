/* ---------- هل تعلم : haltaalam.info ---------- */
function openHalt(idx) {
  var i = (window.HALTAALAM || [])[idx];
  if (!i) return;
  $("#pv").classList.add("on");
  $("#pv").innerHTML = '<div class="pvh"><span>HALTAALAM.INFO</span>' +
    '<span style="color:var(--dim2)">هل تعلم · ' + esc(secFull(i.ts)) + '</span>' +
    '<button id="pvx" aria-label="close">✕</button></div>' +
    '<div class="pvb">' +
    (i.i ? '<img class="pvi" src="' + esc(i.i) + '" alt="">' : '') +
    '<div class="pvt" dir="rtl" style="text-align:right">' + esc(i.t) + '</div>' +
    (i.d ? '<div class="pvd" dir="rtl" style="text-align:right">' + esc(i.d) + '</div>' : '') +
    '<a class="pva" href="' + esc(i.u) + '" target="_blank" rel="noopener">OPEN ORIGINAL AT HALTAALAM.INFO ↗</a>' +
    '<div class="pvn">العنوان والمقتطف والصورة من موقع هل تعلم نفسه. المقال الكامل على موقعه.</div></div>';
  $("#pvx").onclick = closePreview;
}
function renderHalt() {
  var box = $("#halt");
  if (!box) return;
  var list = (window.HALTAALAM || []).slice().sort(function (a, b) { return (b.ts || "").localeCompare(a.ts || "") });
  var head = '<div class="evh">هل تعلم <span>' + (list.length ? list.length + " موضوع · haltaalam.info" : "مفيش مواضيع") + '</span></div>';
  var note = '<div class="secn">فيد الموقع مش بيتقرا من المتصفح (مفيش CORS)، فالليستة متجمّعة وقت النشر · آخر تحديث ' + stampHtml(window.HALTSTAMP, 1) + '</div>';
  var body = list.map(function (i, idx) {
    return '<div class="halt" onclick="openHalt(' + idx + ')" role="button" tabindex="0">' +
      (i.i ? '<img class="himg" src="' + esc(i.i) + '" alt="" loading="lazy">' : '<div class="himg ph"></div>') +
      '<div class="hbody"><div class="ht">' + esc(i.t) + '</div>' +
      (i.d ? '<div class="hd">' + esc(i.d) + '</div>' : '') +
      '<div class="hm">' + esc(secAgo(i.ts)) + ' · ' + esc(secFull(i.ts)) + '</div></div></div>';
  }).join("");
  box.innerHTML = head + note + '<div class="hlist">' + (body || '<div class="status">مفيش مواضيع.</div>') + '</div>';
}
