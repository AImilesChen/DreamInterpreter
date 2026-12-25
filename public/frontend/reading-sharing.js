import {element as el,note} from './dom.js';
import {api,resource,tab} from './integration-api.js';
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

export function wantsMap(id){
  return Boolean(id && (tab.get('mapShareReading.'+id)==='yes'||tab.get('mapShareReading')===id));
}

export function readingSharing(result,save,accountId){
  const preferMap=wantsMap(result.id);
  const entry=()=>result.mapEntryId||result.savedId;
  const zh=pageLocale()==='zh',t=(cn,en)=>zh?cn:en;
  const panel=el('section',null,'reading-sharing');
  const copy=el('div'),title=el('strong',t('公开分享','Public sharing'));
  const status=el('span'),control=el('button',null,'sharing-toggle');
  status.id='sharing-status-'+(result.id||entry());
  status.setAttribute('role','status');
  control.type='button';
  control.setAttribute('role','switch');
  control.setAttribute('aria-label',title.textContent);
  control.setAttribute('aria-describedby',status.id);
  control.setAttribute('aria-haspopup','dialog');
  copy.append(title,status);
  panel.append(copy,control);
  let busy=false,sequence=0;
  const messages={
    private:preferMap?t('待确认 · 尚未上地图','Confirm to share on Dream Map'):t('仅自己可见','Private'),
    pending:t('正在审核，暂未公开','Under review · Not public yet'),
    hidden:t('分享已隐藏','Sharing hidden'),
    map:t('已公开到梦境地图','Public on Dream Map'),
    gallery:t('已公开到梦境画廊','Public in Dream Art'),
    both:t('已公开到梦境地图和画廊','Public on Dream Map and Dream Art'),
    loading:t('正在确认分享状态…','Checking sharing status…'),
    error:t('暂时无法确认分享状态','Sharing status unavailable'),
  };
  function display(state){
    const active=['map','gallery','both'].includes(state);
    control.setAttribute('aria-checked',String(active));
    control.hidden=state==='loading'||state==='error';
    status.textContent=messages[state];
    retry.hidden=state!=='error';
  }
  const retry=el('button',t('重试','Retry'),'text-action');
  retry.type='button';
  copy.append(retry);
  function update(items){
    sequence++;
    if(items?.some(p=>p.map) && preferMap){
      tab.drop('mapShareReading.'+result.id);
      if(tab.get('mapShareReading')===result.id)tab.drop('mapShareReading');
      messages.private=t('仅自己可见','Private');
    }
    display(items?sharingState(items):'error');
  }
  async function refresh(){
    if(!entry())return update([]);
    const request=++sequence;
    display('loading');
    try{
      const {items}=await api('gallery/sharing?entry='+resource(entry()));
      if(request===sequence)update(items);
    }catch{if(request===sequence)update(null);}
  }
  retry.addEventListener('click',refresh);
  control.addEventListener('click',async()=>{
    if(busy)return;
    busy=true;
    control.disabled=true;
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
    }finally{busy=false;control.disabled=false;}
  });
  void refresh();
  return {panel,update,refresh};
}
