/* ---------- ARCHIVE tab: search archive.org through its own public endpoints ---------- */
var IA_TYPES = [["", "الكل"], ["texts", "نصوص"], ["movies", "أفلام"], ["audio", "صوتيات"], ["image", "صور"], ["software", "برمجيات"]];
var iaQ = "", iaType = "", iaSort = "relevance", iaPage = 1, iaRows = 24, iaBusy = false;
var iaState = { q: "", docs: [], found: 0, err: "", at: "", page: 1, more: false };
var iaCache = {};
var IA_MAX = 10000;
var IA_DL = "https://nightwave-live.emanoera2-3b7.workers.dev/dl?u=";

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
var IA_TYPE_ICON = { movies: "🎬", audio: "🎵", image: "🖼️", texts: "📄", software: "💾", collection: "📚", data: "🗄️", web: "🌐", etree: "🎼" };
var IA_LABELS = {
  creator: "المنشئ", author: "المؤلف", artist: "الفنان", publisher: "الناشر", language: "اللغة",
  collection: "المجموعة", subject: "الموضوع", genre: "النوع الفني", label: "العلامة", album: "الألبوم",
  track: "المسار", runtime: "المدة", rights: "الحقوق", licenseurl: "الرخصة", identifier: "المعرّف",
  series: "السلسلة", volume: "المجلد", issue: "العدد", pages: "الصفحات", isbn: "ISBN", doi: "DOI",
  source: "المصدر", notes: "ملاحظات", credits: "شكر وتقدير", uploader: "رفعه", addeddate: "أضيف",
  publicdate: "نُشر", downloads: "التحميلات", item_size: "الحجم", date: "التاريخ", year: "السنة",
  director: "المخرج", producer: "المنتج", narrator: "القارئ", translator: "المترجم", venue: "المكان",
  sponsor: "الراعي", contributor: "مساهم", coverage: "التغطية", type: "النوع", format: "الصيغة",
  scanner: "المسح", call_number: "رقم التصنيف", stars: "التقييم", chapter: "الفصل", degree: "الدرجة",
  audience: "الجمهور", extent: "الحجم", relation: "ذات صلة", boxid: "رقم الصندوق", venue_name: "المكان"
};
var IA_FIRST = ["creator", "author", "artist", "publisher", "language", "collection", "subject", "genre",
  "label", "album", "track", "runtime", "rights", "licenseurl", "identifier", "series", "volume", "issue",
  "pages", "isbn", "doi", "source", "notes", "credits", "uploader", "addeddate", "publicdate", "downloads",
  "item_size", "date"];
function iaMetaVal(v) {
  if (v == null) return "";
  if (Object.prototype.toString.call(v) === "[object Array]") v = v.join(" · ");
  else if (typeof v === "object") return "";
  v = String(v).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return v.length > 240 ? v.slice(0, 240) + "…" : v;
}
function iaMeta(m) {
  var used = { title: 1, description: 1, mediatype: 1, year: 1 }, rows = [];
  ["curation", "identifier-access", "identifier-ark", "noindex", "backlink", "ocr", "ppi", "color"].forEach(function (k) { used[k] = 1; });
  var push = function (k) {
    if (used[k]) return; used[k] = 1;
    var v = iaMetaVal(m[k]); if (!v) return;
    rows.push('<div class="iarow"><span class="iak">' + iaEsc(IA_LABELS[k] || k) + '</span><span class="iav" dir="auto">' + iaEsc(v) + '</span></div>');
  };
  IA_FIRST.forEach(push);
  Object.keys(m).sort().forEach(push);
  var head = '<div class="iahead2">' + (IA_TYPE_ICON[m.mediatype] || "📦") + ' ' + iaEsc(iaTypeAr(m.mediatype))
    + (m.year ? ' · ' + iaEsc(String(m.year)) : (m.date ? ' · ' + iaEsc(String(m.date).slice(0, 10)) : '')) + '</div>';
  return head + (rows.join("") || '<div class="status">مفيش بيانات وصفية زيادة للعنصر ده.</div>');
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
function iaRun(page, append) {
  var q = (document.getElementById("iaq") || {}).value;
  if (q != null) iaQ = q;
  iaQ = String(iaQ || "").trim();
  if (!iaQ) { iaState = { q: "", docs: [], found: 0, err: "", at: "", page: 1, more: false }; renderIa(); return; }
  if (iaBusy) return;
  iaPage = page || 1;
  var keep = (append && iaState.q === iaQ) ? iaState.docs : [];
  if (!append) { iaCache = {}; }
  var key = iaQ + "|" + iaType + "|" + iaSort + "|" + iaPage;
  if (iaCache[key] && !append) { iaState = iaCache[key]; iaState.cached = true; renderIa(); return; }
  iaBusy = true;
  iaState = { q: iaQ, docs: keep, found: iaState.q === iaQ ? iaState.found : 0, err: "", at: iaState.at,
    page: iaPage, loading: true, slow: false, appending: !!append && keep.length > 0, more: iaState.more };
  renderIa();
  var slowTimer = setTimeout(function () {
    if (iaBusy && iaState.loading) { iaState.slow = true; renderIa(); }
  }, 9000);
  fetch(iaSearchUrl(iaQ, iaType, iaSort, iaPage, iaRows), { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (d) {
      var resp = (d && d.response) || {};
      var got = resp.docs || [];
      var seen = {}, docs = [];
      keep.concat(got).forEach(function (x) {
        var id = x && x.identifier; if (!id || seen[id]) return; seen[id] = 1; docs.push(x);
      });
      var found = Number(resp.numFound || docs.length);
      iaState = { q: iaQ, docs: docs, found: found, err: "", at: new Date().toISOString(),
        page: iaPage, more: docs.length < Math.min(found, IA_MAX) && got.length > 0, loading: false };
      if (!append) iaCache[key] = iaState;
      clearTimeout(slowTimer); iaBusy = false; renderIa();
    })
    .catch(function (e) {
      clearTimeout(slowTimer); iaBusy = false;
      if (keep.length) { iaState.loading = false; iaState.more = false; iaState.err2 = String(e && e.message || e); renderIa(); return; }
      iaState = { q: iaQ, docs: [], found: 0, err: String(e && e.message || e), at: "", page: 1, more: false };
      renderIa();
    });
}
function iaNearBottom() {
  var d = document.documentElement;
  return (window.innerHeight + window.scrollY) > (d.scrollHeight - 700);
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
    h += '<div class="iacount">' + iaState.found.toLocaleString("en-US") + ' نتيجة' + (iaState.cached ? " · نسخة محفوظة في الصفحة" : "") + '</div>';
    h += '<div class="iagrid">' + iaState.docs.map(iaCard).join("") + '</div>';
    var shownN = iaState.docs.length, cap = Math.min(iaState.found, IA_MAX);
    h += '<div class="iaend">' + shownN.toLocaleString("en-US") + ' من ' + iaState.found.toLocaleString("en-US") + ' نتيجة'
      + (iaState.found > cap ? ' — أرشيف الإنترنت بيسلّم أول ' + IA_MAX.toLocaleString("en-US") + ' نتيجة بس' : '') + '</div>';
    if (iaState.loading) h += '<div class="status">بيجيب الدفعة الجديدة…</div>';
    else if (iaState.err2) h += '<div class="status">الدفعة الجديدة ما جاتش (' + iaEsc(iaState.err2) + '). كمّل نزول أو جرّب تاني.</div>';
    else if (!iaState.more && shownN < iaState.found) h += '<div class="status">وصلنا لآخر اللي archive.org بيرجّعه للبحث ده.</div>';
    else if (iaState.more) h += '<div class="iaend">كمّل نزول وهات الدفعة اللي بعدها.</div>';
  }
  h += '<div class="tn">البحث والقوائم من واجهات archive.org العامة (advancedsearch و metadata). الروابط بتودّي على اللي الأرشيف نفسه بيقدّمه، والصفحة مش بتنزّل حاجة من عندها. بنبعت بحث واحد لكل ضغطة، مش استعلامات متكررة.</div>';
  box.innerHTML = h;
  $$("#ia .iatypes button").forEach(function (b) { b.onclick = function () { iaType = (b.dataset.k && b.dataset.k === iaType) ? "" : b.dataset.k; iaRun(1); }; });
  $$("#ia .iasort button").forEach(function (b) { b.onclick = function () { iaSort = (b.dataset.s && b.dataset.s === iaSort) ? "relevance" : b.dataset.s; iaRun(1); }; });
  var go = document.getElementById("iago"); if (go) go.onclick = function () { iaRun(1); };
  var inp = document.getElementById("iaq");
  if (inp) inp.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); iaRun(1); } };
  if (!window.__iaScroll) {
    window.__iaScroll = true;
    window.addEventListener("scroll", function () {
      if (iaBusy || !iaState.more || iaState.q !== iaQ) return;
      var box = document.getElementById("ia");
      if (!box || !box.offsetParent) return;
      if (iaNearBottom()) iaRun((iaState.page || 1) + 1, true);
    }, { passive: true });
  }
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
      var pick = function (re) {
        for (var i = 0; i < files.length; i++) {
          var f = files[i], fmt = String(f.format || ""), nm = String(f.name || "");
          if (fmt) { if (re.test(fmt)) return f; } else if (re.test(nm)) { return f; }
        }
        return null;
      };
      var fv = pick(/mpeg4|h\.264|webm|ogg video|matroska|quicktime/i);
      var fa = fv ? null : pick(/mp3|ogg vorbis|flac|mpeg-4 audio|wave|wav|aac/i);
      var fp = (fv || fa) ? null : pick(/text pdf|pdf/i);
      var fi = (fv || fa || fp) ? null : pick(/jpeg|png|gif/i);
      var play = "";
      if (fv) play = '<div class="iaplay"><video controls playsinline preload="metadata" src="' + dl(fv) + '"></video></div>';
      else if (fa) play = '<div class="iaplay"><audio controls preload="metadata" src="' + dl(fa) + '"></audio></div>';
      else if (fp) play = '<div class="iaplay"><iframe src="' + dl(fp) + '" title="PDF" loading="lazy"></iframe></div>';
      else if (fi) play = '<div class="iaplay"><img src="' + dl(fi) + '" alt=""></div>';
      var shown = files.slice(0, 40);
      var rows = shown.map(function (f) {
        return '<div class="iaf">'
          + '<span class="iafn" dir="ltr">' + iaEsc(f.name) + '</span>'
          + '<span class="iafm">' + iaEsc(f.format || "") + (f.size ? " · " + iaSize(f.size) : "") + '</span>'
          + '<a href="' + IA_DL + encodeURIComponent(dl(f)) + '">⤓ تحميل</a></div>';
      }).join("");
      pv.innerHTML = '<div class="pvh"><span>📦 ' + iaEsc(m.title || id) + '</span><button id="pvx" aria-label="close">✕</button></div><div class="pvb">'
        + '<div class="pvt" dir="auto">' + iaEsc(m.title || id) + '</div>'
        + (m.description ? '<div class="pvd" dir="auto">' + iaEsc(String(m.description).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 280)) + '</div>' : '')
        + '<div class="iabody">'
        +   '<div class="iaplaywrap">' + play + '</div>'
        +   '<div class="iameta">' + iaMeta(m) + '</div>'
        +   '<div class="iafiles">'
        +     '<div class="iah">الملفات القابلة للتحميل (' + files.length + ')' + (files.length > shown.length ? ' — أول ' + shown.length : '') + '</div>'
        +     (rows || '<div class="status">' + (locked ? "ملفات العنصر ده محمية على archive.org، بتتقرا هناك بس ومش بتتحمّل من بره. تقدر تفتحه من اللينك اللي تحت." : "مفيش ملفات قابلة للتحميل في العنصر ده.") + '</div>')
        +     ((locked && rows) ? '<div class="pvm">🔒 ' + locked + ' ملف محمي في العنصر ده مش بيظهر هنا.</div>' : '')
        +     ((!rows && locked) ? '<div class="pvn"><a href="https://archive.org/details/' + encodeURIComponent(id) + '" target="_blank" rel="noopener noreferrer">افتح العنصر على archive.org</a></div>' : '')
        +     '<div class="pvn">التشغيل والتحميل بيعدّوا من Worker خاص بالموقع على نفس ملفات archive.org، فالصفحة ما بتسيبكش. الملفات المحمية على الأرشيف بتفضل محمية، ومفيش تنزيل جماعي.</div>'
        +   '</div>'
        + '</div></div>';
      document.getElementById("pvx").onclick = closePreview;
    })
    .catch(function (e) {
      pv.innerHTML = '<div class="pvh"><span>📦 ' + iaEsc(id) + '</span><button id="pvx" aria-label="close">✕</button></div><div class="pvb"><div class="status">مقدرتش أجيب بيانات العنصر (' + iaEsc(String(e && e.message || e)) + ').</div></div>';
      document.getElementById("pvx").onclick = closePreview;
    });
};
(function () { var ra = renderAll; renderAll = function () { ra(); try { renderIa(); } catch (e) {} }; })();
