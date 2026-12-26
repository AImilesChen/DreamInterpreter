import {esLabel} from './es.js';
import {esHeading,lookupSpanish} from './spanish-symbols.js';
import {symbolNames} from './chinese-symbols.js';
import {element,link} from './dom.js';
import {lookup,lookupChinese,dictionaryPath,pageSize} from './symbol-search.js';
import {pageLocale,translatedPath} from './locale.js';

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

function icon(name){
  const image=element('img','','ico');
  image.src='/ui/assets/icons/'+name+'.svg';
  image.alt='';
  image.width=image.height=22;
  return image;
}

export function setupDictionary(select){
  const form=select('#lookup');
  if(!form)return;
  const es=pageLocale()==='es';
  const zh=pageLocale()==='zh';
  const input=select('#symbol');
  const output=select('#matches');
  const explore=select('[data-dictionary-explore]');
  const letters=select('[data-dictionary-letters]');
  if(letters){
    const openLetters=()=>{letters.open=true;};
    if(window.matchMedia('(min-width: 761px)').matches || location.hash==='#browse-letters')openLetters();
    select('a[href="#browse-letters"]')?.addEventListener('click',openLetters);
  }
  const initial=[...output.childNodes];
  let revision=0;
  const button=(label,onClick,classes='button')=>{
    const action=element('button',label,classes);
    action.type='button';
    action.addEventListener('click',onClick);
    return action;
  };
  const restore=()=>{
    revision++;
    output.replaceChildren(...initial);
    if(explore)explore.hidden=false;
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
    if(explore)explore.hidden=true;
    output.replaceChildren(element('p',zh?'正在搜索词典…':esLabel('Searching the dictionary…')));
    let items;
    try{
      items=await loadDictionary();
    }catch{
      if(current!==revision)return;
      output.replaceChildren(element('p',zh?'词典暂时无法加载。':esLabel('We couldn’t load the dictionary.')),
        button(esLabel('Try again'),()=>search(page,true)),link(dictionaryPath+'?page=1#matches',esLabel('Browse all symbols'),'button'),
        button(esLabel('Clear search'),reset,'clear-symbol'));
      return;
    }
    if(current!==revision)return;
    const matches=(es?lookupSpanish:zh?lookupChinese:lookup)(items,query);
    const note=element('div','','note');
    const message=element('div',es?(matches.length?'Resultados: '+matches.length:'No hay resultados. Prueba con «agua» o «casa».'):zh
      ? (matches.length?'找到 '+matches.length+' 个词条':'没有找到「'+query+'」。试试更短的词，比如「水」或「房子」。')
      : matches.length?(query?esLabel('Results for “')+query+'”':esLabel('All symbols'))+' · '+matches.length
        :esLabel('No symbols match “')+query+esLabel('”. Try a shorter word, like “water” or “house”.'));
    message.append(' ',button(esLabel('Clear search'),reset,'clear-symbol'));
    note.append(icon('moon'),message);
    const list=element('div','','listing');
    for(const {slug,title,path:topicPath} of matches.slice((page-1)*pageSize,page*pageSize)){
      const path=topicPath||dictionaryPath+'/'+slug;
      const english=translatedPath(path)===path;
      const label=es?esHeading(slug):zh ? '梦见'+(symbolNames[slug]||title)+(english?' · 英文版':'') : title+esLabel(' Dream Meaning');
      const item=link(path,label);
      item.append(icon('arrow-up-right'));
      list.append(item);
    }
    output.replaceChildren(note,list);
    const pages=Math.ceil(matches.length/pageSize);
    if(pages>1){
      const actions=element('div','','row symbol-pages');
      if(page>1)actions.append(button(zh?'上一页':esLabel('Previous'),()=>search(page-1,true)));
      actions.append(element('span',es?'Página '+page+' de '+pages:zh?'第 '+page+' / '+pages+' 页':esLabel('Page ')+page+' of '+pages));
      if(page<pages)actions.append(button(zh?'下一页':esLabel('Next'),()=>search(page+1,true)));
      output.append(actions);
    }
    if(focus){
      output.focus({preventScroll:true});
      output.scrollIntoView({block:'start'});
    }
  }
  form.addEventListener('submit',event=>{event.preventDefault();search(1,true);});
  input.addEventListener('input',()=>input.value.trim()?search():restore());
  window.addEventListener('pageshow',event=>{
    if(!event.persisted && input.value.trim())search();
    else if(!input.value.trim() && explore?.hidden)restore();
  });
  if((zh||es) && !input.value) input.value=(new URLSearchParams(location.search).get('q')||'').slice(0,100);
  if(input.value.trim())search();
}
