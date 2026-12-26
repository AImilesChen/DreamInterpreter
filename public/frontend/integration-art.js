import {uiLabel} from './ui-label.js';
import {translate} from './zh.js';
import {pageLocale} from './locale.js';
import {element,link,formatDate} from './dom.js';
import {api,resource} from './integration-api.js';

const styles={auto:uiLabel('Dream art'),moonlight:uiLabel('Moonlight'),watercolor:uiLabel('Watercolor'),surreal:uiLabel('Surreal')};
const labelFor=model=>model==='openai-imagegen'?'OpenAI':model.startsWith('@cf/')?'FLUX.1 Schnell':'FLUX.2 Pro';

export function connectArt(entry,mount) {
  const zh=pageLocale()==='zh';
  const panel=element('section',null,'dream-art');
  panel.id='art';
  panel.setAttribute('aria-label',translate('Private dream art'));
  const heading=element('div',null,'art-heading');
  const credit=element('small');
  heading.append(element('h2',translate('Dream art')),credit);
  const pictures=element('div',null,'art-pictures');
  const status=element('p',translate('Checking image credits…'),'art-status');
  status.setAttribute('role','status');
  const controls=element('div');
  panel.append(heading,pictures,status,controls);
  mount.after(panel);
  if(location.hash==='#art') panel.scrollIntoView({block:'start'});
  let timer,active=true;
  window.addEventListener('pagehide',()=>{active=false;clearTimeout(timer);},{once:true});
  const button=(label,run,primary=false)=>{
    const action=element('button',translate(label),'button'+(primary?' gold':''));
    action.type='button';
    action.addEventListener('click',run);
    return action;
  };
  function failure(error,recover) {
    controls.replaceChildren(button(uiLabel('Check status'),recover));
    status.textContent=error.message||translate('Unable to check image status.');
  }
  function showImage(item) {
    const path='/api/art/'+resource(item.id)+'/image';
    const picture=element('figure');
    const img=element('img');
    img.src=path;
    img.alt=pageLocale()==='pt'?'Imagem do seu sonho · '+translate(styles[item.style]):pageLocale()==='fr'?'Votre rêve en image · '+translate(styles[item.style]):pageLocale()==='ja'?'夢のアート（'+translate(styles[item.style])+'）':pageLocale()==='de'?'Dein Traumbild · '+translate(styles[item.style]):pageLocale()==='es'?'Imagen de tu sueño · '+styles[item.style]:zh?'你的梦境配图 · '+translate(styles[item.style]):styles[item.style]+' illustration of your saved dream';
    img.loading='lazy';
    img.addEventListener('error',()=>{img.replaceWith(element('p',translate('Image unavailable. Refresh to try again.')));});
    const caption=element('figcaption');
    const download=link(path+'?download=1',translate('Download JPG'));
    download.download='dream-art-ai.jpg';
    caption.append(element('small','AI · '+labelFor(item.model)+' · '+translate(styles[item.style])+' · '+formatDate.format(new Date(item.createdAt))),download);
    picture.append(img,caption);
    picture.append(link('/dream-art?tab=mine&art='+resource(item.id),translate('Sharing settings'),'back'));
    return picture;
  }
  async function observe(job,cancel=false) {
    clearTimeout(timer);
    controls.replaceChildren();
    try {
      const item=await api('art/'+resource(job.id),cancel?'DELETE':'GET');
      if (item.status==='processing') return pending(item);
      if(item.status==='ready') return load(uiLabel('Saved privately with this dream.'));
      if(item.status==='cancelled') return load(uiLabel('Cancelled. No image credit was used.'));
      return load(item.failure==='filtered'?uiLabel('This scene did not pass the safety check. Try another dream.'):
        uiLabel('Your image could not be saved. No image credit was used. Please try again.'));
    } catch(error) {failure(error,()=>observe(job));}
  }
  function pending(job) {
    if(!active) return;
    status.textContent=translate('Creating your illustration… You can leave this page and return to the journal.');
    controls.replaceChildren(button(uiLabel('Cancel generation'),()=>observe(job,true)));
    timer=setTimeout(()=>observe(job),2200);
  }
  function formFor(allowance,safety) {
    if(safety?.blocked){
      status.textContent=translate('This scene cannot be illustrated safely. No image credit was used.');
      return;
    }
    if(safety?.alternative)status.textContent=translate('Sensitive details will be omitted from the illustration. Your original dream will stay unchanged.');
    const provider=allowance.tier==='member'?'fal.ai':uiLabel('Cloudflare Workers AI');
    const consent=element('label',null,'art-consent');
    const check=element('input');
    check.type='checkbox';
    check.autocomplete='off';
    const text=element('span',pageLocale()==='pt'?'Autorizo o envio de uma descrição da cena do meu sonho para '+provider+' para gerar a imagem.':pageLocale()==='fr'?'J’accepte qu’une description de la scène de mon rêve soit envoyée à '+provider+' pour créer l’image.':pageLocale()==='ja'?'画像生成のために、この夢をもとにした場面の説明を'+provider+'に送信することに同意します。':pageLocale()==='de'?'Ich stimme zu, dass eine Beschreibung dieses Traums zur Bilderstellung mit KI an '+provider+' übermittelt wird. ':pageLocale()==='es'?'Acepto enviar a '+provider+' una descripción basada en este sueño para crear una imagen con IA. ':zh?'我同意将基于这篇梦境的画面描述发送给 '+provider+'，用于生成 AI 配图。 ':uiLabel('I agree to send a description based on this dream to ')+provider+' for an AI illustration. ');
    const policy=link('/privacy-policy',translate('Privacy Policy'));
    policy.target='_blank';
    policy.rel='noopener';
    text.append(policy);
    consent.append(check,text);
    const create=button(uiLabel('Create dream art'),()=>{
      if (!check.checked || create.disabled) return;
      create.disabled=true;
      submit({entryId:entry.id,version:entry.updatedAt,style:'auto',consent:true,tier:allowance.tier,requestKey:crypto.randomUUID()});
    },true);
    create.disabled=true;
    check.addEventListener('change',()=>{create.disabled=!check.checked;});
    controls.append(consent,create);
  }
  async function submit(payload) {
    controls.replaceChildren();
    status.textContent=translate('Starting your illustration…');
    try {
      const job=await api('art','POST',payload);
      if(job.status==='processing') pending(job);
      else await observe(job);
    } catch(error) {
      // An uncertain result must be checked against the same key, never resubmitted as a new job.
      if(error.code==='network') return failure(error,()=>submit(payload));
      await load(error.message);
    }
  }
  async function load(message='') {
    message=translate(message);
    controls.replaceChildren();
    try {
      const {items,allowance,enabled,version,safety}=await api('art?entry='+resource(entry.id));
      const available=allowance.remaining;
      credit.textContent=allowance.tier==='free'?translate(available?uiLabel('1 free image left'):uiLabel('Free image used')):zh?'本月剩余画作额度 '+available+' / '+allowance.limit:available+' / '+allowance.limit+uiLabel(' images left this month');
      pictures.replaceChildren(...items.filter(item=>item.status==='ready').map(showImage));
      const job=items.find(item=>item.status==='processing');
      if(job) {credit.textContent=translate('In progress');return pending(job);}
      if(!enabled) {status.textContent=translate('Image generation is temporarily unavailable.');return;}
      if(!available) {
        status.textContent=message|| (allowance.resetsAt?(zh?'生图额度将于 '+formatDate.format(new Date(allowance.resetsAt))+' 重置。':uiLabel('Your image credits renew on ')+formatDate.format(new Date(allowance.resetsAt))+'.'):translate('Your free image has been used. Saved images remain available to download.'));
        if(!allowance.resetsAt)controls.append(link('/subscription',translate('See membership options'),'button'));
        return;
      }
      if(version!==entry.updatedAt) {status.textContent=translate('This dream changed. Refresh to review it before creating art.');return;}
      status.textContent=message||translate('Create a private illustration from the dream above. This uses one image credit and keeps your reading balance unchanged.');
      formFor(allowance,safety);
    } catch(error) {failure(error,()=>load());}
  }
  load();
}
