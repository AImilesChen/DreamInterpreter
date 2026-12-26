import {uiLabel} from './ui-label.js';
import {tab} from './integration-api.js';
import {pageLocale,translatedPath} from './locale.js';
import {translate} from './zh.js';

export function illustrationAction(state,recent){
  const balance=state.imageAllowance;
  if(state.account && balance?.tier==='member' && !balance.remaining){
    return ['/dream-art?tab=mine',uiLabel('View my artwork')];
  }
  if(state.account && balance?.tier==='free' && !balance.remaining && state.services.stripe){
    return ['/subscription',uiLabel('View image plans')];
  }
  if(recent)return ['/dream-interpretation?view=result',uiLabel('Open my reading')];
  return [state.account?'/dream-art?tab=create':'/#interpret',uiLabel('Create Dream Art')];
}

export function updateArtLinks(state){
  const recent=tab.get('result') && Number(tab.get('resultUntil'))>Date.now();
  const [href,label]=illustrationAction(state,recent);
  const intro=document.querySelector('.studio-welcome');
  for(const a of document.querySelectorAll('[data-illustrate]')){
    a.href=translatedPath(href);
    a.querySelector('span').textContent=translate(label);
  }
  if(href==='/dream-art?tab=mine'){
    intro.querySelector('a:not([data-illustrate])')?.remove();
  }else if(state.account && recent && href.includes('dream-interpretation')){
    const journal=document.createElement('a');
    journal.href=translatedPath('/dream-art?tab=create');
    journal.textContent=translate('Choose from my journal');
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
  const feature=document.querySelector('.studio-feature');
  const cover=feature.querySelector('a');
  const works=feature.dataset.featured.split(' ').map(id=>cards.find(card=>card.dataset.artId===id));
  const controls=feature.querySelector('.feature-controls');
  const [prev,toggle,next]=controls.querySelectorAll('button');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let stopped=reduce.matches,featured=0,rotator,visible=false;
  let matches=cards;

  function filter(selected,limit=12){
    const theme=selected.dataset.theme||selected.textContent;
    matches=cards.filter(c=>theme==='All'||c.dataset.themes.split(' ').includes(theme));
    for(const b of tabs)b.setAttribute('aria-pressed',String(b===selected));
    const showing=theme==='All'?matches.slice(0,limit):matches;
    for(const card of cards)card.hidden=!showing.includes(card);
    load.hidden=showing.length===matches.length;
    count.textContent=pageLocale()==='zh'?`显示 ${showing.length} 张，共 ${matches.length} 张画作`:pageLocale()==='pt'?showing.length+' de '+matches.length+(matches.length===1?' obra':' obras'):pageLocale()==='fr'?showing.length+' sur '+matches.length+(matches.length>1?' œuvres':' œuvre'):pageLocale()==='ja'?'全'+matches.length+'枚中'+showing.length+'枚を表示':pageLocale()==='de'?showing.length+' von '+matches.length+' Bildern':pageLocale()==='es'?showing.length+' de '+matches.length+' imágenes':showing.length+' of '+matches.length+' illustrations';
  }
  for(const b of tabs)b.addEventListener('click',()=>filter(b));
  load.addEventListener('click',()=>{
    const firstHidden=matches.find(c=>c.hidden);
    filter(root.querySelector('.studio-themes [aria-pressed=true]'),cards.length);
    firstHidden?.querySelector('a').focus();
  });
  const fromMap=[...tabs].find(b=>'#theme-'+(b.dataset.theme||b.textContent).toLowerCase()===location.hash);
  filter(fromMap||tabs[0]);
  if(fromMap)root.scrollIntoView({block:'start'});

  function schedule(){
    clearInterval(rotator);
    toggle.textContent=stopped?'▶':'Ⅱ';
    toggle.setAttribute('aria-label',translate(stopped?uiLabel('Play slideshow'):uiLabel('Pause slideshow')));
    if(!stopped && visible && !document.hidden)
      rotator=setInterval(()=>showFeature(1),8000);
  }
  function showFeature(delta){
    featured=(featured+delta+works.length)%works.length;
    const work=works[featured];
    const image=cover.querySelector('img');
    cover.href=work.querySelector('a').href;
    image.alt=work.querySelector('img').alt;
    image.src=work.querySelector('a').dataset.image;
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

}
