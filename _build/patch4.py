s = open('app9.js', encoding='utf-8').read()
# mark papers that have an official in-page viewer page we can try to frame
s = s.replace('{n:"اليوم السابع",sub:"العدد اليومي PDF",type:"page",url:"https://www.youm7.com/Section/%D8%A7%D9%84%D8%B9%D8%AF%D8%AF-%D8%A7%D9%84%D9%8A%D9%88%D9%85%D9%89-PDF/356/1",note:"قسم العدد اليومي PDF على موقع اليوم السابع."}',
 '{n:"اليوم السابع",sub:"العدد اليومي PDF",type:"page",frame:"https://m2.youm7.com/%D8%A7%D9%84%D8%B9%D8%AF%D8%AF-%D8%A7%D9%84%D9%8A%D9%88%D9%85%D9%89-PDF-356",url:"https://www.youm7.com/Section/%D8%A7%D9%84%D8%B9%D8%AF%D8%AF-%D8%A7%D9%84%D9%8A%D9%88%D9%85%D9%89-PDF/356/1",note:"قسم العدد اليومي PDF على موقع اليوم السابع."}')
s = s.replace('{n:"الشروق",sub:"أعداد الجريدة PDF",type:"page",url:"https://www.shorouknews.com/pdf/default.aspx"',
 '{n:"الشروق",sub:"أعداد الجريدة PDF",type:"page",frame:"https://www.shorouknews.com/pdf/default.aspx",url:"https://www.shorouknews.com/pdf/default.aspx"')
s = s.replace('{n:"الدستور",sub:"الدستور الورقي",type:"page",url:"https://www.dostor.org/custom/digital/"',
 '{n:"الدستور",sub:"الدستور الورقي",type:"page",frame:"https://www.dostor.org/custom/digital/",url:"https://www.dostor.org/custom/digital/"')
s = s.replace('{n:"الجمهورية",sub:"العدد الورقي",type:"page",url:"https://algomhuria.gomhuriaonline.com/"',
 '{n:"الجمهورية",sub:"العدد الورقي",type:"page",frame:"https://algomhuria.gomhuriaonline.com/",url:"https://algomhuria.gomhuriaonline.com/"')
old_open = s[s.index('function openPaper(p){'):]
new_open = '''function openPaper(p){
  var u=paperURL(p);
  var box=$("#ppv");
  box.classList.add("on");
  var head='<div class="pvh"><span>'+esc(p.n)+'</span><span style="color:var(--dim2)">'+esc(p.sub)+'</span><button id="ppx">✕</button></div>';
  var body='<div class="ppb"><div class="ppn">'+esc(p.note)+'</div>'+
    '<a class="pva" href="'+esc(u)+'" target="_blank" rel="noopener">افتح على موقع '+esc(p.n)+' ↗</a>'+
    '<div class="ppurl">'+esc(u)+'</div></div>';
  if(p.frame){
    box.innerHTML=head+'<div class="pframe"><iframe src="'+esc(p.frame)+'" referrerpolicy="no-referrer"></iframe></div>'+
      '<div class="pfb">لو الإطار فوق فاضي، الصحيفة بتمنع العرض جوه الصفحة. '+
      '<a href="'+esc(u)+'" target="_blank" rel="noopener">افتح العدد على موقع '+esc(p.n)+' ↗</a></div>';
  }else{
    box.innerHTML=head+body;
  }
  $("#ppx").onclick=function(){box.classList.remove("on");box.innerHTML=""};
}
'''
s = s.replace(old_open, new_open)
open('app9.js', 'w', encoding='utf-8').write(s)
print('frame:' , s.count('frame:"'))
