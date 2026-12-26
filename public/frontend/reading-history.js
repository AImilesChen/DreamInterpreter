import {uiLabel} from './ui-label.js';
import {api,tab,resource} from './integration-api.js';
import {element as el,link,note} from './dom.js';
import {formatLocale,basePath,pageLocale,translatedPath} from './locale.js';

const date=(value,zh)=>new Intl.DateTimeFormat(zh?'zh-CN':formatLocale(),{dateStyle:'medium',timeStyle:'short'}).format(value);
export function rememberReading(item){
  tab.put('result',item.id);
  if(item.expiresAt)tab.put('resultUntil',String(item.expiresAt));
  else tab.drop('resultUntil');
}
export function originalCard(item,{zh=false,heading=false,url}={}){
  zh=zh||pageLocale()==='zh';
  const t=(cn,en)=>zh?cn:en;
  const card=el('section',null,'dream-source');
  const top=el('div',null,'source-top');
  top.append(el('span',t('梦境原文',uiLabel('Your original dream')),'source-label'));
  if(item.createdAt){
    const when=el('time',date(item.createdAt,zh));
    when.dateTime=new Date(item.createdAt).toISOString();
    top.append(when);
  }
  card.append(top);
  if(heading)card.append(el('h2',item.title||t('你的梦境',uiLabel('Your dream'))));
  const dream=item.originalDream||item.result?.details||'';
  const body=el('div',dream,item.locked?'source-words expanded':'source-words');
  body.dir='auto';
  card.append(body);
  const actions=el('div',null,'source-actions');
  if(!item.locked){
    const expand=el('button',t('展开原文',uiLabel('Show full dream')));
    expand.type='button';expand.setAttribute('aria-expanded','false');
    expand.onclick=()=>{
      const open=body.classList.toggle('expanded');
      expand.setAttribute('aria-expanded',String(open));
      expand.textContent=open?t('收起',uiLabel('Show less')):t('展开原文',uiLabel('Show full dream'));
    };
    actions.append(expand);
    const measure=()=>{if(!body.classList.contains('expanded'))expand.hidden=body.scrollHeight<=body.clientHeight+1;};
    requestAnimationFrame(measure);
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(measure).observe(body);
  }
  if(item.savedId){
    actions.append(link(url('entry',{entry:item.savedId}),t('管理日记',uiLabel('Manage in journal'))));
  }else{
    const remove=el('button',t('删除',uiLabel('Delete')),'remove-reading');remove.type='button';
    remove.onclick=()=>{
      remove.disabled=true;
      const box=el('div',null,'remove-check');
      const cancel=el('button',t('取消',uiLabel('Cancel'))),confirm=el('button',t('永久删除',uiLabel('Delete permanently')));
      cancel.type=confirm.type='button';
      box.append(el('p',t('删除本次梦境、解读和临时图片？无法撤销，不返还次数。',uiLabel('Delete this dream, reading and any temporary artwork? This cannot be undone and won’t restore credits.'))),cancel,confirm);
      card.append(box);cancel.focus();
      cancel.onclick=()=>{box.remove();remove.disabled=false;remove.focus();};
      confirm.onclick=async()=>{
        confirm.disabled=cancel.disabled=true;
        try{
          await api('interpretations/'+resource(item.id),'DELETE');
          for(const [key,until] of [['result','resultUntil'],['firstReading','firstUntil'],['previewReading','previewUntil'],['unlockReading'],['returnReading']]){
            if(tab.get(key)===item.id){tab.drop(key);if(until)tab.drop(until);}
          }
          if(basePath(location.pathname)==='/')location.reload();
          else location.replace(translatedPath('/#interpret'));
        }catch(err){note(box,err.message,'bad');confirm.disabled=cancel.disabled=false;}
      };
    };
    actions.append(remove);
  }
  card.append(actions);
  return card;
}

export function recentHistory(parent,url,rows,zh=false){
  if(!rows.length)return;
  const list=el('section',null,'reading-history');
  list.append(el('h2',zh?'更多梦境':uiLabel('More readings')));
  parent.append(list);
  for(const item of rows){
    const a=link(url('result'),'','history-link');
    a.append(el('strong',item.title||(zh?'梦境解读':uiLabel('Dream reading'))),
      el('span',date(item.createdAt,zh)+' · '+(item.locked?(zh?'预览':uiLabel('Preview')):item.savedId?(zh?'已保存':uiLabel('Saved')):(zh?'临时':uiLabel('Temporary')))));
    a.onclick=()=>rememberReading(item);
    list.append(a);
  }
}
