/* ---------- ARCHIVE tab: search archive.org through its own public endpoints ---------- */
var iaQ = "", iaSort = "relevance", iaPage = 1, iaRows = 50, iaBusy = false;
var iaState = { q: "", docs: [], found: 0, err: "", at: "", page: 1 };
var iaCache = {};
var IA_MAX = 10000;
var IA_DL = "https://nightwave-live.emanoera2-3b7.workers.dev/dl?u=";
var IA_MV = "https://nightwave-live.emanoera2-3b7.workers.dev/media?u=";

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
var IA_FGROUPS = [
  { k: "mediatype", ar: "النوع", show: 8 },
  { k: "year", ar: "السنة", show: 8 },
  { k: "language", ar: "اللغة", show: 6 },
  { k: "collection", ar: "المجموعة", show: 6 },
  { k: "subject", ar: "الموضوع", show: 6 },
  { k: "creator", ar: "المصدر", show: 6 }
];
var IA_LANG = { "English": "eng", "Arabic": "ara", "Spanish": "spa", "French": "fre", "Persian": "per",
  "German": "ger", "Russian": "rus", "Italian": "ita", "Portuguese": "por", "Dutch": "dut", "Urdu": "urd",
  "Turkish": "tur", "Hebrew": "heb", "Hindi": "hin", "Greek": "gre", "Latin": "lat", "Chinese": "chi",
  "Japanese": "jpn", "Korean": "kor", "Bengali": "ben", "Indonesian": "ind", "Swedish": "swe", "Polish": "pol",
  "Ukrainian": "ukr", "Czech": "cze", "Danish": "dan", "Finnish": "fin", "Norwegian": "nor", "Romanian": "rum",
  "Hungarian": "hun", "Thai": "tha", "Vietnamese": "vie", "Tamil": "tam", "Malay": "may", "Swahili": "swa",
  "Pushto": "pus", "Pushtu": "pus", "Pashto": "pus", "Kurdish": "kur", "Sanskrit": "san", "Serbian": "srp",
  "Croatian": "hrv", "Bulgarian": "bul", "Catalan": "cat", "Armenian": "arm", "Georgian": "geo",
  "Azerbaijani": "aze", "Malayalam": "mal", "Telugu": "tel", "Kannada": "kan", "Gujarati": "guj",
  "Marathi": "mar", "Panjabi": "pan", "Punjabi": "pan", "Nepali": "nep", "Sinhalese": "sin", "Burmese": "bur",
  "Khmer": "khm", "Lao": "lao", "Tibetan": "tib", "Amharic": "amh", "Somali": "som", "Hausa": "hau",
  "Yoruba": "yor", "Zulu": "zul", "Afrikaans": "afr", "Esperanto": "epo", "Yiddish": "yid", "Tagalog": "tgl",
  "Filipino": "fil", "Slovenian": "slv", "Slovak": "slo", "Lithuanian": "lit", "Latvian": "lav",
  "Estonian": "est", "Icelandic": "ice", "Irish": "gle", "Welsh": "wel", "Albanian": "alb",
  "Macedonian": "mac", "Bosnian": "bos", "Mongolian": "mon", "Kazakh": "kaz", "Uzbek": "uzb", "Tajik": "tgk",
  "Belarusian": "bel", "Basque": "baq", "Galician": "glg", "Maltese": "mlt", "Haitian": "hat",
  "Multiple": "mul", "Unknown": "und", "No linguistic content": "zxx" };
var iaF = {}, iaFac = {}, iaFacOpen = false, iaShowAll = {};

function iaSelCount() {
  var n = 0; IA_FGROUPS.forEach(function (g) { n += (iaF[g.k] || []).length; }); return n;
}
function iaFilterQ(skip) {
  var parts = [];
  IA_FGROUPS.forEach(function (g) {
    var vals = iaF[g.k] || [];
    if (!vals.length || skip === g.k) return;
    parts.push("(" + vals.map(function (v) {
      var fld = g.k, val = String(v).replace(/"/g, "");
      if (g.k === "language") { var code = IA_LANG[val]; if (code) return 'language:' + code; }
      return fld + ':"' + val + '"';
    }).join(" OR ") + ")");
  });
  return parts.join(" AND ");
}
function iaQuery(skip) {
  var f = iaFilterQ(skip);
  return iaQ + (f ? " AND " + f : "");
}
function iaBackUrl(qstr, sort, page, rows) {
  var p = new URLSearchParams();
  p.set("user_query", qstr);
  p.set("hits_per_page", String(rows));
  p.set("page", String(page));
  p.set("client_url", "https://archive.org/search?query=" + qstr);
  if (sort === "downloads") p.set("sort", "downloads:desc");
  else if (sort === "newest") p.set("sort", "publicdate:desc");
  return "https://archive.org/services/search/beta/page_production/?" + p.toString();
}
function iaAggUrl(qstr) {
  var p = new URLSearchParams();
  p.set("user_query", qstr);
  p.set("hits_per_page", "0");
  p.set("aggregations_size", "12");
  p.set("client_url", "https://archive.org/search?query=" + qstr);
  return "https://archive.org/services/search/beta/page_production/?" + p.toString();
}
function iaOldUrl(qstr, sort, page, rows) {
  var p = new URLSearchParams();
  p.set("q", qstr);
  ["identifier", "title", "mediatype", "year", "creator", "downloads", "date", "subject"].forEach(function (f) { p.append("fl[]", f); });
  p.set("rows", String(rows));
  p.set("page", String(page));
  p.set("output", "json");
  if (sort === "downloads") p.append("sort[]", "downloads desc");
  if (sort === "newest") p.append("sort[]", "date desc");
  return "https://archive.org/advancedsearch.php?" + p.toString();
}
function iaNorm(f) {
  var t = f.title; if (Object.prototype.toString.call(t) === "[object Array]") t = t[0];
  var cr = f.creator; if (Object.prototype.toString.call(cr) === "[object Array]") cr = cr.join(" · ");
  var yr = f.year || (f.date ? String(f.date).slice(0, 4) : "");
  return { identifier: f.identifier, title: t || f.identifier, creator: cr || "", mediatype: f.mediatype || "", year: yr, date: f.date || "", downloads: f.downloads || 0 };
}
function iaFacFetch() {
  var list = [iaQuery()];
  IA_FGROUPS.forEach(function (g) { if ((iaF[g.k] || []).length) list.push(iaQuery(g.k)); });
  var uniq = [];
  list.forEach(function (u) { if (uniq.indexOf(u) < 0) uniq.push(u); });
  uniq.forEach(function (u) {
    if (iaFac[u] && (Date.now() - iaFac[u].at) < 600000) return;
    fetch(iaAggUrl(u), { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var b = d && d.response && d.response.body; if (!b) return;
        iaFac[u] = { agg: b.aggregations || {}, titles: b.collection_titles || {}, at: Date.now() };
        renderIaFacets();
      })
      .catch(function () {});
  });
}
function iaRun(page) {
  var q = (document.getElementById("iaq") || {}).value;
  if (q != null) iaQ = q;
  iaQ = String(iaQ || "").trim();
  if (!iaQ) { iaState = { q: "", docs: [], found: 0, err: "", at: "", page: 1 }; renderIa(); return; }
  if (iaBusy) return;
  iaPage = Math.max(1, page || 1);
  var qstr = iaQuery();
  var key = qstr + "|" + iaSort + "|" + iaPage;
  if (iaCache[key]) {
    var c = iaCache[key];
    iaState = { q: qstr, docs: c.docs, found: c.found, err: "", at: c.at, page: c.page, cached: true };
    renderIa(); iaTop(); return;
  }
  iaBusy = true;
  var prevDocs = (iaState.q === qstr) ? (iaState.docs || []) : [];
  iaState = { q: qstr, docs: prevDocs, found: iaState.q === qstr ? iaState.found : 0, err: "", at: iaState.at, page: iaPage, loading: true, slow: false };
  renderIa();
  iaFacFetch();
  var slowTimer = setTimeout(function () {
    if (iaBusy && iaState.loading) { iaState.slow = true; renderIa(); }
  }, 9000);
  fetch(iaBackUrl(qstr, iaSort, iaPage, iaRows), { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (d) {
      var b = d && d.response && d.response.body;
      if (!b || !b.hits) throw new Error("bad");
      var docs = (b.hits.hits || []).map(function (h) { return iaNorm(h.fields || {}); }).filter(function (x) { return !!x.identifier; });
      var found = Number(b.hits.total || docs.length);
      iaState = { q: qstr, docs: docs, found: found, err: "", at: new Date().toISOString(), page: iaPage, loading: false };
      iaCache[key] = { docs: docs, found: found, at: iaState.at, page: iaPage };
      clearTimeout(slowTimer); iaBusy = false; renderIa(); iaTop();
    })
    .catch(function () {
      fetch(iaOldUrl(qstr, iaSort, iaPage, iaRows), { headers: { Accept: "application/json" } })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (d) {
          var resp = (d && d.response) || {};
          var docs = (resp.docs || []).filter(function (x) { return x && x.identifier; }).map(iaNorm);
          var found = Number(resp.numFound || docs.length);
          iaState = { q: qstr, docs: docs, found: found, err: "", at: new Date().toISOString(), page: iaPage, loading: false };
          iaCache[key] = { docs: docs, found: found, at: iaState.at, page: iaPage };
          clearTimeout(slowTimer); iaBusy = false; renderIa(); iaTop();
        })
        .catch(function (e2) {
          clearTimeout(slowTimer); iaBusy = false;
          iaState = { q: qstr, docs: [], found: 0, err: String(e2 && e2.message || e2), at: "", page: iaPage };
          renderIa();
        });
    });
}
function iaTop() {
  var box = document.getElementById("ia"); if (!box) return;
  var y = box.getBoundingClientRect().top + window.scrollY - 56;
  window.scrollTo(0, y > 0 ? y : 0);
}
function iaPager(pages) {
  if (!pages || pages < 2) return "";
  var cur = iaState.page || 1;
  return '<div class="iapages">'
    + '<button data-p="1"' + (cur <= 1 ? " disabled" : "") + '>الأولى</button>'
    + '<button data-p="' + (cur - 1) + '"' + (cur <= 1 ? " disabled" : "") + '>السابق</button>'
    + '<span>صفحة ' + cur.toLocaleString("en-US") + ' من ' + pages.toLocaleString("en-US") + '</span>'
    + '<button data-p="' + (cur + 1) + '"' + (cur >= pages ? " disabled" : "") + '>التالي</button>'
    + '<button data-p="' + pages + '"' + (cur >= pages ? " disabled" : "") + '>الأخيرة</button>'
    + '</div>';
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
function renderIaFacets() {
  var box = document.getElementById("iafpanel"); if (!box) return;
  if (!iaQ) { box.innerHTML = ""; return; }
  var full = iaFac[iaQuery()];
  if (!full) { box.innerHTML = '<div class="iafhead">تصفية النتايج</div><div class="iafnone">بنجيب الفلاتر…</div>'; return; }
  var h = '<div class="iafhead">تصفية النتايج</div>';
  IA_FGROUPS.forEach(function (g) {
    var src = iaFac[iaQuery(g.k)] || full;
    var bk = (src.agg || {})[g.k];
    var buckets = (bk && bk.buckets) || [];
    var sel = iaF[g.k] || [];
    if (!buckets.length && !sel.length) return;
    var all = buckets.slice();
    sel.forEach(function (v) {
      if (!all.some(function (b) { return String(b.key) === String(v); })) all.push({ key: v, doc_count: null });
    });
    var lim = iaShowAll[g.k] ? all.length : g.show;
    h += '<div class="iafg"><div class="iafgt">' + g.ar + '</div>';
    h += all.slice(0, lim).map(function (b) {
      var v = String(b.key);
      var on = sel.indexOf(v) >= 0;
      var label = v;
      if (g.k === "mediatype") label = iaTypeAr(v);
      else if (g.k === "collection" && src.titles && src.titles[v]) label = src.titles[v];
      var cnt = (b.doc_count == null) ? "" : '<span class="iafcount">' + Number(b.doc_count).toLocaleString("en-US") + '</span>';
      return '<label class="iafrow' + (on ? " on" : "") + '"><input type="checkbox" data-g="' + g.k + '" data-v="' + iaEsc(v) + '"' + (on ? " checked" : "") + '><span class="iafname" dir="auto">' + iaEsc(label) + '</span>' + cnt + '</label>';
    }).join("");
    if (all.length > g.show) h += '<button class="iafmore" data-g="' + g.k + '">' + (iaShowAll[g.k] ? "أقل" : "الباقي (" + (all.length - g.show) + ")") + '</button>';
    h += '</div>';
  });
  if (iaSelCount()) h += '<button class="iafclear" id="iafclear">امسح كل الفلاتر (' + iaSelCount() + ')</button>';
  box.innerHTML = h;
  $$("#iafpanel input[type=checkbox]").forEach(function (c) {
    c.onchange = function () {
      var g = c.getAttribute("data-g"), v = c.getAttribute("data-v");
      var arr = iaF[g] || (iaF[g] = []);
      var i = arr.indexOf(v);
      if (i >= 0) arr.splice(i, 1); else arr.push(v);
      if (!arr.length) delete iaF[g];
      if (window.innerWidth <= 860) iaFacOpen = false;
      iaRun(1);
    };
  });
  $$("#iafpanel .iafmore").forEach(function (b) { b.onclick = function () { iaShowAll[b.getAttribute("data-g")] = !iaShowAll[b.getAttribute("data-g")]; renderIaFacets(); }; });
  var cl = document.getElementById("iafclear");
  if (cl) cl.onclick = function () { iaF = {}; iaRun(1); };
}
function renderIa() {
  var box = document.getElementById("ia"); if (!box) return;
  var sorts = [["relevance", "الأقرب"], ["downloads", "الأكثر تحميلًا"], ["newest", "الأحدث"]].map(function (s) {
    return '<button data-s="' + s[0] + '" class="' + (iaSort === s[0] ? "on" : "") + '">' + s[1] + '</button>';
  }).join("");
  var nsel = iaSelCount();
  var h = '<div class="iahead">📚 بحث في أرشيف الإنترنت <span>archive.org</span></div>'
    + '<div class="iabar"><input id="iaq" type="search" placeholder="اكتب كلمة أو عبارة… مثال: old cairo photos" value="' + iaEsc(iaQ) + '" autocomplete="off" spellcheck="false"><button id="iago">ابحث</button></div>'
    + '<div class="iasort">ترتيب: ' + sorts + '</div>'
    + '<div class="ialay">'
    + '<aside class="iafpanel' + (iaFacOpen ? " on" : "") + '" id="iafpanel"></aside>'
    + '<div class="iamain">'
    + '<button class="iaftog" id="iaftog">الفلاتر' + (nsel ? ' <b>' + nsel + '</b>' : '') + '</button>';
  var hasDocs = !!(iaState.docs && iaState.docs.length);
  if (iaState.loading) h += '<div class="status">' + (hasDocs ? 'بيجيب الصفحة اللي بعدها…' : 'بيدوّر في archive.org…') + (iaState.slow ? ' البحث بياخد وقت أكتر من المعتاد، سيب الصفحة مفتوحة شوية.' : '') + '</div>';
  if (iaState.err) h += '<div class="status">البحث ما اشتغلش (' + iaEsc(iaState.err) + '). جرّب تاني بعد شوية.</div>';
  else if (!hasDocs && !iaState.loading) h += '<div class="status">' + (iaState.q ? "مفيش نتايج للبحث ده" + (nsel ? " بالفلاتر المختارة" : "") + ". جرّب كلمة أوسع أو شيل بعض الفلاتر." : "اكتب كلمة فوق وابدأ البحث.") + '</div>';
  if (hasDocs) {
    var reach = Math.min(iaState.found, IA_MAX);
    var pages = Math.max(1, Math.ceil(reach / iaRows));
    var from = (iaState.page - 1) * iaRows + 1;
    var to = from + iaState.docs.length - 1;
    if (!iaState.loading) {
      h += '<div class="iacount">بتبيّن ' + from.toLocaleString("en-US") + ' - ' + to.toLocaleString("en-US") + ' من ' + reach.toLocaleString("en-US") + (iaState.cached ? " · نسخة محفوظة في الصفحة" : "") + '</div>';
      h += iaPager(pages);
    }
    h += '<div class="iagrid">' + iaState.docs.map(iaCard).join("") + '</div>';
    if (!iaState.loading) {
      h += iaPager(pages);
      if (iaState.found > IA_MAX) h += '<div class="status">البحث ده فيه ' + iaState.found.toLocaleString("en-US") + ' نتيجة، وأرشيف الإنترنت بيرجّع أول ' + IA_MAX.toLocaleString("en-US") + ' منها بس للبحث الواحد. ضيّق البحث لو محتاج أقدم من كده.</div>';
    }
  }
  h += '</div></div>';
  h += '<div class="tn">الروابط والملفات بتودّي على اللي archive.org نفسه بيقدّمه.</div>';
  box.innerHTML = h;
  $$("#ia .iasort button").forEach(function (b) { b.onclick = function () { iaSort = (b.getAttribute("data-s") && b.getAttribute("data-s") === iaSort) ? "relevance" : b.getAttribute("data-s"); iaRun(1); }; });
  var go = document.getElementById("iago"); if (go) go.onclick = function () { iaRun(1); };
  var inp = document.getElementById("iaq");
  if (inp) inp.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); iaRun(1); } };
  var tog = document.getElementById("iaftog");
  if (tog) tog.onclick = function () {
    iaFacOpen = !iaFacOpen;
    var p = document.getElementById("iafpanel");
    if (p) p.classList.toggle("on", iaFacOpen);
    tog.classList.toggle("on", iaFacOpen);
  };
  $$("#ia .iapages button").forEach(function (b) { b.onclick = function () { var p = Number(b.getAttribute("data-p")); if (p >= 1) iaRun(p); }; });
  $$("#ia .iac").forEach(function (c) { c.onclick = function () { openIaItem(c.getAttribute("data-id")); }; });
  renderIaFacets();
}

function iaFs() {
  return '<button type="button" class="iafs" aria-label="ملء الشاشة" title="ملء الشاشة">⛶</button>';
}
function iaFsWire() {
  $$("#pv .iafs").forEach(function (b) {
    b.onclick = function (e) {
      e.preventDefault(); e.stopPropagation();
      var box = b.parentNode;
      if (!box) return;
      var doc = document;
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        (doc.exitFullscreen || doc.webkitExitFullscreen || function () {}).call(doc);
        return;
      }
      var req = box.requestFullscreen || box.webkitRequestFullscreen || box.msRequestFullscreen;
      if (req) { try { req.call(box); } catch (err) {} return; }
      var v = box.querySelector("video");
      if (v && v.webkitEnterFullscreen) { v.webkitEnterFullscreen(); return; }
      b.style.display = "none";
    };
  });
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
      var raw = function (f) { return "https://archive.org/download/" + encodeURIComponent(id) + "/" + f.name.split("/").map(encodeURIComponent).join("/"); };
      var dl = raw;
      var mv = function (f) { return IA_MV + encodeURIComponent(raw(f)); };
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
      if (fv) play = '<div class="iaplay">' + iaFs() + '<video controls playsinline preload="metadata" src="' + mv(fv) + '"></video></div>';
      else if (fa) play = '<div class="iaplay">' + iaFs() + '<audio controls preload="metadata" src="' + mv(fa) + '"></audio></div>';
      else if (fp) play = '<div class="iaplay">' + iaFs() + '<iframe src="' + mv(fp) + '" title="PDF" loading="lazy" allowfullscreen></iframe></div>';
      else if (fi) play = '<div class="iaplay">' + iaFs() + '<img src="' + mv(fi) + '" alt=""></div>';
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
        +     '<div class="pvn">الملفات المحمية على الأرشيف بتفضل محمية، ومفيش تنزيل جماعي.</div>'
        +   '</div>'
        + '</div>'
        + '<div class="iarel" id="iarel"><div class="iarelh">عناصر قريبة من ده <span>من أرشيف الإنترنت نفسه</span></div><div class="iarelg" id="iarelg"></div></div>'
        + '</div>';
      document.getElementById("pvx").onclick = window.nwCloseIa || closePreview;
      iaFsWire();
      try { if (history.pushState) history.pushState({ iaid: id }, "", "#item=" + encodeURIComponent(id)); } catch (e) {}
      try { if (window.nwIaRel) window.nwIaRel(id, m); } catch (e) {}
    })
    .catch(function (e) {
      pv.innerHTML = '<div class="pvh"><span>📦 ' + iaEsc(id) + '</span><button id="pvx" aria-label="close">✕</button></div><div class="pvb"><div class="status">مقدرتش أجيب بيانات العنصر (' + iaEsc(String(e && e.message || e)) + ').</div></div>';
      document.getElementById("pvx").onclick = closePreview;
    });
};
(function () { var ra = renderAll; renderAll = function () { ra(); try { renderIa(); } catch (e) {} }; })();
