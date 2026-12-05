/* ---------- MUSIC NEWS tab: music outlets' own feeds, proxied by the Worker ---------- */
var MU_FEEDS = [["pitchfork", "Pitchfork"], ["consequence", "Consequence"], ["nme", "NME"], ["billboard", "Billboard"], ["rollingstone", "Rolling Stone"], ["djmag", "DJ Mag"]];
var MU_BASE = "https://nightwave-live.emanoera2-3b7.workers.dev/feed?f=";
var muState = { items: [], err: "", at: "", src: "all", busy: false, loaded: false, fails: 0 };

function muEsc(s) { return esc(String(s == null ? "" : s)); }
function muAgo(ts) {
  if (!ts) return "";
  var m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "الآن";
  if (m < 60) return "من " + m + " دقيقة";
  var h = Math.round(m / 60);
  if (h < 24) return "من " + h + " ساعة";
  return "من " + Math.round(h / 24) + " يوم";
}
function muLoad() {
  if (muState.busy) return;
  muState.busy = true; muState.err = ""; renderMusic();
  Promise.all(MU_FEEDS.map(function (f) {
    var ctl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var to = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
    return fetch(MU_BASE + f[0] + "&t=" + Date.now(), { signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (to) clearTimeout(to); if (!r.ok) throw new Error(f[1] + " " + r.status); return r.text(); })
      .then(function (t) { return { name: f[1], key: f[0], xml: t }; })
      .catch(function (e) { return { name: f[1], key: f[0], err: String(e && e.message || e) }; });
  })).then(function (res) {
    var items = [], fails = [];
    res.forEach(function (r) {
      if (r.err) { fails.push(r.err); return; }
      try {
        var doc = new DOMParser().parseFromString(r.xml, "text/xml");
        var nodes = doc.getElementsByTagName("item");
        for (var i = 0; i < nodes.length; i++) {
          var n = nodes[i], g = function (tag) { var e = n.getElementsByTagName(tag)[0]; return e ? e.textContent : ""; };
          var title = g("title").trim();
          if (!title) continue;
          var pub = g("pubDate") || g("dc:date");
          items.push({ t: title, s: r.name, k: r.key, d: pub, ts: Date.parse(pub) || 0, cat: g("category") });
        }
      } catch (e) { fails.push(r.name + ": " + (e && e.message || e)); }
    });
    items.sort(function (a, b) { return b.ts - a.ts; });
    muState = { items: items, err: fails.join(" · "), at: new Date().toISOString(), src: muState.src, busy: false, loaded: true, fails: fails.length };
    renderMusic();
  });
}
function renderMusic() {
  var box = document.getElementById("mu"); if (!box) return;
  var chips = [["all", "الكل"]].concat(MU_FEEDS.map(function (f) { return [f[0], f[1]]; })).map(function (c) {
    return '<button data-m="' + c[0] + '" class="' + (muState.src === c[0] ? "on" : "") + '">' + muEsc(c[1]) + '</button>';
  }).join("");
  var h = '<div class="iahead">🎧 أخبار الموسيقى <span>من فيدات المجلات نفسها</span></div>'
    + '<div class="muf">' + chips + '</div>';
  if (muState.busy && !muState.items.length) h += '<div class="status">بيجيب آخر الأخبار…</div>';
  else if (!muState.items.length) h += '<div class="status">' + (muState.err ? 'مقدرتش أجيب الفيدات (' + muEsc(muState.err) + '). جرّب تاني بعد شوية.' : 'لسه مفيش أخبار محمّلة.') + '</div>';
  else {
    var list = muState.items.filter(function (i) { return muState.src === "all" || i.k === muState.src; }).slice(0, 60);
    h += '<div class="iacount">' + list.length + ' خبر · آخر تحديث ' + (muState.at ? stampHtml(muState.at, 1) : "?") + (muState.busy ? ' · بيتحدّث…' : '') + '</div>';
    h += '<div class="muli">' + list.map(function (i) {
      return '<div class="mui">'
        + '<div class="muh" dir="auto">' + muEsc(i.t) + '</div>'
        + '<div class="mum"><span class="src">' + muEsc(i.s) + '</span>'
        + (i.ts ? '<span class="dot"></span><span>' + muAgo(i.ts) + '</span>' : '')
        + (i.cat ? '<span class="cat">' + muEsc(String(i.cat).slice(0, 30)) + '</span>' : '')
        + '</div></div>';
    }).join("") + '</div>';
    if (muState.fails) h += '<div class="status">' + muState.fails + ' مصدر مش راضي يرد دلوقتي، والباقي معروض.</div>';
  }
  h += '<div class="tn">أخبار من فيدات المجلات نفسها، بتتجدد كل ما تفتح التاب.</div>';
  box.innerHTML = h;
  $$("#mu button[data-m]").forEach(function (b) { b.onclick = function () { muState.src = b.dataset.m; renderMusic(); }; });
}
window.nwMusicEnsure = function () { if (!muState.loaded && !muState.busy) muLoad(); };
(function () {
  var ra = renderAll; renderAll = function () { ra(); try { renderMusic(); } catch (e) {} };
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button[data-t="music"]') : null;
    if (b) window.nwMusicEnsure();
  }, true);
})();
