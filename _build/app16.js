/* ---------- تريند مصر : X trends + Google searches (baked snapshots) ---------- */
function trNum(v) {
  var m = String(v || "").replace(/[,+]/g, "").match(/(\d+)/);
  return m ? parseInt(m[1], 10) : -1;
}
function renderTrends() {
  var box = $("#trends");
  if (!box) return;
  var xs = (window.XTRENDS || []).slice();
  var gs = (window.GTRENDS || []).slice().sort(function (a, b) { return trNum(b.v) - trNum(a.v); });
  var stamp = window.TRENDSTAMP || "";
  var head = '<div class="evh">' + T("ev.trend") + ' <span>' + T("ev.snapshot") + ' · ' + stampHtml(stamp, 1) + '</span></div>';
  var bar = '<div class="evch"><button class="evchip" onclick="refreshTrends()">' + T("ui.refresh") + ' ↻</button></div>';

  var xBlock = '<div class="trh">' + T("tr.x") + ' <small>' + stampHtml(window.XSTAMP || stamp, 1) + '</small></div>' +
    (xs.length ? xs.map(function (i, n) {
      return '<div class="trrow"><i>' + (n + 1) + '</i><b>' + esc(i.t) + '</b>' +
        (i.v ? '<span>' + esc(i.v) + '</span>' : '') + '</div>';
    }).join("") : '<div class="trnone">مقدرتش أجيب تريندات X في آخر تحديث. آخر لقطة ناجحة: ' + esc(stamp) + '</div>');

  var gBlock = '<div class="trh">' + T("tr.g") + ' <small>' + stampHtml(window.GSTAMP || stamp, 1) + '</small></div>' +
    (gs.length ? gs.map(function (i, n) {
      return '<div class="trrow"><i>' + (n + 1) + '</i><b>' + esc(i.t) + '</b>' +
        (i.v ? '<span>' + esc(i.v) + ' بحث</span>' : '') + '</div>';
    }).join("") : '<div class="trnone">مقدرتش أجيب بحث جوجل في آخر تحديث. آخر لقطة ناجحة: ' + esc(stamp) + '</div>');

  box.innerHTML = head + bar + xBlock + gBlock;
}
function refreshTrends() {
  var btn = document.querySelector("#trends .evchip");
  if (btn) btn.textContent = T("ui.refreshing");
  fetch("trends.js?v=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.text(); })
    .then(function (t) { (0, eval)(t); renderTrends(); })
    .catch(function () { if (btn) btn.textContent = T("ui.refreshfail"); });
}
