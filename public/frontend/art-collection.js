import {tab} from './integration-api.js';

export function illustrationAction(state,recent){
  const balance=state.imageAllowance;
  if(state.account && balance?.tier==='member' && !balance.remaining){
    return ['/dream-art?tab=mine','View my artwork','Your monthly image credits have been used.'];
  }
  if(state.account && balance?.tier==='free' && !balance.remaining && state.services.stripe){
    return ['/subscription','View image plans','You’ve used your free image.'];
  }
  const note=!state.account?'Your first image is free with Google sign-in.':
    balance?.tier==='member'?balance.remaining+' of '+balance.limit+' images left this month.':
    balance?.remaining?'Your first image is free.':'Your free image has been used.';
  if(recent)return ['/dream-interpretation?view=result','Open my reading',note];
  return [state.account?'/dream-art?tab=create':'/#interpret','Create Dream Art',note];
}

export function updateArtLinks(state){
  const recent=tab.get('result') && Number(tab.get('resultUntil'))>Date.now();
  const [href,label,note]=illustrationAction(state,recent);
  const intro=document.querySelector('.studio-welcome');
  intro.querySelector('.studio-credit').textContent=note;
  for(const a of document.querySelectorAll('[data-illustrate]')){
    a.href=href;
    a.querySelector('span').textContent=label;
  }
  if(href==='/dream-art?tab=mine'){
    intro.querySelector('a:not([data-illustrate])').remove();
  }else if(state.account && recent && href.includes('dream-interpretation')){
    const journal=document.createElement('a');
    journal.href='/dream-art?tab=create';
    journal.textContent='Choose from my journal';
    intro.querySelector('.row').append(journal);
  }
}

// The public collection remains usable independently of the account and gallery APIs.
export function setupArtCollection(){
  const root=document.querySelector('.studio-collection');
  if(!root)return;
  const cards=[...root.querySelectorAll('.print')];
  const load=root.querySelector('.studio-more button');
  const count=root.querySelector('[role=status]');
  const tabs=root.querySelectorAll('.studio-themes button');
  const viewer=document.querySelector('.studio-viewer');
  const feature=document.querySelector('.studio-feature');
  const cover=feature.querySelector('a');
  const works=feature.dataset.featured.split(' ').map(id=>cards.find(card=>card.dataset.artId===id));
  const controls=feature.querySelector('.feature-controls');
  const [prev,toggle,next]=controls.querySelectorAll('button');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let stopped=reduce.matches,featured=0,active=cards,position=0,rotator,visible=false;
  let matches=cards;

  function filter(selected,limit=9){
    const theme=selected.textContent;
    matches=cards.filter(c=>theme==='All'||c.dataset.themes.split(' ').includes(theme));
    for(const b of tabs)b.setAttribute('aria-pressed',String(b===selected));
    const showing=theme==='All'?matches.slice(0,limit):matches;
    for(const card of cards)card.hidden=!showing.includes(card);
    load.hidden=showing.length===matches.length;
    count.textContent=showing.length+' of '+matches.length+' illustrations';
  }
  for(const b of tabs)b.addEventListener('click',()=>filter(b));
  load.addEventListener('click',()=>{
    const firstHidden=matches.find(c=>c.hidden);
    filter(root.querySelector('.studio-themes [aria-pressed=true]'),cards.length);
    firstHidden?.querySelector('a').focus();
  });
  filter(tabs[0]);

  function schedule(){
    clearInterval(rotator);
    toggle.textContent=stopped?'▶':'Ⅱ';
    toggle.setAttribute('aria-label',stopped?'Play slideshow':'Pause slideshow');
    if(!stopped && visible && !document.hidden && !viewer.open)
      rotator=setInterval(()=>showFeature(1),8000);
  }
  function showFeature(delta){
    featured=(featured+delta+works.length)%works.length;
    const work=works[featured];
    const image=cover.querySelector('img');
    cover.href=work.querySelector('a').href;
    image.src=cover.href;
    cover.querySelector('strong').textContent=work.querySelector('h3').textContent;
    if(!reduce.matches)image.animate([{opacity:.45},{opacity:1}],{duration:580});
  }
  const stop=()=>{stopped=true;schedule();};
  prev.onclick=()=>{stop();showFeature(-1);};
  next.onclick=()=>{stop();showFeature(1);};
  toggle.onclick=()=>{stopped=!stopped;schedule();};
  feature.addEventListener('focusin',event=>{if(event.target!==toggle)stop();});
  reduce.addEventListener('change',()=>{if(reduce.matches)stop();});
  document.addEventListener('visibilitychange',schedule);
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();});
  observer.observe(feature);
  controls.hidden=false;
  schedule();

  function show(delta){
    position=(position+delta+active.length)%active.length;
    const card=active[position],title=card.querySelector('h3').textContent;
    const image=viewer.querySelector('img');
    image.alt=title;
    image.src=card.querySelector('a').href;
    viewer.querySelector('#studio-title').textContent=title;
    viewer.querySelector('.studio-story').replaceChildren(card.querySelector('.print-text').cloneNode(true));
    viewer.querySelector('.print-text').hidden=false;
    viewer.querySelector('.studio-nav').hidden=active.length===1;
    viewer.scrollTop=0;
  }
  function open(event,list,idx){
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    active=list;position=idx;
    show(0);
    viewer.showModal();
    schedule();
  }
  cover.addEventListener('click',event=>open(event,works,featured));
  for(const card of cards)card.querySelector('a').addEventListener('click',event=>open(event,matches,matches.indexOf(card)));
  viewer.querySelector('.studio-close').onclick=()=>viewer.close();
  viewer.querySelector('.studio-nav button').onclick=()=>show(-1);
  viewer.querySelector('.studio-nav button:last-child').onclick=()=>show(1);
  viewer.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft')show(-1);
    if(e.key==='ArrowRight')show(1);
  });
  viewer.addEventListener('close',schedule);
}
