import {isChinese} from './deep-reading.js';
import {element as el,link,note} from './dom.js';
import {api,resource,tab,startGoogle} from './integration-api.js';
import {openCheckout} from './stripe-billing.js';

const usd=cents=>'US$'+(cents/100).toFixed(2);
export function readingOffer({state,url,go},token,art=false){
  const panel=el('section',null,'reading-offer');
  panel.setAttribute('aria-label','Membership options');
  const copy=el('div'),benefits=el('ul');
  copy.append(el('div','Dream Interpreter','eyebrow'),el('h2',art?'Create more dream art':'Read the rest of your dream'),benefits);
  for(const text of [art?'30 dream images each month':'30 readings each month',art?'30 readings each month':'30 dream images each month','A private dream journal'])benefits.append(el('li',text));
  if(!art)copy.append(el('small','Unlocking this reading uses one of your 30 readings. Your preview is available for 24 hours from submission.'));
  const form=el('form'),choices=el('fieldset');
  choices.append(el('legend','Choose a billing period'));
  const {annual,monthly}=state.plans;
  const saving=Math.round(100*(1-annual.amount/(12*monthly.amount)));
  const submit=el('button',null,'button gold'),terms=el('p',null,'offer-terms');
  function choose(plan){
    const {amount}=state.plans[plan];
    submit.textContent=(state.account?'Continue to Stripe':'Sign in & continue')+' · '+usd(amount);
    terms.textContent='By continuing, you agree to automatic renewal at the selected price every month or year, including applicable tax. Cancel in Billing before renewal.';
  }
  const selected=tab.get('offerPlan')==='monthly'?'monthly':'annual';
  const direct=Boolean(state.account);
  for(const plan of ['annual','monthly']){
    const annualPlan=plan==='annual',row=el('div',null,'offer-plan'),label=el('label'),radio=el('input'),amount=el(direct?'button':'strong');
    radio.type='radio';radio.name='period';radio.value=plan;radio.checked=plan===selected;
    radio.addEventListener('change',()=>{choose(plan);tab.put('offerPlan',plan);});
    amount.textContent=annualPlan?usd(annual.amount)+' / year':usd(monthly.amount)+' / month';
    if(annualPlan)amount.append(el('small',usd(annual.amount/12)+' / month'));
    label.append(radio,el('span',annualPlan?'Yearly':'Monthly'));
    row.append(label);
    if(direct){
      amount.type='button';
      amount.setAttribute('aria-label','Continue to Stripe for '+plan+' membership, '+amount.firstChild.textContent);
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
  submit.type='submit';
  const legal=el('div',null,'offer-links');
  legal.append(link('/terms','Terms'),link('/privacy-policy','Privacy'));
  form.append(choices,submit,terms);
  if(direct)copy.append(el('small','Select a price to open Stripe. You’ll confirm payment there.'));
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
    try{await openCheckout(state,plan,go,token);}
    catch(error){note(form,error.message,'bad');submit.disabled=false;}
  });
  return panel;
}

export async function previewReading(main,context,token,result){
  const {state,url}=context;
  main.classList.add('reading-preview');
  const text=el('div',null,'preview-text');
  const zh=isChinese(result.summary);
  text.append(el('div',zh?'私人解读 · 预览':'Private reading · Preview','eyebrow'),el('h1',zh?'你的梦境解读':'Your dream interpretation'),
    el('h2',zh?'这个梦可能意味着什么':'Possible themes'),el('p',result.summary),el('h2',zh?'梦里的关键意象':'Key symbols'),el('p',result.symbols));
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
  if(state.allowance.limit>1&&state.account){
    const button=el('button','Read the rest · Use 1 reading','button gold');
    main.append(button);
    const unlock=async()=>{
      if(button.disabled)return;
      button.disabled=true;
      try{
        await api('interpretations/'+resource(token)+'/unlock','POST',{});
        tab.drop('unlockReading');
        location.reload();
      }catch(error){note(main,error.message,'bad');button.disabled=false;}
    };
    button.addEventListener('click',unlock);
    if(tab.get('unlockReading')===token)await unlock();
  }else if(state.services.stripe)main.append(readingOffer(context,token));
  else main.append(el('p','Membership checkout is temporarily unavailable.'));
  main.append(link(url('home'),'Back to the interpreter','back'));
}
