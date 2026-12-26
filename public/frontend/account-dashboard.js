import {esLabel} from './es.js';
import {translate} from './zh.js';
import {element as el,link,note,formatDate} from './dom.js';
import {api,resource,tab} from './integration-api.js';
import {rememberReading} from './reading-history.js';
import {consentChoice} from './reading-consent.js';
import {pageLocale} from './locale.js';

const when=new Intl.DateTimeFormat(pageLocale()==='zh'?'zh-CN':pageLocale()==='es'?'es':'en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
function icon(name){
  const img=el('img',null,'account-icon');
  img.src='/ui/assets/icons/'+name+'.svg';img.alt='';img.width=img.height=22;
  return img;
}
function action(href,label,name,cls=''){
  const a=link(href,label,cls);
  if(name)a.prepend(icon(name));
  return a;
}
function stamp(time){
  const tag=el('time',when.format(time));
  tag.dateTime=new Date(time).toISOString();
  return tag;
}
function cover(item){
  const frame=el('div',null,'account-cover');
  frame.setAttribute('aria-hidden','true');
  frame.append(el('span',null,'account-moon'));
  if(item?.artId){
    const image=el('img');
    image.alt='';image.loading='lazy';
    image.onerror=()=>image.remove();
    image.src='/api/art/'+resource(item.artId)+'/image'+(item.savedId?'':'?reading='+resource(item.id));
    frame.append(image);
  }
  return frame;
}

export function accountPlan(state){
  const zh=pageLocale()==='zh';
  const m=state.membership,active=m?.status==='active',overdue=m?.status==='past_due';
  const name=m?.trialing?esLabel('Annual trial'):active?(m.plan==='annual'?esLabel('Annual plan'):esLabel('Monthly plan')):overdue?esLabel('Payment overdue'):esLabel('Free plan');
  const dates=[];
  if(m?.trialing){
    dates.push((zh?(m.renews?'首次扣款 US$39.99 · ':'试用结束于 '):m.renews?esLabel('First charge · US$39.99 on '):esLabel('Trial ends '))+when.format(m.periodEnd));
  }else if(active){
    const reset=state.imageAllowance?.resetsAt;
    if(reset&&reset===m.periodEnd&&m.renews)dates.push((zh?'续订并重置画作额度 · ':esLabel('Renews and image credits reset '))+formatDate.format(reset));
    else {
      if(reset&&reset<m.periodEnd)dates.push((zh?'画作额度重置 · ':esLabel('Image credits reset '))+formatDate.format(reset));
      dates.push((zh?(m.renews?'续订日期 · ':'有效期至 '):m.renews?esLabel('Renews '):esLabel('Access until '))+formatDate.format(m.periodEnd));
    }
  }
  return {active,overdue,name,dates};
}

function quota(title,kind,balance){
  const box=el('div',null,'quota-card '+kind);
  const label=el('span',title);
  label.prepend(icon(kind==='images'?'cloud-moon':'sparkle'));
  const value=el('span',null,'quota-number');
  if(balance?.unlimited){
    value.append(el('strong',translate('Unlimited')));
    box.append(label,value);
  }else if(balance){
    value.append(el('strong',String(balance.remaining)),' / '+balance.limit+(pageLocale()==='zh'?' 可用':esLabel(' left')));
    const bar=el('meter');
    bar.min=0;bar.max=balance.limit;bar.value=balance.remaining;
    bar.setAttribute('aria-label',pageLocale()==='zh'?(kind==='images'?'剩余画作额度':'剩余解梦额度'):title+esLabel(' remaining'));
    box.append(label,value,bar);
  }else{
    value.textContent=translate('Unavailable');
    box.append(label,value);
  }
  return box;
}

function resultLink(url,item,label,cls='',hash=''){
  const a=link(url('result')+hash,label,cls);
  a.onclick=event=>{
    if(item.expiresAt && item.expiresAt<=Date.now()){
      event.preventDefault();location.reload();return;
    }
    rememberReading(item);
  };
  return a;
}
function jumpCard(href,title,caption,name){
  const a=link(href,'','account-jump');
  const copy=el('div');
  copy.append(el('strong',title),el('span',caption));
  a.append(icon(name),copy,icon('arrow-up-right'));
  return a;
}
function settings(state,url){
  const box=el('section',null,'account-settings');
  box.append(el('h2',translate('Account settings')));
  const row=(href,label,name)=>{
    const a=action(href,label,name);
    a.append(icon('chevron-right'));box.append(a);
  };
  if(state.services.stripe)row(url('billing'),esLabel('Membership & billing'),'credit-card');
  const details=el('details'),toggle=el('summary',translate('Privacy & AI consent'));
  toggle.prepend(icon('shield-check'));toggle.append(icon('chevron-down'));
  const body=el('div',null,'privacy-controls'),consent=consentChoice(state.account);
  const status=el('p'),withdraw=el('button',translate('Withdraw AI consent'),'button');
  status.setAttribute('role','status');
  function refresh(){
    const allowed=consent.allowed();
    status.textContent=allowed?translate('You’ve agreed to send dreams to DeepSeek in China for interpretation. You can withdraw consent before your next submission.'):
      translate('No AI consent is stored for this account in this browser. You can review how AI processing works before submitting a dream.');
    withdraw.hidden=!allowed;
  }
  withdraw.onclick=()=>{consent.withdraw();refresh();toggle.focus();};
  details.ontoggle=refresh;
  window.addEventListener('storage',refresh);
  refresh();
  body.append(status,withdraw,link(url('privacy'),translate('Privacy policy')),link(url('contact-privacy'),translate('Privacy and account requests')));
  details.append(toggle,body);box.append(details);
  row(url('contact'),esLabel('Help & support'),'mail');
  const signout=el('button',translate('Sign out'),'account-logout');
  signout.prepend(icon('arrow-left'));
  box.append(signout);
  if(state.canReviewArt && state.galleryQueue){
    box.append(el('h2',translate('Community moderation'),'moderation-heading'));
    row('/dream-art?tab=review',translate('Review artwork')+' ('+state.galleryQueue.pending+')','eye-off');
    row('/dream-art?tab=review&queue=reports',translate('Reports')+' ('+state.galleryQueue.reports+')','circle-alert');
  }
  return {box,signout};
}

export function focusState(state,item){
  if(item?.locked)return state.allowance.unlimited?'resume':'locked';
  if(state.previewPending)return 'pending';
  if(state.previewAvailable)return 'preview';
  if(state.allowance.unlimited||state.allowance.remaining>0)return 'start';
  return 'used';
}

function spotlight(state,url,item){
  const mode=focusState(state,item),panel=el('section',null,'account-focus');
  const copy=el('div',null,'focus-copy'),meta=el('div',null,'focus-meta');
  const buttons=el('div',null,'focus-actions');
  const locked=item?.locked;
  if(item){
    const tag=el('span',locked?translate('Preview'):item.savedId?translate('Saved'):translate('Temporary'),'reading-tag');
    if(locked)tag.prepend(icon('lock-keyhole'));
    meta.append(tag,stamp(item.createdAt));
    if(item.expiresAt){
      const until=el('span',null,'expires');
      until.title=(pageLocale()==='zh'?'到期时间 ':esLabel('Expires '))+when.format(item.expiresAt);
      until.dataset.expires=String(item.expiresAt);
      meta.append(until);
    }
    copy.append(meta,el('h2',item.title||(pageLocale()==='zh'?'你的梦境解读':esLabel('Your dream reading')),'dream-title'),el('p',item.excerpt,'dream-snippet'));
    if(locked){
      if(mode==='resume')buttons.append(resultLink(url,item,esLabel('Finish reading'),'button gold'));
      else if(mode==='locked'&&state.services.stripe){
        const unlock=resultLink(url,item,esLabel('Unlock full reading'),'button gold','#membership-options');
        unlock.prepend(icon('lock-keyhole'));buttons.append(unlock);
      }
      buttons.append(resultLink(url,item,esLabel('View preview'),'secondary-action'));
    }else{
      buttons.append(resultLink(url,item,esLabel('Read interpretation'),'button gold'));
      if(!item.savedId){
        const save=el('button',translate('Save to journal'),'secondary-action');
        save.onclick=async()=>{
          if(save.disabled)return;
          save.disabled=true;save.textContent=translate('Saving…');
          try{
            const entry=await api('interpretations/'+resource(item.id)+'/save','POST',{});
            if(tab.get('result')===item.id)tab.drop('resultUntil');
            item.savedId=entry.id;item.expiresAt=null;
            tag.textContent=translate('Saved');meta.querySelector('.expires')?.remove();
            save.replaceWith(link(url('entry',{entry:entry.id}),translate('Open journal entry'),'secondary-action'));
          }catch(err){note(copy,err.message,'bad');save.disabled=false;save.textContent=translate('Save to journal');}
        };
        buttons.append(save);
      }
      if(state.services.art&&state.imageAllowance?.remaining&&!item.artId){
        buttons.append(resultLink(url,item,esLabel('Create dream art'),'secondary-action','#dream-art'));
      }
    }
  }else{
    const content={
      start:[esLabel('What did you dream about?'),state.allowance.limit===1?esLabel('Your first full reading is free. Start with a scene or a feeling you remember.'):esLabel('Write down the details while they’re still fresh.'),esLabel('Interpret my dream')],
      preview:[esLabel('One free preview left'),esLabel('Explore the opening of your next interpretation before deciding whether to subscribe.'),esLabel('Preview my next dream')],
      used:[esLabel('Your free readings are used'),esLabel('Your journal and the dream dictionary are still available. Membership includes unlimited readings and 30 images per month.'),esLabel('View plans')],
      pending:[esLabel('Preparing your preview'),esLabel('Your reading is in progress. You can check back without submitting the dream again.'),esLabel('Check status')]
    }[mode];
    copy.append(el('h2',content[0]),el('p',content[1]));
    const dest=mode==='used'?url('plans'):mode==='pending'?url('signin'):'/#interpret';
    if(mode!=='used'||state.services.stripe)buttons.append(link(dest,content[2],'button gold'));
  }
  copy.append(buttons);panel.append(cover(item),copy);
  return panel;
}
function row(url,item){
  const a=resultLink(url,item,'','account-reading');
  const copy=el('div'),title=el('strong',item.title||translate('Dream reading'));
  copy.append(title,el('span',item.excerpt,'dream-snippet'),stamp(item.createdAt));
  a.append(cover(item),copy,el('span',item.locked?translate('Preview'):item.savedId?translate('Saved'):translate('Temporary'),'reading-tag'),icon('chevron-right'));
  return a;
}

function populateHistory(state,url,focus,list,planLink,startLink){
  const rows=el('div'),more=el('button',translate('Show more dreams'),'button'),message=el('p');
  const title=el('h2',translate('Recent dreams'));
  const heading=el('div',null,'history-heading');
  heading.append(title,link(url('journal'),translate('Open journal →')));
  list.append(heading,rows,more,message);
  list.hidden=true;
  focus.setAttribute('aria-busy','true');
  focus.append(el('p',translate('Loading your dreams…')));
  let items=[],next=null,count=3,primary;
  function refreshTime(){
    if(items.some(i=>i.expiresAt && i.expiresAt<=Date.now())){location.reload();return;}
    const until=focus.querySelector('[data-expires]');
    if(!until)return;
    const minutes=Math.max(1,Math.ceil((Number(until.dataset.expires)-Date.now())/60000));
    until.textContent=pageLocale()==='zh'?(minutes>=60?Math.floor(minutes/60)+' 小时 ':'')+(minutes%60?minutes%60+' 分钟':'')+'后到期':esLabel('Expires in ')+(minutes>=60?Math.floor(minutes/60)+'h ':'')+(minutes%60?minutes%60+'m':'');
  }
  function render(){
    const other=items.filter(i=>i!==primary);
    rows.replaceChildren(...other.slice(0,count).map(item=>row(url,item)));
    list.hidden=!other.length&&!next;
    more.hidden=!next&&count>=other.length;
    more.disabled=false;more.textContent=translate('Show more dreams');
    message.textContent=translate('Only temporary readings expire after 24 hours.');
    refreshTime();
  }
  async function load(initial){
    try{
      const page=await api('account/readings'+(next?'?before='+resource(next):''));
      if(page.owner!==state.account.id){location.reload();return;}
      items.push(...page.items);next=page.next;
      if(initial){
        primary=items.find(i=>i.locked)||(!state.previewPending?items[0]:null);
        focus.replaceChildren(spotlight(state,url,primary));
        if(!primary){
          startLink?.remove();
          if(focusState(state,primary)==='used'&&state.membership?.status!=='past_due')planLink?.remove();
        }
        focus.removeAttribute('aria-busy');
        if(primary?.locked&&state.allowance.limit===1&&planLink&&state.membership?.status!=='past_due'){
          planLink.href=url('result')+'#membership-options';
          planLink.onclick=()=>rememberReading(primary);
        }
        const timer=setInterval(refreshTime,60000);
        window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
      }
      render();
    }catch{
      if(initial){
        focus.removeAttribute('aria-busy');
        const retry=el('button',translate('Retry'),'button');
        retry.onclick=()=>{retry.disabled=true;load(true);};
        focus.replaceChildren(el('p',translate('Your readings couldn’t load.')),retry);
      }else{
        more.disabled=false;more.textContent=translate('Retry');
        message.textContent=translate('Your other dreams couldn’t load.');
      }
    }
  }
  more.onclick=()=>{
    count+=6;
    if(next){more.disabled=true;more.textContent=translate('Loading…');load(false);}
    else render();
  };
  load(true);
}

export function showAccount(main,state,url){
  main.className='account-home';
  const header=document.querySelector('header');
  for(const guide of header.querySelectorAll('[data-target=how-to-interpret-dreams]')){
    const current=link(url('signin'),translate('Account'),'button');
    current.setAttribute('aria-current','page');
    guide.replaceWith(current);
  }
  const plan=accountPlan(state),top=el('div',null,'account-top'),who=el('div',null,'account-who');
  const headline=el('div',null,'account-headline');
  headline.append(el('h1',translate('My account')),el('span',plan.name,'plan-badge'));
  const email=el('span',state.account.email,'profile-email');
  email.prepend(icon('user-round'));
  who.append(headline,email);
  top.append(who);
  const controls=el('div',null,'account-tools');
  let planLink,startLink;
  if(state.services.stripe){
    planLink=action(url(plan.active||plan.overdue?'billing':'plans'),plan.active?esLabel('Manage membership'):plan.overdue?esLabel('Review billing'):esLabel('Upgrade'),plan.active||plan.overdue?'credit-card':'star','button');
    controls.append(planLink);
  }
  if(state.allowance.unlimited||state.allowance.remaining||state.previewAvailable){
    startLink=action('/#interpret',state.previewAvailable?esLabel('Preview next dream'):esLabel('Interpret my dream'),'sparkle','button');
    controls.append(startLink);
  }
  top.append(controls);
  const balances=el('div',null,'account-balances');
  balances.append(quota(esLabel('Dream readings'),'readings',state.allowance),quota(esLabel('Dream images'),'images',state.imageAllowance));
  const dates=el('p',plan.dates.join('   ·   '),'account-dates');
  if(state.previewAvailable)dates.textContent=translate('One free preview left. Membership unlocks the full reading.');
  const focus=el('div',null,'focus-slot');
  const jumps=el('div',null,'account-jumps');
  jumps.append(jumpCard(url('journal'),esLabel('Dream journal'),esLabel('Revisit your saved dreams and reflections'),'book-open'));
  if(state.services.art)jumps.append(jumpCard('/dream-art?tab=mine',esLabel('My artwork'),esLabel('Browse your private dream images'),'cloud-moon'));
  const history=el('section',null,'account-history'),{box,signout}=settings(state,url);
  main.replaceChildren(top,balances,dates,focus,jumps,history,box);
  populateHistory(state,url,focus,history,planLink,startLink);
  return signout;
}
