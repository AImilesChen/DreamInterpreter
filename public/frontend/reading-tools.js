import {uiLabel} from './ui-label.js';
import {element,link,note} from './dom.js';
import {api,resource,tab} from './integration-api.js';
import {pageLocale,translatedPath} from './locale.js';
import {translate} from './zh.js';
import {attachReflections} from './reflections.js';
import {showSharing} from './gallery.js';
import {readingSharing} from './reading-sharing.js';
import {rememberReading} from './reading-history.js';

function artworkZoom(img){
  const zoom=element('button',null,'art-zoom');
  zoom.type='button';
  zoom.setAttribute('aria-label',translate('Enlarge artwork'));
  zoom.setAttribute('aria-haspopup','dialog');
  zoom.append(img);
  zoom.addEventListener('click',()=>{
    const dialog=element('dialog',null,'art-lightbox');
    dialog.setAttribute('aria-label',img.alt);
    const close=element('button','×');
    close.type='button';
    close.setAttribute('aria-label',translate('Close'));
    dialog.append(close,img.cloneNode());
    dialog.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{dialog.remove();zoom.focus({preventScroll:true});},{once:true});
    document.body.append(dialog);
    dialog.showModal();
  });
  return zoom;
}

// The home card and the standalone report share the same private actions.
export function readingTools(mount,result,{state,url,token=result.id,markSaved,makeOffer,layout,action,home=false}){
  if(result.locked||result.status!=='ready'||!result.result)return;
  const zh=pageLocale()==='zh',t=(cn,en)=>zh?cn:en;
  const tools=element('div',null,'reading-tools');
  const notes=element('section'),row=element('div',null,'reading-actions');
  tools.append(notes,row);
  if(home)mount.append(tools);
  else mount.after(tools);

  function signIn(intent){
    rememberReading(result);
    tab.put('returnReading',token);
    location.assign(url('signin',{next:intent}));
  }
  const reflect=attachReflections(notes,result.savedId,token,markSaved,zh,
    state.account?null:()=>signIn('reflect'));
  const sharing=state.services.map?readingSharing(result,async()=>{
    const entry=await api('interpretations/'+resource(token)+'/save','POST',{});
    if(tab.get('result')===token)tab.drop('resultUntil');
    markSaved(entry.id);
    return entry;
  },state.account?.id,url):null;
  if(sharing)row.append(sharing.panel);

  if(state.services.art){
    const createLabel=t('生成梦境图片',uiLabel('Create dream image'));
    const trigger=element('button',createLabel,'button reading-art-trigger');
    trigger.type='button';
    row.prepend(trigger);
    if(!state.account)trigger.addEventListener('click',()=>signIn('illustrate'));
    else{
      const area=element('section',null,'dream-art result-art');
      area.id='dream-art';
      area.tabIndex=-1;
      trigger.setAttribute('aria-controls',area.id);
      tools.append(area);
      area.hidden=true;
      trigger.setAttribute('aria-expanded','false');
      function reveal(){
        if(area.parentElement===tools){
          area.hidden=!area.hidden;
          trigger.setAttribute('aria-expanded',String(!area.hidden));
          if(area.hidden)return;
        }
        area.focus({preventScroll:true});
        area.scrollIntoView({block:'center'});
      }
      let generate,requested=false;
      trigger.disabled=true;
      trigger.addEventListener('click',()=>{
        if(trigger.disabled||trigger.hidden)return;
        if(!generate)return reveal();
        requested=true;
        area.hidden=false;
        trigger.setAttribute('aria-expanded','true');
        return generate();
      });
      const load=async()=>{
        generate=undefined;
        area.replaceChildren();
        trigger.disabled=true;
        try{
          await loadArt({area,trigger,createLabel,result,state,url,token,markSaved,sharing,t,makeOffer,offerAnchor:layout||tools,
            onCreate:handler=>{generate=handler;},
            onReady:zoom=>{
              trigger.hidden=true;
              trigger.remove();
              area.hidden=false;
              if(layout){
                layout.classList.add('reading-layout','with-art');
                layout.prepend(area);
              }
              if(requested&&area.isConnected&&(!home||mount.open)){
                zoom.focus({preventScroll:true});
                area.scrollIntoView({block:'nearest'});
              }
            }});
        }catch(error){
          const retry=element('button',t('重试',uiLabel('Retry')),'button');
          retry.type='button';
          retry.addEventListener('click',load);
          trigger.textContent=t('查看梦境图片',uiLabel('View dream image'));
          area.replaceChildren(element('p',error.message,'art-status'),retry);
        }finally{trigger.disabled=false;}
      };
      if(home)mount.addEventListener('toggle',load,{once:true});
      else void load().then(()=>{
        if(action!=='illustrate')return;
        // A return URL can focus the action, but cannot spend an image credit.
        if(generate)trigger.focus();
        else reveal();
      });
    }
  }
  if(action==='reflect'&&state.account)reflect();
  return sharing;
}

async function loadArt({area,trigger,createLabel,result,state,url,token,markSaved,sharing,t,makeOffer,offerAnchor,onCreate,onReady}){
  const status=element('p',null,'art-status');
  status.setAttribute('role','status');
  const heading=element('h2',t('梦境画作',uiLabel('Dream art')));
  const artwork=element('div',null,'reading-art-cover');
  artwork.setAttribute('aria-hidden','true');
  const storage='illustrate-'+token;
  async function show(job,temporary=false) {
    onCreate(undefined);
    if(job.status==='processing'){
      trigger.textContent=t('查看生图进度',uiLabel('View progress'));
      area.replaceChildren(artwork,heading,status);
      status.textContent=t('正在创作梦境画作…',uiLabel('Creating your dream artwork…'));
      setTimeout(async()=>{
        try{await show(temporary?(await api('interpretations/'+resource(token))).temporaryArt:await api('art/'+resource(job.id)),temporary);}
        catch{status.textContent=translate('Refresh to check your illustration.');area.append(link(location.href,translate('Refresh')));}
      },2200);return;
    }
    tab.drop(storage);
    if(job.status!=='ready'){
      trigger.textContent=createLabel;
      status.textContent=translate('Your illustration was not saved. No image credit was used.');
      area.replaceChildren(status);
      enableCreation();return;
    }
    const img=element('img');
    img.src='/api/art/'+resource(job.id)+'/image'+(temporary?'?reading='+resource(token):'');img.alt=translate('AI illustration of your dream');
    const zoom=artworkZoom(img);
    const actions=element('div',null,'row');
    if(temporary){
      for(const intent of state.services.map?['save']:['save','share']){
        const a=link(url('signin',{next:intent}),state.account?(intent==='save'?translate('Save privately'):translate('Share')):(intent==='save'?translate('Sign in to save privately'):translate('Sign in to share')),intent==='save'?'button gold':'button');
        a.addEventListener('click',()=>tab.put('journalSave',token));
        actions.append(a);
      }
      status.textContent=translate('This image expires with your reading.');
      area.replaceChildren(zoom,status,actions);
    }else if(state.services.map){
      actions.append(link(img.src+'?download=1',translate('Download artwork')));
      area.replaceChildren(zoom,actions);
    }else{
      const share=element('button',translate('Share artwork'),'button gold');
      share.type='button';
      share.addEventListener('click',async()=>{
        if(share.disabled)return;
        share.disabled=true;
        try{await showSharing(job.id,share,sharing?.update);}
        catch(error){note(area,error.message,'bad');}
        finally{share.disabled=false;}
      });
      actions.append(share,link(img.src+'?download=1',translate('Download artwork')));
      area.replaceChildren(zoom,actions);
      api('gallery/mine?art='+resource(job.id)).then(({items})=>{
        if(items.some(i=>i.id===job.id&&i.post))share.textContent=translate('Manage sharing');
      }).catch(()=>{});
    }
    if(state.services.stripe&&state.allowance.limit===1){
      const more=element('button',translate('Create another image'),'button');
      more.type='button';
      more.addEventListener('click',()=>{more.remove();const offer=makeOffer();offerAnchor.after(offer);offer.scrollIntoView({block:'nearest'});});
      actions.append(more);
    }else if(state.account&&state.imageAllowance?.tier==='member'&&state.imageAllowance.remaining){
      const next=element('button',temporary?translate('Save & create another image'):translate('Create another image'),'button');
      next.type='button';
      next.addEventListener('click',async()=>{
        if(next.disabled)return;
        next.disabled=true;
        try{
          const id=result.savedId||(await api('interpretations/'+resource(token)+'/save','POST',{})).id;
          location.assign(translatedPath('/dream-art?tab=create&entry='+resource(id)));
        }catch(error){note(area,error.message,'bad');next.disabled=false;}
      });
      actions.append(next);
    }
    onReady(zoom);
  }
  async function generate(){
    trigger.disabled=true;
    status.textContent=t('正在准备画作…',uiLabel('Preparing your illustration…'));
    area.replaceChildren(status);
    try{
      const requestKey=tab.get(storage)||crypto.randomUUID();
      tab.put(storage,requestKey);
      const saved=await api('interpretations/'+resource(token)+'/save','POST',{});
      if(tab.get('result')===token)tab.drop('resultUntil');
      markSaved(saved.id);
      if(saved.description!==(result.originalDream??result.result.details))throw Error(t('梦境已修改，请打开日记为最新版本配图。',uiLabel('This entry has changed. Open your journal to illustrate the current version.')));
      const job=await api('art','POST',{entryId:saved.id,version:saved.updatedAt,style:'auto',consent:true,tier:state.imageAllowance.tier,requestKey});
      await show(job);
    }catch(error){
      status.textContent=error.message;
      if(error.code!=='network')tab.drop(storage);
    }finally{trigger.disabled=false;}
  }
  if(result.temporaryArt&&result.temporaryArt.status!=='failed')return show(result.temporaryArt,true);
  if(result.savedId){
    const data=await api('art?entry='+resource(result.savedId));
    const existing=data.items.find(a=>a.status==='processing'||a.status==='ready');
    if(existing)return show(existing);
  }
  enableCreation();
  function enableCreation(){
    if(state.imageAllowance?.remaining){
      trigger.textContent=createLabel;
      onCreate(generate);
      return;
    }
    trigger.textContent=t('查看生图额度',uiLabel('View image credits'));
    if(state.services.stripe&&state.imageAllowance?.tier==='free'){
      const more=element('button',t('查看图片套餐',uiLabel('View image plans')),'button');
      more.type='button';
      more.addEventListener('click',()=>{
        more.remove();const offer=makeOffer();
        offerAnchor.after(offer);offer.scrollIntoView({block:'nearest'});
      });
      area.replaceChildren(artwork,heading,element('p',t('免费生图额度已用完。',uiLabel('You’ve used your free image.'))),more);
    }
    else area.replaceChildren(element('p',t('本月的生图额度已用完。',uiLabel('No image credits remaining this month.'))),link('/account?view=billing',translate('Open billing')));
  }
}
