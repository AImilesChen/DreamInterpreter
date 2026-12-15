import {element,link,formatDate} from './dom.js';
import {api,resource} from './integration-api.js';

const styles={auto:'Dream art',moonlight:'Moonlight',watercolor:'Watercolor',surreal:'Surreal'};
const labelFor=model=>model.startsWith('@cf/')?'FLUX.1 Schnell':'FLUX.2 Pro';

export function connectArt(entry,mount) {
  const panel=element('section',null,'dream-art');
  panel.id='art';
  panel.setAttribute('aria-label','Private dream art');
  const heading=element('div',null,'art-heading');
  const credit=element('small');
  heading.append(element('h2','Dream art'),credit);
  const pictures=element('div',null,'art-pictures');
  const status=element('p','Checking image credits…','art-status');
  status.setAttribute('role','status');
  const controls=element('div');
  panel.append(heading,pictures,status,controls);
  mount.after(panel);
  if(location.hash==='#art') panel.scrollIntoView({block:'start'});
  let timer,active=true;
  window.addEventListener('pagehide',()=>{active=false;clearTimeout(timer);},{once:true});
  const button=(label,run,primary=false)=>{
    const action=element('button',label,'button'+(primary?' gold':''));
    action.type='button';
    action.addEventListener('click',run);
    return action;
  };
  function failure(error,recover) {
    controls.replaceChildren(button('Check status',recover));
    status.textContent=error.message||'Unable to check image status.';
  }
  function showImage(item) {
    const path='/api/art/'+resource(item.id)+'/image';
    const picture=element('figure');
    const img=element('img');
    img.src=path;
    img.alt=styles[item.style]+' illustration of your saved dream';
    img.loading='lazy';
    img.addEventListener('error',()=>{img.replaceWith(element('p','Image unavailable. Refresh to try again.'));});
    const caption=element('figcaption');
    const download=link(path+'?download=1','Download JPG');
    download.download='dream-art-ai.jpg';
    caption.append(element('small','AI · '+labelFor(item.model)+' · '+styles[item.style]+' · '+formatDate.format(new Date(item.createdAt))),download);
    picture.append(img,caption);
    picture.append(link('/dream-art?tab=mine&art='+resource(item.id),'Sharing settings','back'));
    return picture;
  }
  async function observe(job,cancel=false) {
    clearTimeout(timer);
    controls.replaceChildren();
    try {
      const item=await api('art/'+resource(job.id),cancel?'DELETE':'GET');
      if (item.status==='processing') return pending(item);
      if(item.status==='ready') return load('Saved privately with this dream.');
      if(item.status==='cancelled') return load('Cancelled. No image credit was used.');
      return load(item.failure==='filtered'?'This scene did not pass the safety check. Try another dream.':
        'Your image could not be saved. No image credit was used. Please try again.');
    } catch(error) {failure(error,()=>observe(job));}
  }
  function pending(job) {
    if(!active) return;
    status.textContent='Creating your illustration… You can leave this page and return to the journal.';
    controls.replaceChildren(button('Cancel generation',()=>observe(job,true)));
    timer=setTimeout(()=>observe(job),2200);
  }
  function formFor(allowance,safety) {
    if(safety?.blocked){
      status.textContent='This scene cannot be illustrated safely. No image credit was used.';
      return;
    }
    if(safety?.alternative)status.textContent='Sensitive details will be omitted from the illustration. Your original dream will stay unchanged.';
    const provider=allowance.tier==='member'?'fal.ai':'Cloudflare Workers AI';
    const consent=element('label',null,'art-consent');
    const check=element('input');
    check.type='checkbox';
    check.autocomplete='off';
    const text=element('span','I agree to send a description based on this dream to '+provider+' for an AI illustration. ');
    const policy=link('/privacy-policy','Privacy Policy');
    policy.target='_blank';
    policy.rel='noopener';
    text.append(policy);
    consent.append(check,text);
    const create=button('Create dream art',()=>{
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
    status.textContent='Starting your illustration…';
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
    controls.replaceChildren();
    try {
      const {items,allowance,enabled,version,safety}=await api('art?entry='+resource(entry.id));
      const available=allowance.remaining;
      credit.textContent=allowance.tier==='free'?(available?'1 free image left':'Free image used'):available+' / '+allowance.limit+' images left this month';
      pictures.replaceChildren(...items.filter(item=>item.status==='ready').map(showImage));
      const job=items.find(item=>item.status==='processing');
      if(job) {credit.textContent='In progress';return pending(job);}
      if(!enabled) {status.textContent='Image generation is temporarily unavailable.';return;}
      if(!available) {
        status.textContent=message|| (allowance.resetsAt?'Your image credits renew on '+formatDate.format(new Date(allowance.resetsAt))+'.':'Your free image has been used. Saved images remain available to download.');
        if(!allowance.resetsAt)controls.append(link('/subscription','See membership options','button'));
        return;
      }
      if(version!==entry.updatedAt) {status.textContent='This dream changed. Refresh to review it before creating art.';return;}
      status.textContent=message||'Create a private illustration from the dream above. This uses one image credit and keeps your reading balance unchanged.';
      formFor(allowance,safety);
    } catch(error) {failure(error,()=>load());}
  }
  load();
}
