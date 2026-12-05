/* ---------- related items under an open archive item, lazy loaded ---------- */
window.nwCloseIa = function () {
  try { if (history.replaceState) history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  try { closePreview(); } catch (e) {}
};
window.nwIaRel = function (id, m) {
  var box = document.getElementById("iarel");
  if (!box) return;
  var started = false;
  function one(v) { return Object.prototype.toString.call(v) === "[object Array]" ? v[0] : v; }
  var STOP = /^(the|and|for|with|from|this|that|into|over|old|new|de|la|le|el|al|of|in|on|by|to|a|an|vol|volume|part|book|books|image|images|photo|photos|picture|pictures|collection|human|humanity|humanitas|brief|unknown|other|more|misc)$/i;
  function words(t, n) {
    return String(t || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/)
      .filter(function (w) { return w.length >= 4 && !STOP.test(w); }).slice(0, n);
  }
  function mediatypeOf(v) {
    var t = String(v || "").toLowerCase();
    if (/text|book|pdf|djvu|epub/.test(t)) return "texts";
    if (/image|photo|picture/.test(t)) return "image";
    if (/audio|sound|music/.test(t)) return "audio";
    if (/movie|video|film/.test(t)) return "movies";
    if (/software|data/.test(t)) return "software";
    return "";
  }
  function runQuery(q, g, id, attempt) {
    var u = "https://archive.org/services/search/beta/page_production/?user_query=" + encodeURIComponent(q)
      + "&hits_per_page=12&page=1&aggregations_size=0";
    return fetch(u, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var b = d && d.response && d.response.body;
        var hits = (b && b.hits && b.hits.hits) || [];
        var docs = hits.map(function (h) { return iaNorm(h.fields || {}); })
          .filter(function (x) { return x && x.identifier && x.identifier !== id; }).slice(0, 12);
        if (docs.length) { paint(docs, g, id); return true; }
        return false;
      });
  }
  function paint(docs, g, id) {
    g.innerHTML = docs.map(iaCard).join("");
    g.querySelectorAll(".iac").forEach(function (c) {
      c.onclick = function () { var nid = c.getAttribute("data-id"); if (nid) openIaItem(nid); };
    });
  }
  function load() {
    if (started) return;
    started = true;
    var g = document.getElementById("iarelg");
    if (!g) return;
    g.innerHTML = '<div class="status">بندوّر على عناصر قريبة…</div>';
    var id2 = id;
    var mt = mediatypeOf(m && m.mediatype);
    var tw = words(m && m.title, 4);
    var su = words(one(m && m.subject), 2);
    var co = one(m && m.collection);
    var qs = [];
    if (tw.length) qs.push("(" + tw.map(function (w) { return "title:" + w; }).join(" OR ") + ")" + (mt ? " AND mediatype:" + mt : ""));
    if (su.length) qs.push("(" + su.map(function (w) { return "subject:" + w; }).join(" OR ") + ")" + (mt ? " AND mediatype:" + mt : ""));
    if (co) qs.push('collection:"' + String(co).replace(/["\\]/g, "") + '"' + (mt ? " AND mediatype:" + mt : ""));
    var i = 0;
    function next() {
      if (i >= qs.length) { g.innerHTML = '<div class="status">مفيش عناصر قريبة واضحة للعنصر ده على أرشيف الإنترنت.</div>'; return; }
      var q = qs[i++] + " AND NOT identifier:" + id2;
      runQuery(q, g, id2).then(function (ok) { if (!ok) next(); })
        .catch(function () { if (i >= qs.length) g.innerHTML = '<div class="status">مقدرتش أجيب العناصر القريبة دلوقتي.</div>'; else next(); });
    }
    next();
  }
  if (window.IntersectionObserver) {
    var rootEl = box.parentElement;
    while (rootEl && rootEl !== document.body && rootEl.scrollHeight <= rootEl.clientHeight + 4) rootEl = rootEl.parentElement;
    var root = (rootEl && rootEl !== document.body) ? rootEl : null;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { try { io.disconnect(); } catch (err) {} load(); } });
    }, { root: root, rootMargin: "300px" });
    io.observe(box);
  } else load();
};
window.addEventListener("popstate", function () {
  var m = /#item=([^&]+)/.exec(location.hash || "");
  if (m) { try { window.openIaItem(decodeURIComponent(m[1])); } catch (e) {} }
  else { try { closePreview(); } catch (e) {} }
});
