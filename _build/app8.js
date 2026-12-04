/* ---------- boot ---------- */
renderPapers();renderEvents();renderSec();
window.evSetFilter=evSetFilter;window.refreshEvents=refreshEvents;window.openSec=openSec;renderTimeChips();buildCats();buildSrcBar();renderAll();
refresh();loadMarkets();loadWeather();loadQuakes();
setInterval(refresh,60000);
setInterval(loadMarkets,60000);
setInterval(loadWeather,600000);
setInterval(loadQuakes,300000);
setInterval(renderAll,60000);
setInterval(tickAgo,1000);
})();
