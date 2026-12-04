import io
a7 = open('app7.js', encoding='utf-8').read()
add = (
 'var lastUpdate=0;\n'
 'function agoWord(s){return s<60?s+" sec":(s<3600?Math.floor(s/60)+" min":Math.floor(s/3600)+" h")}\n'
 'function tickAgo(){var e=document.getElementById("lastup");if(!e)return;if(!lastUpdate){e.textContent="-";return}e.textContent="last update "+agoWord(Math.max(0,Math.floor((Date.now()-lastUpdate)/1000)))}\n'
)
a7 = a7.replace('function refresh(){', add + 'function refresh(){', 1)
a7 = a7.replace('buildSrcBar();renderAll();', 'lastUpdate=Date.now();buildSrcBar();renderAll();tickAgo();', 1)
open('app7.js', 'w', encoding='utf-8').write(a7)
a8 = open('app8.js', encoding='utf-8').read()
a8 = a8.replace('setInterval(renderAll,60000);', 'setInterval(renderAll,60000);\nsetInterval(tickAgo,1000);', 1)
open('app8.js', 'w', encoding='utf-8').write(a8)
print('tickAgo in app7:', a7.count('tickAgo'), 'in app8:', a8.count('tickAgo'))
