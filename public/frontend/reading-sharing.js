import {uiLabel} from './ui-label.js';
import {element as el,note} from './dom.js';
import {api,resource,tab} from './integration-api.js';
import {rememberReading} from './reading-history.js';
import {pageLocale} from './locale.js';
import {showEntrySharing,showMapDraftSharing} from './gallery.js';

// An entry can have several independent versions in the gallery and on the map.
export function sharingState(items){
  const live=items.filter(p=>p.status==='published');
  const map=live.some(p=>p.map),gallery=live.some(p=>p.gallery);
  if(map || gallery)return map && gallery?'both':map?'map':'gallery';
  if(items.some(p=>p.status==='pending'))return 'pending';
  return items.length?'hidden':'private';
}

export function readingSharing(result,save,accountId,url){
  if(result.locked || result.status!=='ready' || !result.result)return null;
  const entry=()=>result.mapEntryId||result.savedId;
  const zh=pageLocale()==='zh',t=(cn,en)=>zh?cn:en;
  const panel=el('section',null,'reading-sharing');
  const copy=el('div'),title=el('label',null,'sharing-label');
  const status=el('span'),control=el('button',null,'sharing-toggle');
  status.id='sharing-status-'+(result.id||entry());
  status.setAttribute('role','status');
  control.type='button';
  control.setAttribute('role','switch');
  control.id='sharing-control-'+(result.id||entry());
  title.htmlFor=control.id;
  control.setAttribute('aria-describedby',status.id);
  if(accountId)control.setAttribute('aria-haspopup','dialog');
  copy.append(title,status);
  panel.append(copy,control);
  let busy=false,sequence=0;
  const messages={
    private:'',
    pending:t('正在审核，暂未公开',uiLabel('Under review · Not public yet')),
    hidden:t('分享已隐藏',uiLabel('Sharing hidden')),
    loading:t('正在确认分享状态…',uiLabel('Checking sharing status…')),
    error:t('暂时无法确认分享状态',uiLabel('Sharing status unavailable')),
  };
  function display(state){
    const active=['map','gallery','both'].includes(state);
    title.textContent=t('公开分享',uiLabel('Public sharing'));
    control.setAttribute('aria-label',title.textContent);
    control.setAttribute('aria-checked',String(active));
    control.hidden=state==='loading'||state==='error';
    status.hidden=active||state==='private';
    status.textContent=messages[state]||'';
    retry.hidden=state!=='error';
  }
  const retry=el('button',t('重试',uiLabel('Retry')),'text-action');
  retry.type='button';
  copy.append(retry);
  function update(items){
    sequence++;
    display(items?sharingState(items):'error');
  }
  async function refresh(){
    if(!accountId || !entry())return update([]);
    const request=++sequence;
    display('loading');
    try{
      const {items}=await api('gallery/sharing?entry='+resource(entry()));
      if(request===sequence)update(items);
    }catch{if(request===sequence)update(null);}
  }
  retry.addEventListener('click',refresh);
  async function open(){
    if(!accountId){
      rememberReading(result);
      tab.put('journalSave',result.id);
      location.assign(url('signin',{next:'share'}));
      return;
    }
    if(busy)return;
    busy=true;
    control.disabled=true;
    control.setAttribute('aria-busy','true');
    panel.querySelector('.slot-feedback')?.remove();
    try{
      if(!entry()){
        showMapDraftSharing(result,control,accountId,update,save);
        return;
      }
      // The switch reflects confirmed public posts only. Opening or dismissing
      // the dialog never publishes or removes a post.
      await showEntrySharing(entry(),control,undefined,'map',update);
    }catch(error){
      note(panel,error.message,'bad');
      void refresh();
    }finally{busy=false;control.disabled=false;control.removeAttribute('aria-busy');}
  }
  control.addEventListener('click',open);
  void refresh();
  return {panel,update,refresh,open};
}
