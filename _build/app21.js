/* ---------- ARCHIVE tab: search archive.org through its own public endpoints ---------- */
var IA_TYPES = [["", "الكل"], ["texts", "نصوص"], ["movies", "أفلام"], ["audio", "صوتيات"], ["image", "صور"], ["software", "برمجيات"]];
var iaQ = "", iaType = "", iaSort = "relevance", iaPage = 1, iaRows = 24, iaBusy = false;
var iaState = { q: "", docs: [], found: 0, err: "", at: "" };
var iaCache = {};

function iaEsc(s) { return esc(String(s == null ? "" : s)); }
function iaSize(n) {
  n = Number(n) || 0;
  if (!n) return "";
  var u = ["بايت", "ك.ب", "م.ب", "ج.ب"], i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i ? n.toFixed(1) : n) + " " + u[i];
}
function iaTypeAr(m) {
  var t = { texts: "نص", movies: "فيلم", audio: "صوت", image: "صورة", software: "برنامج", collection: "مجموعة", data: "بيانات", web: "ويب", etree: "تسجيل" };
  return t[m] || m || "";
}
function iaSearchUrl(q, type, sort, page, rows) {
  var p = new URLSearchParams();
  p.set("q", q + (type ? " AND mediatype:" + type : ""));
  ["identifier", "title", "mediatype", "year", "creator", "downloads", "date", "subject"].forEach(function (f) { p.append("fl[]", f); });
  p.set("rows", String(rows));
  p.set("page", String(page));
  p.set("output", "json");
  if (sort === "downloads") p.append("sort[]", "downloads desc");
  if (sort === "newest") p.append("sort[]", "date desc");
  return "https://archive.org/advancedsearch.php?" + p.toString();
}
function iaRun(page) {
  var q = (document.getElementById("iaq") || {}).value;
  if (q != null) iaQ = q;
  iaQ = String(iaQ || "").trim();
  if (!iaQ) { iaState = { q: "", docs: [], found: 0, err: "", at: "" }; renderIa(); return; }
  iaPage = page || 1;
  var key = iaQ + "|" + iaType + "|" + iaSort + "|" + iaPage;
  if (iaCache[key]) { iaState = iaCache[key]; iaState.cached = true; renderIa(); return; }
  iaBusy = true; iaState = { q: iaQ, docs: iaState.docs, found: iaState.found, err: "", at: iaState.at, loading: true, slow: false };
  renderIa();
  var slowTimer = setTimeout(function () {
    if (iaBusy && iaState.loading) { iaState.slow = true; renderIa(); }
  }, 9000);
  fetch(iaSearchUrl(iaQ, iaType, iaSort, iaPage, iaRows), { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (d) {
      var resp = (d && d.response) || {};
      iaState = { q: iaQ, docs: resp.docs || [], found: resp.numFound || 0, err: "", at: new Date().toISOString(), page: iaPage };
      iaCache[key] = iaState;
      clearTimeout(slowTimer); iaBusy = false; renderIa();
    })
    .catch(function (e) {
      iaState = { q: iaQ, docs: [], found: 0, err: String(e && e.message || e), at: "" };
      clearTimeout(slowTimer); iaBusy = false; renderIa();
    });
}
function iaCard(d, i) {
  var id = d.identifier || "";
  var t = d.title || id;
  if (Object.prototype.toString.call(t) === "[object Array]") t = t[0];
  var cr = d.creator; if (Object.prototype.toString.call(cr) === "[object Array]") cr = cr.join(" · ");
  var yr = d.year || (d.date ? String(d.date).slice(0, 4) : "");
  return '<div class="iac" data-id="' + iaEsc(id) + '" role="button" tabindex="0">'
    + '<img loading="lazy" src="https://archive.org/services/img/' + encodeURIComponent(id) + '" alt="" onerror="this.style.display=\'none\'">'
    + '<div class="iacb"><div class="iatt" dir="auto">' + iaEsc(t) + '</div>'
    + '<div class="iam">' + (cr ? iaEsc(String(cr)).slice(0, 60) + ' · ' : '') + (yr ? iaEsc(yr) + ' · ' : '') + iaEsc(iaTypeAr(d.mediatype))
    + (d.downloads ? ' · ⤓ ' + Number(d.downloads).toLocaleString("en-US") : '') + '</div></div></div>';
}
function renderIa() {
  var box = document.getElementById("ia"); if (!box) return;
  var chips = IA_TYPES.map(function (t) {
    return '<button data-k="' + t[0] + '" class="' + (iaType === t[0] ? "on" : "") + '">' + t[1] + '</button>';
  }).join("");
  var sorts = [["relevance", "الأقرب"], ["downloads", "الأكثر تحميلًا"], ["newest", "الأحدث"]].map(function (s) {
    return '<button data-s="' + s[0] + '" class="' + (iaSort === s[0] ? "on" : "") + '">' + s[1] + '</button>';
  }).join("");
  var h = '<div class="iahead">📚 بحث في أرشيف الإنترنت <span>archive.org</span></div>'
    + '<div class="iabar"><input id="iaq" type="search" placeholder="اكتب كلمة أو عبارة… مثال: old cairo photos" value="' + iaEsc(iaQ) + '" autocomplete="off" spellcheck="false"><button id="iago">ابحث</button></div>'
    + '<div class="iatypes">' + chips + '</div>'
    + '<div class="iasort">ترتيب: ' + sorts + '</div>';
  if (iaState.loading) h += '<div class="status">بيدوّر في archive.org…' + (iaState.slow ? ' البحث بياخد وقت أكتر من المعتاد، سيب الصفحة مفتوحة شوية.' : '') + '</div>';
  else if (iaState.err) h += '<div class="status">البحث ما اشتغلش (' + iaEsc(iaState.err) + '). جرّب تاني بعد شوية.</div>';
  else if (!iaState.docs.length) h += '<div class="status">' + (iaState.q ? "مفيش نتايج للبحث ده" + (iaType ? " في «" + iaEsc((IA_TYPES.filter(function (t) { return t[0] === iaType; })[0] || [, "الفئة"])[1]) + "»" : "") + ". جرّب كلمة أوسع أو شيل الفلتر." : "اكتب كلمة فوق وابدأ البحث.") + '</div>';
  else {
    h += '<div class="iacount">' + iaState.found.toLocaleString("en-US") + ' نتيجة · صفحة ' + (iaState.page || 1) + (iaState.cached ? " · نسخة محفوظة في الصفحة" : "") + '</div>';
    h += '<div class="iagrid">' + iaState.docs.map(iaCard).join("") + '</div>';
    var pages = Math.min(50, Math.ceil(iaState.found / iaRows));
    h += '<div class="iapages"><button id="iaprev"' + ((iaState.page || 1) <= 1 ? " disabled" : "") + '>السابق</button>'
      + '<span>' + (iaState.page || 1) + ' / ' + pages + '</span>'
      + '<button id="ianext"' + ((iaState.page || 1) >= pages ? " disabled" : "") + '>التالي</button></div>';
  }
  h += '<div class="tn">البحث والقوائم من واجهات archive.org العامة (advancedsearch و metadata). الروابط بتودّي على اللي الأرشيف نفسه بيقدّمه، والصفحة مش بتنزّل حاجة من عندها. بنبعت بحث واحد لكل ضغطة، مش استعلامات متكررة.</div>';
  box.innerHTML = h;
  $$("#ia .iatypes button").forEach(function (b) { b.onclick = function () { iaType = b.dataset.k; iaRun(1); }; });
  $$("#ia .iasort button").forEach(function (b) { b.onclick = function () { iaSort = b.dataset.s; iaRun(1); }; });
  var go = document.getElementById("iago"); if (go) go.onclick = function () { iaRun(1); };
  var inp = document.getElementById("iaq");
  if (inp) inp.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); iaRun(1); } };
  var pv = document.getElementById("iaprev"); if (pv) pv.onclick = function () { if ((iaState.page || 1) > 1) iaRun(iaState.page - 1); };
  var nx = document.getElementById("ianext"); if (nx) nx.onclick = function () { iaRun((iaState.page || 1) + 1); };
  $$("#ia .iac").forEach(function (c) { c.onclick = function () { openIaItem(c.dataset.id); }; });
}
window.openIaItem = function (id) {
  if (!id) return;
  var pv = document.getElementById("pv"); if (!pv) return;
  pv.classList.add("on");
  pv.innerHTML = '<div class="pvh"><span>📦 ' + iaEsc(id) + '</span><button id="pvx" aria-label="close">✕</button></div><div class="pvb"><div class="status">بنجيب بيانات العنصر…</div></div>';
  document.getElementById("pvx").onclick = closePreview;
  fetch("https://archive.org/metadata/" + encodeURIComponent(id), { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (d) {
      var m = d.metadata || {};
      var SKIP = /(\.torrent|\.sqlite|\.xml|\.json|\.gz)$/i;
      var BADF = /^(archive bittorrent|metadata|json|item tile|item cdx.*|item image|item matches|item tree|single page processed jp2 zip|unknown)$/i;
      var GOOD = /(pdf|text|mp3|ogg|flac|mp4|webm|jpeg|png|gif|djvu|epub|wav|m4a|mpg|avi|mkv)/i;
      var allFiles = (d.files || []).filter(function (f) { return !!f.name; });
      var locked = allFiles.filter(function (f) { return f.private === "true" || f.private === true; }).length;
      var files = allFiles.filter(function (f) {
        if (f.private === "true" || f.private === true) return false;
        if (f.name[0] === "_" || !(Number(f.size) > 0)) return false;
        if (SKIP.test(f.name)) return false;
        if (f.format && BADF.test(String(f.format).trim())) return false;
        return true;
      }).sort(function (a, b) {
        var ga = GOOD.test(String(a.format || "") + " " + a.name) ? 0 : 1;
        var gb = GOOD.test(String(b.format || "") + " " + b.name) ? 0 : 1;
        return ga - gb;
      });
      var dl = function (f) { return "https://archive.org/download/" + encodeURIComponent(id) + "/" + f.name.split("/").map(encodeURIComponent).join("/"); };
      var shown = files.slice(0, 40);
      var rows = shown.map(function (f) {
        return '<div class="iaf">'
          + '<span class="iafn" dir="ltr">' + iaEsc(f.name) + '</span>'
          + '<span class="iafm">' + iaEsc(f.format || "") + (f.size ? " · " + iaSize(f.size) : "") + '</span>'
          + '<a href="' + dl(f) + '" target="_blank" rel="noopener noreferrer">⤓ تحميل</a></div>';
      }).join("");
      pv.innerHTML = '<div class="pvh"><span>📦 ' + iaEsc(m.title || id) + '</span><button id="pvx" aria-label="close">✕</button></div><div class="pvb">'
        + '<div class="pvt" dir="auto">' + iaEsc(m.title || id) + '</div>'
        + (m.creator ? '<div class="pvm">✍️ ' + iaEsc(String(m.creator)) + '</div>' : '')
        + '<div class="pvm">🏷️ ' + iaEsc(iaTypeAr(m.mediatype)) + (m.date ? ' · ' + iaEsc(String(m.date).slice(0, 10)) : '') + (m.licenseurl ? ' · رخصة مذكورة' : '') + '</div>'
        + (m.description ? '<div class="pvd" dir="auto">' + iaEsc(String(m.description).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 280)) + '</div>' : '')
        + '<div class="iah">الملفات القابلة للتحميل (' + files.length + ')' + (files.length > shown.length ? ' — أول ' + shown.length : '') + '</div>'
        + (rows || '<div class="status">' + (locked ? "ملفات العنصر ده محمية على archive.org، بتتقرا هناك بس ومش بتتحمّل من بره. تقدر تفتحه من اللينك اللي تحت." : "مفيش ملفات قابلة للتحميل في العنصر ده.") + '</div>')
        + ((locked && rows) ? '<div class="pvm">🔒 ' + locked + ' ملف محمي في العنصر ده مش بيظهر هنا.</div>' : '')
        + ((!rows && locked) ? '<div class="pvn"><a href="https://archive.org/details/' + encodeURIComponent(id) + '" target="_blank" rel="noopener noreferrer">افتح العنصر على archive.org</a></div>' : '')
        + '<div class="pvn">التحميل من archive.org نفسه. الصفحة بتعرض اللي الأرشيف بيعرضه وبس، ومفيش تنزيل جماعي.</div></div>';
      document.getElementById("pvx").onclick = closePreview;
    })
    .catch(function (e) {
      pv.innerHTML = '<div class="pvh"><span>📦 ' + iaEsc(id) + '</span><button id="pvx" aria-label="close">✕</button></div><div class="pvb"><div class="status">مقدرتش أجيب بيانات العنصر (' + iaEsc(String(e && e.message || e)) + ').</div></div>';
      document.getElementById("pvx").onclick = closePreview;
    });
};
(function () { var ra = renderAll; renderAll = function () { ra(); try { renderIa(); } catch (e) {} }; })();
