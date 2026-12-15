'use strict';
const $=s=>document.querySelector(s);
const all=s=>Array.from(document.querySelectorAll(s));
const go=k=>location.href=k+'.html';
const menu=$('#menu');
if(menu){
 const sum=menu.querySelector('summary');
 menu.ontoggle=()=>sum.setAttribute('aria-label',menu.open?'Close menu':'Open menu');
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&menu.open){menu.open=false;sum.focus()}});
}
const txt=$('#dream');
if(txt){
 const dlg=$('dialog'), label=$('#example span');
 $('#example').onclick=()=>{
  if(txt.value.trim())dlg.showModal();
  else{txt.value=dlg.querySelector('p').textContent;txt.dispatchEvent(new Event('input'));txt.focus()}
 };
 dlg.querySelector('button').onclick=()=>dlg.close();
 txt.oninput=()=>{
  const form=$('.composer');
  label.textContent=txt.value.trim()?'Read an example':'Try an example';
  if(form.classList.contains('over')){
   $('#status').textContent=txt.value.length+' / 200 characters · Demo limit';
   form.querySelector('button[type=submit]').disabled=txt.value.length>200;
  }else if(form.classList.contains('error')){
   form.classList.remove('error');$('#status').textContent='';txt.removeAttribute('aria-invalid')
  }
 };
 if(location.hash==='#interpret')txt.focus({preventScroll:true});
}
all('form[data-next]').forEach(form=>form.onsubmit=ev=>{
 ev.preventDefault();
 if(txt&&!txt.value.trim()){
   $('#status').textContent='Describe your dream to continue.';form.classList.add('error');
   txt.setAttribute('aria-invalid','true');txt.focus();return
 }
 if(txt){
   const b=form.querySelector('button[type=submit]');b.disabled=true;b.textContent='Interpreting your dream…';
   setTimeout(()=>go(form.dataset.next),550)
 }else go(form.dataset.next)
});
if($('#lookup')){
 const words=[['Snake','Animals'],['Water','Nature'],['Teeth','Body']];
 function show(q,mode){
  q=q.trim();const hits=words.filter(([name,cat])=>mode==='letter'?name.startsWith(q):mode==='cat'?cat===q:name.toLowerCase().includes(q.toLowerCase()));
  const box=$('#matches');box.replaceChildren();
  const status=document.createElement('p');status.textContent=hits.length?'Results':mode==='letter'?'No published symbols begin with '+q+' yet.':'No symbols match “'+q+'”. Try another spelling or search for a shorter word.';box.append(status);
  const list=document.createElement('div');list.className='row';
  for(const [name] of hits){let a=document.createElement('a');a.href=name.toLowerCase()+'.html';a.textContent=name+' Dream Meaning';list.append(a)}
  const reset=document.createElement('a');reset.href='dictionary.html';reset.textContent='Clear search';list.append(reset);box.append(list);box.scrollIntoView({block:'nearest'});
 }
 $('#lookup').onsubmit=ev=>{ev.preventDefault();show($('#symbol').value)};
 all('[data-letter]').forEach(b=>b.onclick=()=>show(b.dataset.letter,'letter'));
 all('[data-cat]').forEach(b=>b.onclick=()=>show(b.dataset.cat,'cat'));
}
if($('#query')){
 $('#query').oninput=()=>{let visible=0;for(const item of all('.entry')){item.hidden=!item.textContent.toLowerCase().includes($('#query').value.toLowerCase());if(!item.hidden)visible++}$('#empty').hidden=!!visible};
 $('#sort').onchange=()=>all('.entry').reverse().forEach(it=>$('#list').append(it));
}
if($('#filter')){
 $('#filter').oninput=()=>{all('.item').forEach(it=>it.hidden=!it.textContent.toLowerCase().includes($('#filter').value.toLowerCase()));all('section').forEach(s=>s.hidden=!s.querySelector('.item:not([hidden])'))};
}
