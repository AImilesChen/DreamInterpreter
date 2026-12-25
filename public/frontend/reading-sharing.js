import {element as el,note} from './dom.js';
import {api,resource} from './integration-api.js';
import {pageLocale} from './locale.js';
import {showEntrySharing} from './gallery.js';

// An entry can have several independent versions in the gallery and on the map.
export function sharingState(items){
  const live=items.filter(p=>p.status==='published');
  const map=live.some(p=>p.map),gallery=live.some(p=>p.gallery);
  if(map || gallery)return map && gallery?'both':map?'map':'gallery';
  if(items.some(p=>p.status==='pending'))return 'pending';
  return items.length?'hidden':'private';
}

export function readingSharing(result,save,preferMap=false){
  const zh=pageLocale()==='zh',t=(cn,en)=>zh?cn:en;
  const panel=el('section',null,'reading-sharing');
  const copy=el('div'),title=el('h2',t('公开分享','Public sharing'));
  const status=el('p'),hint=el('p'),control=el('button',null,'sharing-toggle');
  status.id='sharing-status';
  status.setAttribute('role','status');
  control.type='button';
  control.setAttribute('role','switch');
  control.setAttribute('aria-label',title.textContent);
  control.setAttribute('aria-describedby',status.id);
  control.setAttribute('aria-haspopup','dialog');
  copy.append(title,status,hint);
  panel.append(copy,control);
  let busy=false,sequence=0;
  const messages={
    private:preferMap?t('仅自己可见 · 等待确认分享到梦境地图','Private · Confirm before sharing on Dream Map'):t('仅自己可见','Only you can see this dream'),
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
    hint.textContent=state==='private'
      ? (result.savedId?'':t('打开时会先存入私人日记。','Opening settings saves this dream privately. '))+
        t('选择要分享的内容，预览并确认后才会公开。地图只显示你选择的国家或地区，感想始终保密。',
          'Choose what to share and confirm a preview first. The map shows only your chosen country or region. Reflections stay private.')
      : t('打开分享设置，查看或撤回已提交的内容。','Open sharing settings to review or withdraw shared versions.');
    hint.hidden=state==='loading'||state==='error';
    retry.hidden=state!=='error';
  }
  const retry=el('button',t('重试','Retry'),'text-action');
  retry.type='button';
  copy.append(retry);
  function update(items){
    sequence++;
    display(items?sharingState(items):'error');
  }
  async function refresh(){
    if(!result.savedId)return update([]);
    const request=++sequence;
    display('loading');
    try{
      const {items}=await api('gallery/sharing?entry='+resource(result.savedId));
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
      if(!result.savedId)await save();
      // The switch reflects confirmed public posts only. Opening or dismissing
      // the dialog never publishes or removes a post.
      await showEntrySharing(result.savedId,control,undefined,preferMap?'map':undefined,update);
    }catch(error){
      note(panel,error.message,'bad');
      void refresh();
    }finally{busy=false;control.disabled=false;}
  });
  void refresh();
  return {panel,update,refresh};
}
