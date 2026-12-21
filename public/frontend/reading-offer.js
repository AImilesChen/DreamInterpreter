import {isChinese} from './deep-reading.js';
import {element as el,link,note} from './dom.js';
import {api,resource,tab,startGoogle} from './integration-api.js';
import {openCheckout} from './stripe-billing.js';
import {originalCard,recentHistory,rememberReading} from './reading-history.js';
import {consentChoice} from './reading-consent.js';

const usd=cents=>'US$'+(cents/100).toFixed(2);
export function readingOffer(context,token,art=false){
  const {state,url,go}=context;
  const panel=el('section',null,'reading-offer');
  panel.setAttribute('aria-label','Membership options');
  const copy=el('div'),benefits=el('ul');
  copy.append(el('h2',art?'Create more dream art':token?'Read the rest of your dream':'Keep exploring your dreams'),benefits);
  const {annual,monthly}=state.plans;
  const trialDays=annual.trialDays;
  const perks=[el('li','Unlimited dream readings'),el('li','30 dream images per month')];
  if(art)perks.reverse();
  benefits.append(...perks,el('li','Your private dream journal'));
  const form=el('form'),choices=el('fieldset');
  choices.append(el('legend','Choose a billing period'));
  const saving=Math.round(100*(1-annual.amount/(12*monthly.amount)));
  const submit=el('button',null,'button gold'),terms=el('p',null,'offer-terms');
  terms.setAttribute('aria-live','polite');
  function choose(plan){
    const {amount}=state.plans[plan];
    const trial=plan==='annual' && trialDays;
    submit.textContent=!state.account?'Sign in & continue':trial?'Start '+trialDays+'-day free trial':'Continue to Stripe';
    terms.textContent=trial
      ? (state.account?'US$0 today. ':'First annual membership only. ')+'After '+trialDays+' days, renews at '+usd(amount)+'/year incl. tax. Cancel in Account → Billing before the trial ends to pay nothing.'
      : 'Auto-renews at '+usd(amount)+(plan==='annual'?' per year':' per month')+', tax included. Cancel in Account before renewal.';
  }
  const selected=tab.get('offerPlan')==='monthly'?'monthly':'annual';
  const direct=Boolean(state.account);
  for(const plan of ['annual','monthly']){
    const annualPlan=plan==='annual',row=el('div',null,'offer-plan'),label=el('label'),radio=el('input'),amount=el(direct?'button':'strong');
    radio.type='radio';radio.name='period';radio.value=plan;radio.checked=plan===selected;
    radio.addEventListener('change',()=>{choose(plan);tab.put('offerPlan',plan);});
    amount.textContent=annualPlan?usd(annual.amount)+' / year':usd(monthly.amount)+' / month';
    if(annualPlan)amount.append(el('small',usd(annual.amount/12)+' / month, billed yearly'));
    const name=el('span',annualPlan?'Yearly':'Monthly');
    if(annualPlan&&trialDays)name.append(el('small',trialDays+' days free','trial-label'));
    label.append(radio,name);
    row.append(label);
    if(direct){
      amount.type='button';
      amount.setAttribute('aria-label','Continue to Stripe for '+plan+' membership, '+(annualPlan&&trialDays?trialDays+' days free, then ':'')+amount.firstChild.textContent);
      amount.addEventListener('click',()=>{
        if(submit.disabled)return;
        radio.checked=true;choose(plan);tab.put('offerPlan',plan);
        form.requestSubmit(submit);
      });
      row.append(amount);
    }else label.append(amount);
    if(annualPlan)row.append(el('b','Save '+saving+'%'));
    choices.append(row);
  }
  choose(selected);
  function resetCheckout(){
    choices.disabled=false;
    submit.disabled=false;
    choose(choices.querySelector('input:checked').value);
  }
  submit.type='submit';
  const legal=el('div',null,'offer-links');
  legal.append(link('/terms','Terms'),link('/privacy-policy','Privacy'));
  form.append(choices,submit,terms);
  if(!state.account){
    const restore=link(url('signin',{next:'reading'}),'Already subscribed? Sign in');
    restore.addEventListener('click',()=>{tab.put('returnReading',token);tab.drop('offerCheckout');});
    form.append(restore);
  }
  form.append(legal);
  panel.append(copy,form);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(submit.disabled)return;
    const plan=choices.querySelector('input:checked').value;
    if(!state.account){
      tab.put('returnReading',token);
      tab.put('offerCheckout',plan);
      return go('signin',{next:'checkout'});
    }
    submit.disabled=true;
    choices.disabled=true;
    submit.textContent='Opening Stripe…';
    form.querySelector('.slot-feedback')?.remove();
    try{
      if(context.item?.expiresAt && context.item.expiresAt<=Date.now())throw Error('This preview expired. Refresh to view membership options.');
      if(token&&!art)rememberReading(context.item||{id:token});
      await openCheckout(state,plan,go,token);
    }
    catch(error){resetCheckout();note(form,error.message,'bad');}
  });
  return panel;
}

export async function previewReading(main,context,token,item){
  const result=item.result;
  const {state,url}=context;
  main.classList.add('reading-preview');
  const text=el('div',null,'preview-text');
  const zh=isChinese(result.summary);
  if(!context.home){
    text.append(el('div',zh?'私人解读 · 预览':'Private reading · Preview','eyebrow'),
      el('h1',item.title||(zh?'你的梦境解读':'Your dream interpretation')));
  }
  if(item.originalDream)text.append(originalCard(item,{zh,url,heading:context.home}));
  if(context.home)text.append(el('div',zh?'解读预览':'Reading preview','eyebrow'));
  if(item.expiresAt){
    const expires=new Date(item.expiresAt).toLocaleString(zh?'zh-CN':'en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    text.append(el('small',(zh?'预览截止时间 ':'Preview expires ')+expires,'preview-expiry'));
  }
  text.append(el('h2',zh?'这个梦可能意味着什么':'What your dream may mean'),el('p',result.summary),el('h2',zh?'梦里的关键意象':'Key symbols'),el('p',result.symbols));
  main.replaceChildren(text);
  if(!state.account){
    const panel=el('section',null,'first-reading-gate');
    const button=el('button',null,'reading-google');
    button.type='button';
    const image=el('img');
    image.src='/google-signin.png';image.alt='Sign in with Google';
    image.width=234;image.height=52;
    button.append(image);
    panel.append(el('h2',zh?'查看完整解读':'Read the rest of your dream'),
      el('p',zh?'登录即可免费查看首次完整解读，并生成第一张梦境画作，无需银行卡。':'Sign in to finish your first reading and create your first dream illustration for free. No card required.'));
    if(state.services.google){
      panel.append(button);
      button.addEventListener('click',async()=>{
        if(button.disabled)return;
        button.disabled=true;
        tab.put('afterLogin','reading');tab.put('returnReading',token);
        tab.drop('offerCheckout');tab.drop('journalSave');
        try{await startGoogle();}
        catch{button.disabled=false;note(panel,'Google sign-in could not open. Please try again.','bad');}
      });
    }else panel.append(el('p','Google sign-in is temporarily unavailable. Please try again later.'));
    panel.append(el('small','Your dream stays private. Signing in links this reading to your account. ', 'gate-hint'));
    panel.lastChild.append(link('/privacy-policy','Privacy'));
    main.append(panel);
    return;
  }
  if(state.allowance.unlimited&&state.account){
    const choice=consentChoice(state.account);
    const button=el('button',null,'button gold');
    const explain=el('p','I’m 18+ and agree to send my dream and its preview to DeepSeek in China to complete the reading. We’ll remember your choice in this browser. ');
    explain.append(link('/privacy-policy','Privacy Policy'));
    const needsConsent=()=>item.needsCompletion&&!choice.allowed();
    function update(){
      explain.hidden=!needsConsent();
      button.textContent=explain.hidden?'Finish reading':'Agree & finish';
    }
    update();
    const progress=el('p',null,'completion-status');
    progress.setAttribute('role','status');
    main.append(explain,button,progress);
    const unlock=async()=>{
      if(button.disabled)return;
      if(needsConsent()){
        if(explain.hidden){update();return;}
        choice.agree();
      }
      tab.drop('unlockReading');
      button.disabled=true;
      button.textContent='Completing…';
      progress.textContent='Completing your reading. Your preview stays available while you wait.';
      text.before(progress);
      try{
        await api('interpretations/'+resource(token)+'/unlock','POST',{consent:choice.allowed()||!explain.hidden,consentAccount:state.account.id});
        location.reload();
      }catch(error){
        progress.textContent=error.message;
        button.disabled=false;update();
      }
    };
    button.addEventListener('click',unlock);
    if(tab.get('unlockReading')===token && !needsConsent())void unlock();
  }else if(state.services.stripe){
    const offer=readingOffer({...context,item},token);
    offer.id='membership-options';
    const card=el('div',null,'preview-card');
    card.append(text,offer);
    main.append(card);
  }
  else main.append(el('p','Membership checkout is temporarily unavailable.'));
  if(!context.home)main.append(link(url('home'),'Back to the interpreter','back'));
}

export async function returnToReading(form,context){
  const {state,url}=context;
  const container=el('section',null,'read return-reading');
  container.id='interpret';
  const hero=form.closest('.home-hero');
  const heading=hero.querySelector('.center h1');
  const info=hero.querySelector('.notice');
  hero.classList.add('returning-reader');
  hero.querySelector('.subtitle').hidden=true;
  heading.textContent=state.previewPending?'Preparing your preview':'Your dream readings';
  info.textContent=state.previewPending?'Check back in a moment.':'You’ve used your free reading and preview. ';
  if(!state.previewPending && state.services.stripe)info.append(link('#membership-options','View plans'));
  const report=el('div',null,'returned-report');
  container.append(report);
  form.replaceWith(container);
  if(state.previewPending){
    report.append(link('/#interpret','Check status','button gold'));
    report.firstChild.onclick=e=>{e.preventDefault();location.reload();};
    return;
  }
  let current;
  if(state.previewId){
    try{
      current=await api('interpretations/'+resource(state.previewId));
      if(current.locked && current.status==='ready'){
        await previewReading(report,{...context,home:true},current.id,current);
      }else {location.reload();return;}
    }catch(err){
      if(err.status!==404){note(report,'Your preview could not load. Refresh to try again.','bad');return;}
    }
  }
  if(!current){
    report.append(el('p','Your preview is no longer available. Your saved dreams are still in your journal.'));
    if(state.services.stripe){
      const offer=readingOffer(context,null);
      offer.id='membership-options';
      report.append(offer);
    }else report.append(el('p','Membership checkout is temporarily unavailable.'));
  }
  const row=el('div',null,'return-links');
  row.append(link(url('journal'),'Open journal'),link('/dream-dictionary','Explore the dictionary'));
  const choice=consentChoice(state.account);
  if(choice.allowed()){
    const withdraw=el('button','Withdraw AI consent','consent-settings');
    withdraw.onclick=()=>{choice.withdraw();withdraw.replaceWith(el('span','Consent withdrawn'));};
    row.append(withdraw);
  }
  container.append(row);
  void recentHistory(container,url,current?.id);
}
