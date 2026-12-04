/* ---------- boot ---------- */
renderPapers();renderEvents();renderSec();renderMoon();renderSky();renderPagan();renderHalt();renderTrends();renderAdab();renderSports();loadSports();setInterval(loadSports,60000);
window.evSetFilter=evSetFilter;window.refreshEvents=refreshEvents;window.openSec=openSec;window.openPagan=openPagan;window.moonDisc=moonDisc;window.openHalt=openHalt;window.refreshTrends=refreshTrends;window.openAdab=openAdab;window.refreshAdab=refreshAdab;renderTimeChips();buildCats();buildSrcBar();renderAll();
refresh();loadMarkets();loadWeather();loadQuakes();
setInterval(refresh,60000);
setInterval(loadMarkets,60000);
setInterval(loadWeather,600000);
setInterval(loadQuakes,300000);
setInterval(renderAll,60000);
setInterval(tickAgo,1000);
})();
