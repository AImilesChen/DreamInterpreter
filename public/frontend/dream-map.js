import {api,resource,tab} from './integration-api.js';
import {element as el,link,formatDate} from './dom.js';
import {countries,symbolName} from './gallery-options.js';
import {globe} from './globe.js';

const get=id=>document.getElementById('dm-'+id);
const names=new Intl.DisplayNames(['en'],{type:'region'});
const name=c=>names.of(c);
const sorted=[...countries].sort((a,b)=>name(a).localeCompare(name(b)));
const panel=get('list'),card=get('card'),input=get('find'),results=get('results');
const mobile=matchMedia('(max-width:820px)');
if(matchMedia('(pointer: coarse)').matches)get('hint').querySelector('span').textContent='Rotate with two fingers';
const saved=history.state?.dreamMap;
const initial=new URLSearchParams(location.search).get('country');
let country=countries.includes(initial)?initial:'',recent=!!country||!!saved?.recent;
let data,earth,version=0,request=0,previewId='',opener,nearby,offset=0,attempt=0;
function button(text,fn,cls='dm-link'){
  const b=el('button',text,cls);
  b.onclick=fn;return b;
}
function closeButton(fn){
  const b=button('×',fn,'dm-close');
  b.setAttribute('aria-label','Close panel');return b;
}
function reveal(node){
  if(mobile.matches)node.scrollIntoView({block:'nearest'});
}
function close(focus=false){
  previewId='';card.hidden=true;card.replaceChildren();earth?.highlight('');
  if(focus)opener?.focus();
}
function setURL(){
  history.replaceState({...history.state,dreamMap:null},'','/dream-map'+(country?'?country='+country:''));
}
function select(code,group){
  close();nearby=group;country=code;recent=!!country;
  input.value='';results.hidden=true;setURL();
  earth?.focus(code,!group);
  render();reveal(document.querySelector('.dm-panel'));
}
function changeTab(showRecent){
  close();country='';nearby=null;recent=showRecent;setURL();earth?.focus('');
  render();panel.focus({preventScroll:true});reveal(panel);
}
get('countries').onclick=()=>changeTab(false);
get('recent').onclick=()=>changeTab(true);
document.querySelector('.dm-skip').onclick=()=>changeTab(false);
function search(){
  const q=input.value.trim().toLowerCase();
  const hits=sorted.filter(c=>name(c).toLowerCase().includes(q)||c.toLowerCase()===q);
  results.replaceChildren(...hits.map(c=>{
    const b=button(name(c),()=>{select(c);panel.focus({preventScroll:true});});
    const row=data?.countries.find(item=>item.country===c);
    if(row)b.append(el('span',String(row.count)));
    return b;
  }));
  if(!hits.length)results.append(el('p','No countries found.'));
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
    card.hidden=false;card.replaceChildren(el('p','Loading dream…'));
    earth?.highlight('loading');
  }
  try{
    const item=await api('map/dreams/'+resource(id));
    if(previewId!==id)return;
    earth?.highlight(item.country);
    const go=link('/dreams/'+resource(id)+'?from=map','View dream','button gold');
    go.onclick=()=>{
      tab.put('mapDetail',id);
      history.replaceState({...history.state,dreamMap:{recent,offset,scroll:panel.scrollTop,view:earth?.view()}},'');
    };
    const dismiss=closeButton(()=>close(true));
    card.replaceChildren(dismiss,el('h3',item.title));
    if(item.hasArt){
      const img=el('img');img.alt=item.title;img.src='/api/gallery/'+resource(id)+'/image';img.onerror=()=>img.remove();card.append(img);
    }
    card.append(el('p',name(item.country)+' · '+formatDate.format(new Date(item.publishedAt))+' · ♡ '+item.likes),go);
    if(!refresh){dismiss.focus({preventScroll:true});reveal(document.querySelector('.dm-sky'));}
  }catch{
    if(previewId!==id)return;
    card.replaceChildren(closeButton(()=>close(true)),el('p','This dream is unavailable.'));
  }
}
function row(title,meta,tail,fn){
  const b=button('',()=>fn(b),'dm-row'),body=el('span',title);
  if(meta)body.append(el('small',meta));
  b.append(body,el('span',tail));return b;
}
function unavailable(){
  panel.hidden=false;
  panel.replaceChildren(el('p',"We couldn't load shared dreams right now."),button('Try again',()=>load()));
}
function showMapControls(hasShares){
  for(const selector of ['.dm-stats','#dm-updated','.dm-tabs','.dm-key']){
    document.querySelector(selector).hidden=!hasShares;
  }
  get('hint').hidden=hasShares||!data||!!attempt;
  if(!hasShares)panel.hidden=false;
}
function invitation(){
  const invite=el('div',null,'dm-empty');
  if(country){
    invite.append(el('p','No dreams have been shared here yet.'));
  }else{
    invite.append(el('h2','Be the first to share a dream'));
  }
  invite.append(
    el('p','Choose a country and preview what others will see. Your exact location stays private.'),
    link('/#interpret','Interpret my dream','button gold'),
    link('#dream-stories','Explore dream stories ↓','dm-story-link')
  );
  return invite;
}
async function render(restore=0,scroll=0){
  const seq=++version;
  offset=0;panel.hidden=false;
  get('countries').setAttribute('aria-pressed',String(!recent));
  get('recent').setAttribute('aria-pressed',String(recent&&!country));
  const fragment=document.createDocumentFragment();
  if(!data)return unavailable();
  if(data.total)fragment.append(closeButton(()=>{panel.hidden=true;get(recent?'recent':'countries').focus();}));
  const here=data.countries.find(r=>r.country===country);
  if(country||nearby)fragment.append(button('← Back to global view',()=>select('')));
  if(country)fragment.append(el('h2','Shared dreams in '+name(country)));
  if(here)fragment.append(el('p',here.count+(here.count===1?' dream':' dreams')));
  if(country?!here:!data.total){
    fragment.append(invitation());
  }else if(!recent){
    const rank=data.total>=10&&data.countries.length>=3&&!nearby;
    const rows=data.countries.filter(r=>!nearby||nearby.includes(r.country));
    if (!rank)rows.sort((a,b)=>name(a.country).localeCompare(name(b.country)));
    fragment.append(el('h2','Dreams by country'));
    if(!rank&&!nearby)fragment.append(el('small','There aren’t enough shared dreams to rank countries yet.'));
    rows.forEach((r,i)=>fragment.append(row((rank?(i+1)+'.  ':'')+name(r.country),'',r.count+'  ›',()=>select(r.country))));
  }else{
    try{
      if(!panel.childElementCount)panel.append(el('p','Loading dreams…'));
      let more;
      do{
        const r=await api('map/dreams?country='+country+'&offset='+offset);
        if(seq!==version)return;
        if(!offset){
          if(country){
            if(!r.symbols?.length&&!r.themes?.length)fragment.append(el('small',"There aren't enough shared dreams to show common themes or symbols here yet."));
            if(r.symbols?.length){
              const symbols=el('small');
              for(const {label,n} of r.symbols){
                if(symbols.childNodes.length)symbols.append(' · ');
                symbols.append(link('/dream-dictionary/'+label,symbolName(label)+' ('+n+')'));
              }
              fragment.append(el('p','Common symbols'),symbols);
            }
            if(r.themes?.length)fragment.append(el('p','Common themes'),el('small',r.themes.map(t=>t.label+' ('+t.n+')').join(' · ')));
          }
          fragment.append(el('h2',country?'Recently shared in '+name(country):'Recently shared dreams'));
        }
        for(const item of r.items)fragment.append(row(item.title,name(item.country)+' · '+formatDate.format(new Date(item.publishedAt)),'›',b=>preview(item.id,b)));
        more=r.more;offset+=r.items.length;
      }while(more&&offset<restore);
      if(more)fragment.append(button('Load more dreams',()=>render(offset+12,panel.scrollTop)));
    }catch{if(seq===version)unavailable();return;}
  }
  panel.replaceChildren(fragment);panel.scrollTop=scroll;
}
async function load(mode=''){
  const seq=++request;
  try {
    const result=await api('map/summary'+mode);
    if(seq!==request)return;
    data=result;
    showMapControls(data.total>0);
    get('total').textContent=data.total.toLocaleString('en');
    get('places').textContent=data.countries.length;
    get('updated').textContent='Updated '+new Date(data.updatedAt).toLocaleTimeString('en',{hour:'numeric',minute:'2-digit'});
    earth?.update(data.countries);
    const restore=mode==='?load=1'?saved:null;
    if(previewId)preview(previewId,opener,true);
    if(!panel.hidden)await render(restore?.offset||Math.min(offset,60),restore?.scroll||panel.scrollTop);
  }catch{if(seq===request){
    data=null;version++;earth?.update([]);close();showMapControls(false);unavailable();
    get('total').textContent=get('places').textContent='–';get('updated').textContent='';
  }}
}
function fallback() {
  if(attempt++)return;
  get('hint').hidden=true;
  const status=document.getElementById('map-status');
  status.hidden=false;
  status.replaceChildren(el('p',"The globe couldn't load. You can still browse shared dreams by country."),button('Browse countries',()=>changeTab(false)));
  api('map/summary?fallback=1').catch(()=>{});
}
load('?load=1');
globe({select,preview,fallback}).then(instance=>{
  earth=instance;earth?.update(data?.countries||[]);earth?.focus(country,!!country,saved?.view);
}).catch(fallback);
setInterval(()=>{if(!document.hidden)load();},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
window.addEventListener('pageshow',e=>{if(e.persisted){close();load();}});
