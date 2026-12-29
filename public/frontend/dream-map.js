import {ptName} from './portuguese-symbols.js';
import {frName} from './french-symbols.js';
import {jaName} from './japanese-symbols.js';
import {deName} from './german-symbols.js';
import {esName} from './spanish-symbols.js';
import {uiLabel} from './ui-label.js';
import {symbolNames} from './chinese-symbols.js';
import {api,resource,tab} from './integration-api.js';
import {element as el,link,formatDate} from './dom.js';
import {countries,symbolName} from './gallery-options.js';
import {globe} from './globe.js';
import {formatLocale,pageLocale,translatedPath} from './locale.js';
import {translate} from './zh.js';

const get=id=>document.getElementById('dm-'+id);
const locale=pageLocale();
const names=new Intl.DisplayNames([locale==='zh'?'zh-Hans':pageLocale()],{type:'region'});
const englishNames=new Intl.DisplayNames(['en'],{type:'region'});
const name=c=>names.of(c);
const sorted=[...countries].sort((a,b)=>name(a).localeCompare(name(b),formatLocale()));
const panel=get('list'),card=get('card'),input=get('find'),results=get('results');
const mobile=matchMedia('(max-width:820px)');
if(matchMedia('(pointer: coarse)').matches)get('hint').querySelector('span').textContent=translate('Rotate with two fingers');
const saved=history.state?.dreamMap;
const initial=new URLSearchParams(location.search).get('country');
let country=countries.includes(initial)?initial:'';
let data,earth,version=0,request=0,previewId='',opener,nearby=saved?.nearby,offset=0,attempt=0;
function button(text,fn,cls='dm-link'){
  const b=el('button',translate(text),cls);
  b.onclick=fn;return b;
}
function closeButton(fn){
  const b=button('×',fn,'dm-close');
  b.setAttribute('aria-label',translate('Close panel'));return b;
}
function reveal(node){
  if(mobile.matches)node.scrollIntoView({block:'nearest'});
}
function close(focus=false){
  previewId='';card.hidden=true;card.replaceChildren();earth?.highlight('');
  if(focus)opener?.focus();
}
function setURL(){
  history.replaceState({...history.state,dreamMap:null},'',translatedPath('/dream-map'+(country?'?country='+country:'')));
}
const directory=get('places-list'),expand=get('expand');
const featured=Array.from(directory.children,a=>a.dataset.country);
let expanded=!!saved?.expanded;
function updateDirectory(){
  const counts=new Map(data?.countries.map(row=>[row.country,row.count]));
  const available=[...counts.keys()];
  const codes=expanded?sorted:[...new Set([...available,...featured])].slice(0,featured.length);
  if(country&&!codes.includes(country))codes[codes.length-1]=country;
  get('directory-note').textContent=translate(available.length
    ?uiLabel('Counts show public dreams. Choose a place to read its latest stories.')
    :uiLabel('Choose a place to see its location on the globe and any public dreams shared there.'));
  expand.hidden=false;
  expand.textContent=expanded?translate('Show fewer ↑'):locale==='zh'?'查看全部 '+sorted.length+' 个地区 ↓':uiLabel('View all ')+sorted.length+' ↓';
  expand.setAttribute('aria-expanded',String(expanded));
  const focused=directory.contains(document.activeElement)?document.activeElement.dataset.country:null;
  directory.replaceChildren(...codes.map(c=>{
    const a=link('/dream-map?country='+c,name(c));
    a.dataset.country=c;
    if(c===country)a.setAttribute('aria-current','true');
    if(counts.has(c))a.append(el('span',counts.get(c).toLocaleString(formatLocale())));
    return a;
  }));
  if(focused)directory.querySelector('[data-country="'+focused+'"]')?.focus({preventScroll:true});
}
expand.onclick=()=>{expanded=!expanded;updateDirectory();directory.scrollTop=0;};
for(const a of document.querySelectorAll('a[href="#dm-directory"]')){
  a.onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    get('directory').scrollIntoView({block:'start'});
    expand.focus({preventScroll:true});
  };
}
directory.onclick=e=>{
  const a=e.target.closest('[data-country]');
  if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
  e.preventDefault();select(a.dataset.country);
  (mobile.matches?document.querySelector('.dm-panel'):document.querySelector('.dm-grid')).scrollIntoView({block:'center'});
};
function select(code,group){
  close();nearby=group;country=code;
  input.value='';results.hidden=true;setURL();updateDirectory();
  earth?.focus(code,!group);
  render();panel.focus({preventScroll:true});reveal(document.querySelector('.dm-panel'));
}
function search(){
  const q=input.value.trim().toLowerCase();
  const hits=sorted.filter(c=>name(c).toLowerCase().includes(q)||englishNames.of(c).toLowerCase().includes(q)||c.toLowerCase()===q);
  if(q)hits.sort((a,b)=>Number(b.toLowerCase()===q)-Number(a.toLowerCase()===q));
  results.replaceChildren(...hits.map(c=>{
    const b=button(name(c),()=>select(c));
    const row=data?.countries.find(item=>item.country===c);
    if(row)b.append(el('span',row.count.toLocaleString(formatLocale())));
    return b;
  }));
  if(!hits.length)results.append(el('p',locale==='zh'?'没有找到这个国家或地区。':uiLabel('No countries found.')));
  results.hidden=false;
}
input.onfocus=input.oninput=input.onclick=search;
document.querySelector('.dm-search').addEventListener('focusout',e=>{
  if(!e.currentTarget.contains(e.relatedTarget))results.hidden=true;
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!results.hidden){input.focus();results.hidden=true;}
    else if(!card.hidden)close(true);
  }
  const current=document.activeElement;
  if(results.hidden||!(current===input||results.contains(current)))return;
  if(e.key==='ArrowDown'){e.preventDefault();(current===input?results.firstElementChild:current.nextElementSibling)?.focus();}
  if(e.key==='ArrowUp'){e.preventDefault();(current.previousElementSibling||input).focus();}
  if(e.key==='Enter'&&current===input){e.preventDefault();results.querySelector('button')?.click();}
});
async function preview(id,from,refresh=false){
  previewId=id;opener=from;
  if(!refresh){
    card.hidden=false;card.replaceChildren(el('p',translate('Loading dream…')));
    earth?.highlight('loading');
  }
  try{
    const item=await api('map/dreams/'+resource(id));
    if(previewId!==id)return;
    earth?.highlight(item.country);
    const go=detailLink(id,translate('View dream'),'button gold');
    const dismiss=closeButton(()=>close(true));
    card.replaceChildren(dismiss,el('h3',item.title));
    if(item.hasArt){
      const img=el('img');img.alt=item.title;img.src='/api/gallery/'+resource(id)+'/image';img.onerror=()=>img.remove();card.append(img);
    }
    card.append(el('p',name(item.country)+' · '+formatDate.format(new Date(item.publishedAt))+' · ♡ '+item.likes.toLocaleString(formatLocale())),go);
    if(!refresh){dismiss.focus({preventScroll:true});reveal(document.querySelector('.dm-sky'));}
  }catch{
    if(previewId!==id)return;
    card.replaceChildren(closeButton(()=>close(true)),el('p',translate('This dream is unavailable.')));
  }
}
function detailLink(id,label,cls){
  const a=link('/dreams/'+resource(id)+'?from=map',label,cls);
  a.onclick=()=>{
    history.replaceState({...history.state,dreamMap:{nearby,expanded,offset,scroll:panel.scrollTop,view:earth?.view()}},'');
    tab.put('mapDetail',id);
  };
  return a;
}
function dreamCard(item){
  const a=detailLink(item.id,'','dm-dream');
  const header=el('div'),body=el('div');
  body.append(el('small',name(item.country)+' · '+formatDate.format(new Date(item.publishedAt))),el('h3',item.title));
  if(item.hasArt){
    const img=el('img');img.loading='lazy';img.alt='';
    const src='/api/gallery/'+resource(item.id)+'/image';
    img.width=img.height=62;img.decoding='async';
    img.srcset=src+'?w=128 1x, '+src+'?w=192 3x';
    img.src=src+'?w=128';img.onerror=()=>img.remove();header.append(img);
  }
  header.append(body);a.append(header);
  if(item.storyExcerpt)a.append(el('p',item.storyExcerpt));
  if(item.readingExcerpt){
    const reading=el('p',item.readingExcerpt,'dm-interpretation');
    reading.prepend(el('strong',translate('Interpretation · ')));a.append(reading);
  }
  a.append(el('span',translate('View dream →')));return a;
}
function picks(){return get('picks').content.cloneNode(true);}
function unavailable(){
  panel.replaceChildren(el('p',translate("We couldn't load shared dreams right now.")),button(uiLabel('Try again'),()=>load()),picks());
}
function invitation(){
  const invite=el('div',null,'dm-empty');
  invite.append(
    el('h2',country?translate('No shared dreams here yet'):translate('Be the first to share a dream')),
    el('p',country?translate('Choose this place when you share your dream, or explore the collection below.'):translate('Select “Public sharing” at the end of a full reading. Review it before you post.')),
    link('/#interpret',translate('Share a dream'),'button gold')
  );
  return invite;
}
function ranking(rows){
  const list=el('div',null,'dm-ranking');
  list.append(el('h2',nearby?translate('Nearby countries'):rows.length>1?translate('Most shared by country'):translate('Dreams by country')));
  for(const r of rows){
    const b=button('',()=>select(r.country),'dm-row');
    b.append(el('span',name(r.country)),el('span',r.count.toLocaleString(formatLocale())+'  ›'));list.append(b);
  }
  return list;
}
function addTopics(fragment,r){
  if(r.symbols?.length){
    const symbols=el('small',translate('Common symbols · '));
    r.symbols.forEach(({label,n},i)=>{
      if(i)symbols.append(' · ');
      symbols.append(link('/dream-dictionary/'+label,(locale==='pt'?ptName(label):locale==='fr'?frName(label):locale==='ja'?jaName(label):locale==='de'?deName(label):locale==='es'?esName(label):locale==='zh'?symbolNames[label]||symbolName(label):symbolName(label))+' ('+n+')'));
    });
    fragment.append(symbols);
  }
  if(r.themes?.length)fragment.append(el('small',translate('Common themes · ')+r.themes.map(t=>translate(t.label)+' ('+t.n+')').join(' · ')));
}
async function feed(fragment,seq,restore,scroll,start=0){
  let next=start,more;
  try{
    do{
      const r=await api('map/dreams?country='+country+'&offset='+next);
      if(seq!==version)return;
      if(!next&&country)addTopics(fragment,r);
      for(const item of r.items)fragment.append(dreamCard(item));
      more=r.more&&r.items.length>0;next+=r.items.length;
    }while(more&&next<restore);
    if(!next)fragment.append(el('p',translate('These dreams are no longer available.')),button(uiLabel('Refresh'),()=>load()));
    if(more){
      const b=button(uiLabel('Load more dreams ↓'),()=>{
        b.disabled=true;b.textContent=translate('Loading…');
        feed(document.createDocumentFragment(),++version,0,panel.scrollTop,next);
      });
      b.id='dm-more';fragment.append(b);
    }
    offset=next;
  }catch{
    if(seq!==version)return;
    fragment.append(el('p',translate('Could not load more dreams.')),button(uiLabel('Try again'),()=>load()));
  }
  if(start){
    const first=fragment.firstElementChild;
    get('more').replaceWith(fragment);
    if(first?.matches('a'))first.focus({preventScroll:true});
  }else{
    const focused=panel.contains(document.activeElement)?document.activeElement.getAttribute('href'):null;
    panel.replaceChildren(fragment);
    if(focused)Array.from(panel.querySelectorAll('a')).find(a=>a.getAttribute('href')===focused)?.focus({preventScroll:true});
  }
  panel.scrollTop=scroll;
}
function render(restore=0,scroll=0,refresh=false){
  const seq=++version;
  const fragment=document.createDocumentFragment();
  if(!data)return;
  const here=data.countries.find(r=>r.country===country);
  if(country||nearby)fragment.append(button(uiLabel('← Back to global view'),()=>select('')));
  if(country)fragment.append(el('h2',name(country)+(here?' · '+here.count.toLocaleString(formatLocale())+(locale==='zh'?' 个梦境':locale==='pt'?(here.count===1?' sonho':' sonhos'):locale==='fr'?(here.count>1?' rêves':' rêve'):locale==='ja'?'件':locale==='de'?(here.count===1?' Traum':' Träume'):locale==='es'?(here.count===1?' sueño':' sueños'):here.count===1?' dream':' dreams'):'')));
  if(country?!here:!data.total){
    fragment.append(invitation(),picks());
  }else if(nearby){
    fragment.append(ranking(data.countries.filter(r=>nearby.includes(r.country))));
  }else{
    if(!country)fragment.append(ranking(data.countries.slice(0,5)),el('h2',translate('Recently shared'),'dm-latest'));
    if(!refresh){panel.replaceChildren(el('p',translate('Loading dreams…')));offset=0;}
    return feed(fragment,seq,restore,scroll);
  }
  offset=0;panel.replaceChildren(fragment);panel.scrollTop=scroll;
}
function showMapControls(hasShares){
  for(const selector of ['.dm-stats','.dm-key'])document.querySelector(selector).hidden=!hasShares;
  get('hint').hidden=hasShares||!data||!!attempt;
  updateDirectory();
}
async function load(mode=''){
  const seq=++request;
  try {
    const result=await api('map/summary'+mode);
    if(seq!==request)return;
    data=result;
    showMapControls(data.total>0);
    get('total').textContent=data.total.toLocaleString(formatLocale());
    get('places').textContent=data.countries.length.toLocaleString(formatLocale());
    get('new').textContent=data.recentCount?.toLocaleString(formatLocale())??'–';
    earth?.update(data.countries);
    const restore=mode==='?load=1'?saved:null;
    if(previewId)preview(previewId,opener,true);
    await render(restore?.offset||offset,restore?.scroll??panel.scrollTop,true);
  }catch{if(seq===request){
    data=null;version++;earth?.update([]);close();showMapControls(false);unavailable();
    get('total').textContent=get('places').textContent='–';get('new').textContent='–';
  }}
}
function fallback() {
  if(attempt++)return;
  get('hint').hidden=true;
  const status=document.getElementById('map-status');
  status.hidden=false;
  status.replaceChildren(el('p',translate("The globe couldn't load. You can still browse shared dreams by country.")),link('#dm-directory',translate('Browse countries')));
  api('map/summary?fallback=1').catch(()=>{});
}
load('?load=1');
globe({select,preview,fallback}).then(instance=>{
  earth=instance;earth?.update(data?.countries||[]);earth?.focus(country,!!country,saved?.view);
}).catch(fallback);
setInterval(()=>{if(!document.hidden)load();},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
window.addEventListener('pageshow',e=>{if(e.persisted){close();load();}});
