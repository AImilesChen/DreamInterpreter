import {element,link} from './dom.js';
import {lookup,dictionaryPath,pageSize} from './symbol-search.js';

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
    output.replaceChildren(element('p','Searching the dictionary…'));
    let items;
    try{
      items=await loadDictionary();
    }catch{
      if(current!==revision)return;
      output.replaceChildren(element('p','We couldn’t load the dictionary.'),
        button('Try again',()=>search(page,true)),link(dictionaryPath+'?page=1#matches','Browse all symbols','button'),
        button('Clear search',reset,'clear-symbol'));
      return;
    }
    if(current!==revision)return;
    const matches=lookup(items,query);
    const note=element('div','','note');
    const message=element('div',matches.length?(query?'Results for “'+query+'”':'All symbols')+' · '+matches.length
      :'No symbols match “'+query+'”. Try a shorter word, like “water” or “house”.');
    message.append(' ',button('Clear search',reset,'clear-symbol'));
    note.append(icon('moon'),message);
    const list=element('div','','listing');
    for(const {slug,title} of matches.slice((page-1)*pageSize,page*pageSize)){
      const item=link(dictionaryPath+'/'+slug,title+' Dream Meaning');
      item.append(icon('arrow-up-right'));
      list.append(item);
    }
    output.replaceChildren(note,list);
    const pages=Math.ceil(matches.length/pageSize);
    if(pages>1){
      const actions=element('div','','row symbol-pages');
      if(page>1)actions.append(button('Previous',()=>search(page-1,true)));
      actions.append(element('span','Page '+page+' of '+pages));
      if(page<pages)actions.append(button('Next',()=>search(page+1,true)));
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
  if(input.value.trim())search();
}
