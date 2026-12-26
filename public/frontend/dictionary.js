import {ptHeading,lookupPortuguese} from './portuguese-symbols.js';
import {frHeading,lookupFrench} from './french-symbols.js';
import {lookupJapanese,jaHeading} from './japanese-symbols.js';
import {deHeading,lookupGerman} from './german-symbols.js';
import {uiLabel} from './ui-label.js';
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
  const pt=pageLocale()==='pt';
  const fr=pageLocale()==='fr';
  const ja=pageLocale()==='ja';
  const de=pageLocale()==='de';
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
    output.replaceChildren(element('p',zh?'正在搜索词典…':uiLabel('Searching the dictionary…')));
    let items;
    try{
      items=await loadDictionary();
    }catch{
      if(current!==revision)return;
      output.replaceChildren(element('p',zh?'词典暂时无法加载。':uiLabel('We couldn’t load the dictionary.')),
        button(uiLabel('Try again'),()=>search(page,true)),link(dictionaryPath+'?page=1#matches',uiLabel('Browse all symbols'),'button'),
        button(uiLabel('Clear search'),reset,'clear-symbol'));
      return;
    }
    if(current!==revision)return;
    const matches=(pt?lookupPortuguese:fr?lookupFrench:ja?lookupJapanese:de?lookupGerman:es?lookupSpanish:zh?lookupChinese:lookup)(items,query);
    const note=element('div','','note');
    const message=element('div',pt?(matches.length?matches.length+(matches.length===1?' resultado':' resultados'):'Nenhum resultado. Tente buscar por “água” ou “casa”.'):fr?(matches.length?matches.length+(matches.length>1?' résultats':' résultat'):'Aucun résultat. Essayez un mot comme « eau » ou « maison ».'):ja?(matches.length?'検索結果：'+matches.length+'件':'該当する夢が見つかりません。「水」や「家」など、短い言葉で検索してください。'):de?(matches.length?'Treffer: '+matches.length:'Keine Treffer. Versuche es mit „Wasser“ oder „Haus“.'):es?(matches.length?'Resultados: '+matches.length:'No hay resultados. Prueba con «agua» o «casa».'):zh
      ? (matches.length?'找到 '+matches.length+' 个词条':'没有找到「'+query+'」。试试更短的词，比如「水」或「房子」。')
      : matches.length?(query?uiLabel('Results for “')+query+'”':uiLabel('All symbols'))+' · '+matches.length
        :uiLabel('No symbols match “')+query+uiLabel('”. Try a shorter word, like “water” or “house”.'));
    message.append(' ',button(uiLabel('Clear search'),reset,'clear-symbol'));
    note.append(icon('moon'),message);
    const list=element('div','','listing');
    for(const {slug,title,path:topicPath} of matches.slice((page-1)*pageSize,page*pageSize)){
      const path=topicPath||dictionaryPath+'/'+slug;
      const english=translatedPath(path)===path;
      const label=pt?ptHeading(slug):fr?frHeading(slug):ja?jaHeading(slug):de?deHeading(slug):es?esHeading(slug):zh ? '梦见'+(symbolNames[slug]||title)+(english?' · 英文版':'') : title+uiLabel(' Dream Meaning');
      const item=link(path,label);
      item.append(icon('arrow-up-right'));
      list.append(item);
    }
    output.replaceChildren(note,list);
    const pages=Math.ceil(matches.length/pageSize);
    if(pages>1){
      const actions=element('div','','row symbol-pages');
      if(page>1)actions.append(button(zh?'上一页':uiLabel('Previous'),()=>search(page-1,true)));
      actions.append(element('span',pt?'Página '+page+' de '+pages:fr?'Page '+page+' sur '+pages:ja?page+' / '+pages+'ページ':de?'Seite '+page+' von '+pages:es?'Página '+page+' de '+pages:zh?'第 '+page+' / '+pages+' 页':uiLabel('Page ')+page+' of '+pages));
      if(page<pages)actions.append(button(zh?'下一页':uiLabel('Next'),()=>search(page+1,true)));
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
  if((zh||es||de||ja||fr||pt) && !input.value) input.value=(new URLSearchParams(location.search).get('q')||'').slice(0,100);
  if(input.value.trim())search();
}
