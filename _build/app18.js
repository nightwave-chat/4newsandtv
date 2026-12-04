/* ---------- تحميل من يوتيوب (صوت MP3 / فيديو MP4) ---------- */
var DL_INSTANCES = ["https://cobaltapi.cjs.nz/", "https://rue-cobalt.xenon.zone/"];
var dlFmt = "mp3", dlQual = "128", dlBusy = false, dlLast = null;

function dlNorm(u) {
  u = String(u || "").trim();
  if (!u) return "";
  var m = u.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/|\/v\/)([A-Za-z0-9_-]{11})/);
  if (m) return "https://www.youtube.com/watch?v=" + m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(u)) return "https://www.youtube.com/watch?v=" + u;
  if (/^https?:\/\//i.test(u)) return u;
  return "";
}
function dlId(u) {
  var m = String(u || "").match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/|\/v\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}
function dlQualList() {
  return dlFmt === "mp3"
    ? [["320", "320 كيلوبت"], ["128", "128 كيلوبت"], ["64", "64 كيلوبت"]]
    : [["1080", '<bdi dir="ltr">1080p</bdi>'], ["720", '<bdi dir="ltr">720p</bdi>'], ["480", '<bdi dir="ltr">480p</bdi>'], ["360", '<bdi dir="ltr">360p</bdi>']];
}
function dlMsg(t, cls) {
  var m = $("#dlmsg");
  if (!m) return;
  m.className = "dlmsg" + (cls ? " " + cls : "");
  m.textContent = t || "";
}
function dlPickFmt(f) {
  if (dlBusy) return;
  dlFmt = f;
  dlQual = f === "mp3" ? "128" : "720";
  renderDlQuals();
  $$("#dl .dlseg").forEach(function (b) { b.classList.toggle("on", b.dataset.f === f); });
  dlMsg("");
}
function renderDlQuals() {
  var box = $("#dlqual");
  if (!box) return;
  box.innerHTML = dlQualList().map(function (q) {
    return '<button class="dlq' + (q[0] === dlQual ? " on" : "") + '" data-q="' + q[0] + '" onclick="dlPickQual(\'' + q[0] + '\')">' + q[1] + '</button>';
  }).join("");
}
function dlPickQual(q) {
  if (dlBusy) return;
  dlQual = q;
  renderDlQuals();
}
function dlBusyState(on, label) {
  dlBusy = on;
  var go = $("#dlgo");
  if (!go) return;
  go.disabled = !!on;
  go.textContent = on ? (label || "بيتحوّل…") : "تحويل";
}
function dlConvert() {
  if (dlBusy) return;
  var url = dlNorm($("#dlurl").value);
  if (!url) {
    dlMsg("اللينك مش مفهوم. الصق لينك فيديو من يوتيوب، زي https://youtu.be/xxxxxxxxxxx", "err");
    return;
  }
  var body = {
    url: url,
    downloadMode: dlFmt === "mp3" ? "audio" : "auto",
    filenameStyle: "basic"
  };
  if (dlFmt === "mp3") { body.audioFormat = "mp3"; body.audioBitrate = dlQual; }
  else { body.videoQuality = dlQual; }
  $("#dlres").innerHTML = "";
  dlLast = null;
  dlBusyState(true);
  dlMsg("بنجهّز الملف… الخدمة بتاخد من ثواني لحد نص دقيقة حسب طول الفيديو.", "");
  dlTry(0, body, url);
}
function dlTry(i, body, url) {
  if (i >= DL_INSTANCES.length) {
    dlBusyState(false);
    dlMsg("مقدرتش أوصل لسيرفر التحويل دلوقتي. الخدمة اللي بنستخدمها مجانية وممكن تبقى مشغولة. جرب تاني بعد دقيقة، ولو فضلت واقفة قولي وأنا أظبطها.", "err");
    return;
  }
  var ctl = (typeof AbortController !== "undefined") ? new AbortController() : null;
  var to = setTimeout(function () { if (ctl) ctl.abort(); }, 45000);
  fetch(DL_INSTANCES[i], {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify(body),
    signal: ctl ? ctl.signal : undefined
  }).then(function (r) {
    return r.json().catch(function () { return null; });
  }).then(function (j) {
    clearTimeout(to);
    if (j && (j.status === "tunnel" || j.status === "redirect" || j.status === "picker") && j.url) {
      dlShow(url, j);
      return;
    }
    var code = (j && j.error && j.error.code) || "";
    if (code === "error.api.content.video.unavailable" || code === "error.api.content.post.unavailable" || code === "error.api.link.unsupported" || code === "error.api.link.invalid") {
      dlBusyState(false);
      dlMsg(dlErrText(code), "err");
      return;
    }
    dlTry(i + 1, body, url);
  }).catch(function () {
    clearTimeout(to);
    dlTry(i + 1, body, url);
  });
}
function dlErrText(code) {
  if (code === "error.api.content.video.unavailable") return "الفيديو مش متاح: ممكن يكون خاص أو محذوف أو مقفول في بلدك.";
  if (code === "error.api.content.post.unavailable") return "المحتوى ده مش متاح للتحميل.";
  if (code === "error.api.link.unsupported") return "اللينك ده مش مدعوم. اللينكات المدعومة: يوتيوب، تيك توك، إنستجرام، إكس، ساوند كلاود وغيرهم.";
  if (code === "error.api.link.invalid") return "اللينك مش صح. اتأكد إنه لينك فيديو كامل.";
  if (code === "error.api.rate_exceeded") return "الخدمة مشغولة دلوقتي (عدد كبير من الطلبات). استنى دقيقة وجرب تاني.";
  return "التحويل فشل. جرب لينك تاني أو جرب بعد شوية.";
}
function dlSize(n) {
  n = parseInt(n, 10);
  if (!n || n <= 0) return "";
  if (n > 1048576) return (n / 1048576).toFixed(1) + " ميجا";
  return Math.round(n / 1024) + " كيلو";
}
function dlShow(url, j) {
  dlBusyState(false);
  dlMsg("الملف جاهز.", "ok");
  var name = j.filename || ("nightwave-" + dlFmt);
  var size = dlSize(j.filesize || j.estimatedContentLength);
  dlLast = { url: j.url, name: name };
  var kind = dlFmt === "mp3" ? "صوت MP3" : "فيديو MP4";
  var vid = dlId(url);
  var playHref = vid ? "https://www.youtube.com/embed/" + vid + "?autoplay=1&rel=0" : j.url;
  var playLabel = vid ? "شغّل الفيديو في تاب جديدة ▶" : "شغّل الملف في تاب جديدة ▶";
  var qtxt = dlFmt === "mp3" ? dlQual + " كيلوبت" : '<bdi dir="ltr">' + dlQual + 'p</bdi>';
  $("#dlres").innerHTML =
    '<div class="dlcard">' +
      '<div class="dlf" dir="ltr">' + esc(name) + '</div>' +
      '<div class="dlmeta">' + kind + ' · ' + qtxt + (size ? ' · ' + size : "") + '</div>' +
      '<div class="dlbtns">' +
        '<a class="dlbtn go" href="' + esc(j.url) + '" target="_blank" rel="noopener">تنزيل الملف ⤓</a>' +
        '<a class="dlbtn" href="' + esc(playHref) + '" target="_blank" rel="noopener">' + playLabel + '</a>' +
      '</div>' +
      '<div class="dlsrc">لينك الملف جاهز لمدة محدودة على سيرفر التحويل. لو وقف، اضغط تحويل تاني.</div>' +
    '</div>';
}
function dlReset() {
  if (dlBusy) return;
  $("#dlurl").value = "";
  $("#dlres").innerHTML = "";
  dlMsg("");
}
function renderDl() {
  var box = $("#dl");
  if (!box) return;
  box.setAttribute("dir", "rtl");
  box.innerHTML =
    '<div class="dlh"><span>تحميل من يوتيوب</span><span>صوت <bdi dir="ltr">MP3</bdi> أو فيديو <bdi dir="ltr">MP4</bdi></span></div>' +
    '<div class="dlw">' +
      '<div class="dlrow"><input id="dlurl" dir="ltr" inputmode="url" autocomplete="off" spellcheck="false" placeholder="الصق لينك الفيديو هنا"></div>' +
      '<div class="dlrow dlsegs">' +
        '<button class="dlseg on" data-f="mp3" onclick="dlPickFmt(\'mp3\')">صوت <bdi dir="ltr">MP3</bdi></button>' +
        '<button class="dlseg" data-f="mp4" onclick="dlPickFmt(\'mp4\')">فيديو <bdi dir="ltr">MP4</bdi></button>' +
      '</div>' +
      '<div class="dlrow" id="dlqual"></div>' +
      '<div class="dlrow dlacts"><button id="dlgo" class="dlgo" onclick="dlConvert()">تحويل</button><button class="dlclr" onclick="dlReset()">مسح</button></div>' +
      '<div id="dlmsg" class="dlmsg"></div>' +
    '</div>' +
    '<div id="dlres"></div>' +
    '<div class="dlnote">الصق لينك الفيديو، اختار صوت أو فيديو، دوس تحويل. بعد كده تقدر تنزّل الملف أو تشغّله في تاب جديدة على طول. التحميل بيحصل عن طريق خدمة تحويل مجانية (كوبالت)، مش عن طريق يوتيوب نفسه، فممكن تفشل لو الخدمة مضغوطة أو الفيديو مقفول. اللي بتعمله إنك بتنزّل محتوى ليك حق فيه، والمسؤولية عليك.</div>';
  renderDlQuals();
}
renderDl();
window.dlConvert=dlConvert;window.dlPickFmt=dlPickFmt;window.dlPickQual=dlPickQual;window.dlReset=dlReset;
