
/* ---------- one refresh button, every data tab ---------- */
window.nwRefreshTab = function () {
  var cur = window.nwCurTab ? window.nwCurTab() : "";
  if (cur === "music" && typeof muLoad === "function") {
    try { muState.loaded = false; muState.busy = false; muLoad(); } catch (e) {}
  }
  if (cur === "ia" && typeof iaRun === "function") {
    try { iaCache = {}; iaFac = {}; } catch (e) {}
    try { var q = document.getElementById("iaq"), go = document.getElementById("iago"); if (q && q.value.trim() && go) { go.click(); } else if (q && q.value.trim()) { iaRun(1); } } catch (e) {}
  }
  if (cur === "top") {
    try {
      window.SITES = undefined; window.KWSTAMP = "";
      fetch("keywords.js?t=" + Date.now()).then(function (r) { return r.text(); }).then(function (txt) {
        var sm = /var \w*STAMP="([^"]+)"/.exec(txt);
        var cur = (typeof KWSTAMP !== "undefined") ? KWSTAMP : "";
        if (sm && sm[1] >= cur) { (0, eval)(txt); try { renderTop(); } catch (e) {} }
      }).catch(function () {});
      if (typeof topLoadSites === "function") { topSitesBusy = false; topLoadSites(function () { try { renderTop(); } catch (e) {} }); }
    } catch (e) {}
  }
};
