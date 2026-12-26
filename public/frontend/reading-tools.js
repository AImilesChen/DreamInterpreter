import {uiLabel} from './ui-label.js';
import {element,link,note} from './dom.js';
import {api,resource,tab} from './integration-api.js';
import {pageLocale,translatedPath} from './locale.js';
import {translate} from './zh.js';
import {attachReflections} from './reflections.js';
import {showSharing} from './gallery.js';
import {readingSharing} from './reading-sharing.js';
import {rememberReading} from './reading-history.js';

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
      trigger.addEventListener('click',reveal);
      const load=async()=>{
        area.replaceChildren();
        trigger.disabled=true;
        try{
          await loadArt({area,trigger,createLabel,result,state,url,token,markSaved,sharing,t,makeOffer,offerAnchor:layout||tools});
          // Keep the standalone report's illustrated layout for existing art.
          if(layout && area.querySelector('img')){
            layout.classList.add('with-art');
            layout.prepend(area);
            area.hidden=false;
            trigger.removeAttribute('aria-expanded');
          }
        }catch(error){
          const retry=element('button',t('重试',uiLabel('Retry')),'button');
          retry.type='button';
          retry.addEventListener('click',load);
          trigger.textContent=t('查看梦境图片',uiLabel('View dream image'));
          area.replaceChildren(element('p',error.message,'art-status'),retry);
        }finally{trigger.disabled=false;}
      };
      if(home)mount.addEventListener('toggle',load,{once:true});
      else void load().then(()=>{if(action==='illustrate')reveal();});
    }
  }
  if(action==='reflect'&&state.account)reflect();
  return sharing;
}

async function loadArt({area,trigger,createLabel,result,state,url,token,markSaved,sharing,t,makeOffer,offerAnchor}){
  const create=element('button',t('确认生成',uiLabel('Generate image')),'button gold');
  create.type='button';
  const status=element('p',state.imageAllowance?.tier==='free'?t('首张免费，画作会和本次解读一起存入私人日记。',uiLabel('Your first image is free. We’ll save it with this reading in your private journal.')):t('使用一次生图额度，画作和解读将存入私人日记。',uiLabel('Uses one image credit and saves the artwork with this reading in your private journal.')),'art-status');
  status.setAttribute('role','status');
  const provider=state.imageAllowance?.tier==='member'?'fal.ai':uiLabel('Cloudflare Workers AI');
  const info=element('small',t('生成画作会将梦境描述发送给 '+provider+'。',uiLabel('Creating art sends a description of your dream to ')+provider+'. '));
  info.append(link('/privacy-policy',t('隐私政策',uiLabel('Privacy Policy'))));
  const heading=element('h2',t('梦境画作',uiLabel('Dream art')));
  const artwork=element('div',null,'reading-art-cover');
  artwork.setAttribute('aria-hidden','true');
  area.append(artwork,heading,create,status,info);
  const storage='illustrate-'+token;
  async function show(job,temporary=false) {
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
      create.disabled=false;
      area.replaceChildren(artwork,heading,status,create,info);return;
    }
    trigger.textContent=t('查看梦境图片',uiLabel('View dream image'));
    const img=element('img');
    img.src='/api/art/'+resource(job.id)+'/image'+(temporary?'?reading='+resource(token):'');img.alt=translate('AI illustration of your dream');
    const actions=element('div',null,'row');
    if(temporary){
      for(const intent of state.services.map?['save']:['save','share']){
        const a=link(url('signin',{next:intent}),state.account?(intent==='save'?translate('Save privately'):translate('Share')):(intent==='save'?translate('Sign in to save privately'):translate('Sign in to share')),intent==='save'?'button gold':'button');
        a.addEventListener('click',()=>tab.put('journalSave',token));
        actions.append(a);
      }
      status.textContent=translate('This image expires with your reading.');
      area.replaceChildren(img,status,actions);
    }else if(state.services.map){
      actions.append(link(img.src+'?download=1',translate('Download artwork')));
      area.replaceChildren(img,actions);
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
      area.replaceChildren(img,actions);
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
  }
  async function generate(){
    if(create.disabled)return;

    create.disabled=true;status.textContent=t('正在准备画作…',uiLabel('Preparing your illustration…'));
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
      create.disabled=false;
      if(error.code!=='network')tab.drop(storage);
    }
  }
  create.addEventListener('click',generate);
  create.disabled=true;
  if(result.temporaryArt&&result.temporaryArt.status!=='failed')await show(result.temporaryArt,true);
  if(result.savedId){
    const data=await api('art?entry='+resource(result.savedId));
    const existing=data.items.find(a=>a.status==='processing'||a.status==='ready');
    if(existing)await show(existing);
  }
  create.disabled=false;
  if(area.contains(create) && !state.imageAllowance?.remaining){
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
