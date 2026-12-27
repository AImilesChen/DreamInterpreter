import {cardBody,resultCount,searchTitle} from './dictionary-results.js';
import {lookupPortuguese} from './portuguese-symbols.js';
import {lookupFrench} from './french-symbols.js';
import {lookupJapanese} from './japanese-symbols.js';
import {lookupGerman} from './german-symbols.js';
import {uiLabel} from './ui-label.js';
import {lookupSpanish} from './spanish-symbols.js';
import {element,link} from './dom.js';
import {lookup,lookupChinese,dictionaryPath,pageSize} from './symbol-search.js';
import {pageLocale} from './locale.js';

let catalog;
export function loadDictionary(){
  if(!catalog)catalog=fetch('/api/dictionary',{signal:AbortSignal.timeout(10000)})
    .then(async response=>{
      if(!response.ok)throw Error('Dictionary unavailable');
      const {items}=await response.json();
      if(!Array.isArray(items)||!items.length)throw Error('Missing dictionary');
      return items;
    }).catch(error=>{catalog=null;throw error;});
  return catalog;
}

let previews;
function loadPreviews(){
  if(!previews)previews=fetch('/ui/dict/'+pageLocale()+'.json',{signal:AbortSignal.timeout(10000)})
    .then(response=>{
      if(!response.ok)throw Error('Dictionary cards unavailable');
      return response.json();
    }).catch(error=>{previews=null;throw error;});
  return previews;
}

export function setupDictionary(select){
  const form=select('#lookup');
  if(!form?.closest('.dictionary-home'))return;
  const locale=pageLocale();
  const pt=locale==='pt';
  const fr=pageLocale()==='fr';
  const ja=pageLocale()==='ja';
  const de=pageLocale()==='de';
  const es=pageLocale()==='es';
  const zh=pageLocale()==='zh';
  const input=select('#symbol');
  const output=select('#matches');
  const explore=select('[data-dictionary-explore]');
  const main=form.closest('.dictionary-home');
  const browse=select('#browse-symbols');
  const currentFilters=()=>browse.querySelectorAll('a[aria-current]');
  const letters=select('[data-dictionary-letters]');
  if(letters){
    const openLetters=()=>{letters.open=true;};
    if(window.matchMedia('(min-width: 761px)').matches || location.hash==='#browse-letters')openLetters();
    select('a[href="#browse-letters"]')?.addEventListener('click',openLetters);
  }
  let initial=[...output.childNodes];
  let activeFilters=[...currentFilters()];
  function showSelected(){
    for(const a of activeFilters){
      const row=a.parentElement;
      if(row.scrollWidth>row.clientWidth)row.scrollLeft=a.offsetLeft-row.offsetLeft-(row.clientWidth-a.offsetWidth)/2;
    }
  }
  showSelected();
  browse.addEventListener('toggle',showSelected,true);
  const displayMode=searching=>{
    main.classList.toggle('has-results',searching||initial.length>0);
    if(explore)explore.hidden=searching;
    for(const a of activeFilters){
      if(searching)a.removeAttribute('aria-current');
      else a.setAttribute('aria-current','true');
    }
    if(!searching)showSelected();
  };
  const focusResults=()=>{
    output.focus({preventScroll:true});
    (output.querySelector('.result-heading')||output).scrollIntoView({block:'start'});
  };
  let revision=0;
  const button=(label,onClick,classes='button')=>{
    const action=element('button',label,classes);
    action.type='button';
    action.addEventListener('click',onClick);
    return action;
  };
  const restore=()=>{
    revision++;
    output.removeAttribute('aria-busy');
    output.replaceChildren(...initial);
    displayMode(false);
  };
  const reset=()=>{
    input.value='';
    restore();
    input.focus();
  };
  async function search(page=1,focus=false){
    const query=input.value.trim();
    if(!query && explore){
      restore();
      if(focus)input.focus();
      return;
    }
    const current=++revision;
    output.removeAttribute('aria-busy');
    displayMode(true);
    output.replaceChildren(element('p',zh?'正在搜索词典…':uiLabel('Searching the dictionary…')));
    let items,cards;
    try{
      [items,cards]=await Promise.all([loadDictionary(),loadPreviews()]);
    }catch{
      if(current!==revision)return;
      output.replaceChildren(element('p',zh?'词典暂时无法加载。':uiLabel('We couldn’t load the dictionary.')),
        button(uiLabel('Try again'),()=>search(page,true)),link(dictionaryPath+'?page=1#matches',uiLabel('Browse all symbols'),'button'),
        button(uiLabel('Clear search'),reset,'clear-symbol'));
      return;
    }
    if(current!==revision)return;
    const matches=(pt?lookupPortuguese:fr?lookupFrench:ja?lookupJapanese:de?lookupGerman:es?lookupSpanish:zh?lookupChinese:lookup)(items,query);
    const heading=element('div','','result-heading');
    heading.append(element('h2',searchTitle(locale,query)),element('span',resultCount(locale,matches.length),'result-count'),
      button(uiLabel('Clear search'),reset,'clear-symbol'));
    const list=element('div','','result-grid');
    output.replaceChildren(heading,list);
    if(!matches.length){
      const hints={en:'Try a shorter word, like “water” or “house”.',zh:'试试更短的词，比如「水」或「房子」。',
        es:'Prueba con «agua» o «casa».',pt:'Tente buscar por “água” ou “casa”.',fr:'Essayez « eau » ou « maison ».',
        ja:'「水」や「家」など、短い言葉で検索してください。',de:'Versuche es mit „Wasser“ oder „Haus“.'};
      output.append(element('p',hints[locale],'result-empty'));
    }
    for(const {slug,title,path} of matches.slice((page-1)*pageSize,page*pageSize)){
      const item=link(path||dictionaryPath+'/'+slug,'','result-card');
      const card=cards[path?'scene-'+slug:slug];
      if(card)item.innerHTML=cardBody(card);
      else item.textContent=title;
      list.append(item);
    }
    const pages=Math.ceil(matches.length/pageSize);
    if(pages>1){
      const actions=element('div','','row symbol-pages');
      if(page>1)actions.append(button(zh?'上一页':uiLabel('Previous'),()=>search(page-1,true)));
      actions.append(element('span',pt?'Página '+page+' de '+pages:fr?'Page '+page+' sur '+pages:ja?page+' / '+pages+'ページ':de?'Seite '+page+' von '+pages:es?'Página '+page+' de '+pages:zh?'第 '+page+' / '+pages+' 页':uiLabel('Page ')+page+' of '+pages));
      if(page<pages)actions.append(button(zh?'下一页':uiLabel('Next'),()=>search(page+1,true)));
      output.append(actions);
    }
    if(focus)focusResults();
  }
  // Keep real, crawlable links. Swap only the relevant sections after the
  // next server-rendered page arrives. A failed fetch falls back to navigation.
  let shown=location.search;
  async function navigate(url,push,paging){
    const current=++revision;
    output.setAttribute('aria-busy','true');
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(10000)});
      if(!response.ok||response.redirected)throw Error('Invalid filter');
      const next=new DOMParser().parseFromString(await response.text(),'text/html');
      if(current!==revision)return;
      const parts=['#matches','#browse-symbols','[data-dictionary-explore]'];
      if(!parts.every(key=>select(key)&&next.querySelector(key))||next.documentElement.lang!==document.documentElement.lang)
        throw Error('Incompatible dictionary page');
      if(push)history.pushState({dictionary:true},'',url);
      shown=url.search;
      input.value='';
      for(const key of parts){
        const source=next.querySelector(key);
        select(key).replaceChildren(...source.childNodes);
      }
      // Preserve existing menu handlers and update only their destinations.
      for(const a of document.querySelectorAll('.language-picker a[lang]')){
        const translated=next.querySelector('.language-picker a[lang="'+a.lang+'"]');
        if(translated)a.href=translated.getAttribute('href');
      }
      const robots=document.querySelector('meta[name=robots]');
      if(robots)robots.content=next.querySelector('meta[name=robots]')?.content||robots.content;
      for(const alternate of document.querySelectorAll('link[hreflang]'))alternate.remove();
      document.head.append(...next.querySelectorAll('link[hreflang]'));
      const shortcuts=next.querySelector('.dictionary-quick');
      main.querySelector('.dictionary-quick')?.remove();
      if(shortcuts)browse.before(shortcuts);
      const nextLetters=select('[data-dictionary-letters]');
      if(nextLetters && matchMedia('(min-width: 761px)').matches)nextLetters.open=true;
      initial=[...output.childNodes];
      activeFilters=[...currentFilters()];
      displayMode(false);
      if(paging)focusResults();
      else if(push){
        const selected=browse.querySelector('a[aria-current]')||input;
        selected.focus({preventScroll:true});
        if(browse.getBoundingClientRect().top<0||!initial.length)main.scrollIntoView({block:'start'});
      }
    }catch{
      if(current===revision){
        if(url.href===location.href)location.reload();
        else location.assign(url);
      }
    }finally{
      if(current===revision)output.removeAttribute('aria-busy');
    }
  }
  main.addEventListener('click',event=>{
    const a=event.target.closest('#browse-symbols a,#matches .subgroups a,#matches .symbol-pages a,#matches a.clear-symbol');
    if(!a||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const url=new URL(a.href);
    if(url.origin!==location.origin||url.pathname!==location.pathname)return;
    event.preventDefault();
    navigate(url,true,!!a.closest('.symbol-pages,.subgroups'));
  });
  window.addEventListener('popstate',()=>{
    if(location.search!==shown)navigate(new URL(location.href),false,false);
  });
  form.addEventListener('submit',event=>{event.preventDefault();search(1,true);});
  input.addEventListener('input',()=>input.value.trim()?search():restore());
  window.addEventListener('pageshow',event=>{
    if(!event.persisted && input.value.trim())search();
    else if(!input.value.trim() && explore?.hidden)restore();
  });
  if(!input.value) input.value=(new URLSearchParams(location.search).get('q')||'').slice(0,100);
  if(input.value.trim())search();
}
