import {uiLabel,formatUSD} from './ui-label.js';
import {translate} from './zh.js';
import {element,formatDate,link,note,select} from './dom.js';
import {api,resource,tab} from './integration-api.js';
import {formatLocale,pageLocale} from './locale.js';

const price=plan=>formatUSD(plan.amount);
// Until checkout starts the trial, its end date is an estimate in local time.
export function trialNotice(plan,zh,now=Date.now()){
  if(!plan.trialDays)return '';
  const end=new Intl.DateTimeFormat(zh?'zh-CN':formatLocale(),{year:'numeric',month:zh?'long':'short',day:'numeric'})
    .format(now+plan.trialDays*86400000);
  if(!zh&&pageLocale()==='pt')return 'O período de teste gratuito termina em '+end+' (data prevista). Nessa data, será cobrado o valor de '+price(plan)+', com impostos incluídos. A assinatura será renovada automaticamente a cada ano.';
  if(!zh&&pageLocale()==='fr')return 'Fin de l’essai gratuit prévue le '+end+'. À cette date, vous paierez '+price(plan)+' TTC, puis l’abonnement se renouvellera automatiquement chaque année.';
  if(!zh&&pageLocale()==='ja')return '無料体験は'+end+'に終了する予定です。その後、年額'+price(plan)+'（税込）が請求され、以降は毎年自動更新されます。';
  if(!zh&&pageLocale()==='de')return 'Die kostenlose Testphase endet voraussichtlich am '+end+'. Dann werden '+price(plan)+' inkl. Steuern fällig. Das Abo verlängert sich automatisch um jeweils ein Jahr.';
  if(!zh&&pageLocale()==='es')return 'La prueba gratuita termina aproximadamente el '+end+'. Ese día se cobrarán '+price(plan)+' (impuestos incluidos). La suscripción se renovará automáticamente cada año.';
  return zh
    ? '免费试用预计于'+end+'结束。届时收取年费 '+price(plan)+'（含税），此后每年自动续费。'
    : uiLabel('Your free trial is expected to end on ')+end+'. Your membership then renews automatically at '+price(plan)+' per year, tax included.';
}
function destination(raw,hostname) {
  const url=new URL(raw);
  if(url.origin!=='https://'+hostname) throw new Error('Unable to open Stripe. Please try again.');
  location.assign(url.href);
}

function resumeCheckout(order){
  tab.put('order-locale-'+order.id,pageLocale());
  return destination(order.checkoutUrl,'checkout.stripe.com');
}

export async function openCheckout(state,plan,go,reading) {
  const key='checkout-'+plan;
  const requestKey=tab.get(key)||crypto.randomUUID();
  tab.put(key,requestKey);
  let order;
  try{
    order=await api('billing/orders','POST',{plan,requestKey,trialDays:state.plans[plan].trialDays||0,
      consent:true,agreementVersion:state.agreementVersion,expectedOwner:state.account.id,replacePending:true});
  }catch(error){
    if(error.status===409)tab.drop(key);
    if(error.code==='active_subscription')return go('billing');
    throw error;
  }
  tab.drop(key);
  if(order.plan!==plan || ['canceled','failed'].includes(order.status))
    throw new Error('This checkout closed. Choose your plan and try again.');
  if(reading)tab.put('order-reading-'+order.id,reading);
  if(order.checkoutUrl)return resumeCheckout(order);
  go('pending-'+order.plan,{order:order.id});
}

// A sign-in URL alone must never start a subscription checkout.
export function rememberPlan(state,plan){
  const {amount,trialDays=0}=state.plans[plan];
  tab.put('pricingChoice',JSON.stringify({plan,amount,trialDays,version:state.agreementVersion,time:Date.now()}));
}

export function takePlan(state,plan){
  const raw=tab.get('pricingChoice');
  tab.drop('pricingChoice');
  if(!raw)return false;
  let choice;
  try{choice=JSON.parse(raw);}catch{return false;}
  const offer=state.plans?.[plan],age=Date.now()-choice?.time;
  return Boolean(offer && choice?.plan===plan && age>=0 && age<15*60*1000 &&
    choice.version===state.agreementVersion && choice.amount===offer.amount &&
    choice.trialDays===(offer.trialDays||0));
}

export function billingMode(member,pending){
  if(member?.status==='past_due')return 'past_due';
  if(member?.status==='active')return !member.renews?'nonrenewing':member.trialing?'trial':'active';
  if(!pending)return member?'ended':'free';
  if(pending.checkoutState==='expired')return 'expired';
  if(pending.checkoutState==='preparing')return 'preparing';
  return pending.checkoutState==='open' && pending.checkoutUrl?'open':'processing';
}

export async function stripeBilling({id,state,go,url,query}) {
  const zh=pageLocale()==='zh';
  const cycle=period=>pageLocale()==='pt'?(period==='year'?'ano':'mês'):pageLocale()==='fr'?(period==='year'?'an':'mois'):pageLocale()==='ja'?(period==='year'?'年':'月'):pageLocale()==='de'?(period==='year'?'Jahr':'Monat'):pageLocale()==='es'?(period==='year'?'año':'mes'):zh?(period==='year'?'年':'月'):period;
  const main=select('main'),member=state.membership;
  const test=state.mode!=='production';
  const subscribed=member && member.status!=='ended';
  const knownPlan=['monthly','annual'].includes(id);
  const plansLink=()=>link(url('plans'),translate('View membership plans'),'button');
  const alert=err=>note(main,err.message,'bad');
  function button(text,action,primary=false) {
    const b=element('button',text,primary?'button gold':'button');
    b.type='button';
    b.addEventListener('click',async()=>{
      if(b.disabled)return;
      b.disabled=true;
      try{await action();}catch(err){alert(err);}finally{b.disabled=false;}
    });
    return b;
  }
  function summary(rows) {
    const dl=element('dl');
    for(const [key,value] of rows) {
      const row=element('div');
      row.append(element('dt',key),element('dd',value));
      dl.append(row);
    }
    return dl;
  }
  if(['plans','plans-active','plans-used'].includes(id)) {
    if(test) {
      main.querySelector('.lead').textContent=translate('Stripe test mode. Prices include applicable tax. No real payment will be taken.');
      for (const list of main.querySelectorAll('.tiers section:not(:first-child) ul')) {
        if(!list.textContent.includes('dream images'))list.append(element('li',translate('Generate 30 dream images per month')));
      }
    }
    const controls=[];
    for (const control of main.querySelectorAll('[data-target=monthly],[data-target=annual]')) {
      const plan=control.dataset.target;
      const trial=state.plans[plan].trialDays;
      if(plan==='annual'){
        const description=control.closest('section')?.querySelector('.amount + p');
        if(description)description.textContent=trial && !subscribed
          ? (zh?'首次年付免费试用 '+trial+' 天。':pageLocale()==='pt'?trial+' dias grátis na primeira assinatura anual. ':pageLocale()==='fr'?trial+' jours gratuits pour le premier abonnement annuel. ':pageLocale()==='ja'?'初めて年額プランを利用する場合は'+trial+'日間無料です。':pageLocale()==='de'?'Beim ersten Jahresabo sind '+trial+' Tage kostenlos. ':pageLocale()==='es'?'Primera suscripción anual · '+trial+' días gratis. ':'First annual membership only · '+trial+' days free. ')+trialNotice(state.plans.annual,zh)
          : translate('US$39.99 billed yearly until canceled.');
      }
      const label=trial?translate('Try free for 7 days'):zh?(plan==='annual'?'选择年付':'选择月付'):pageLocale()==='pt'?(plan==='annual'?'Escolher plano anual':'Escolher plano mensal'):pageLocale()==='fr'?(plan==='annual'?'Choisir l’abonnement annuel':'Choisir l’abonnement mensuel'):pageLocale()==='ja'?(plan==='annual'?'年額プランを選ぶ':'月額プランを選ぶ'):pageLocale()==='de'?(plan==='annual'?'Jahresabo wählen':'Monatsabo wählen'):pageLocale()==='es'?(plan==='annual'?'Elegir plan anual':'Elegir plan mensual'):'Continue with '+plan;
      if(subscribed){
        control.replaceWith(link(url('billing'),translate('Manage membership'),'button gold'));
        continue;
      }
      control.disabled=false;
      control.textContent=label;
      control.removeAttribute('data-target');
      control.setAttribute('aria-describedby','plan-terms');
      controls.push([control,label]);
      control.addEventListener('click',async()=>{
        if(control.disabled)return;
        main.querySelector('.slot-feedback')?.remove();
        if(!state.account){
          rememberPlan(state,plan);
          return go('signin',{next:plan});
        }
        for(const [item] of controls)item.disabled=true;
        control.textContent=translate('Opening Stripe…');
        try{await openCheckout(state,plan,go);}
        catch(error){
          restore();
          if(error.code==='order_pending')return go('billing');
          note(main,error.message,'bad',[button(translate('Retry'),()=>location.reload())]);
        }
      });
    }
    function restore(){
      for(const [control,label] of controls){
        control.disabled=false;
        control.textContent=label;
      }
    }
    window.addEventListener('pageshow',event=>{if(event.persisted)restore();});
    const terms=main.querySelector('#plan-terms');
    if(terms)terms.append(element('br'),link('/terms',translate('Terms of Service')),' · ',link('/privacy-policy',translate('Privacy Policy')));
    if(query.get('checkout')==='changed')note(main,translate('Your trial eligibility changed. Refresh and review the amount due before continuing.'));
    if(query.get('checkout')==='retry')note(main,translate('Unable to open Stripe. Please try again.'),'bad');
    return;
  }
  if (!state.account) return go('signin',{next:knownPlan?id:'billing'},true);
  main.classList.add('narrow','stripe-billing');
  main.replaceChildren();
  if(test)main.append(element('p',translate('Stripe test mode · No real payments'),'eyebrow'));
  if(knownPlan) {
    if(subscribed)return go('billing',{},true);
    const plan=state.plans[id],amount=price(plan),period=plan.interval;
    const trial=plan.trialDays;
    const card=element('section',null,'panel');
    card.append(element('h2',trial?translate('Annual membership · 7 days free'):id==='monthly'?translate('Monthly membership'):translate('Annual membership')),
      element('p',translate('Unlimited dream readings and 30 dream images per month. Unused image credits expire at each monthly reset. Generation may pause when daily site capacity is reached.')),
      summary([[uiLabel('Due today'),trial?formatUSD(0):amount],[uiLabel('Applicable tax'),uiLabel('Included')],[trial?uiLabel('After 7 days'):uiLabel('Automatic renewal'),amount+' / '+cycle(period)]]));
    const form=element('form');
    if(trial)card.append(element('p',trialNotice(plan,zh),'trial-notice'));
    const consent=element('label',null,'agree');
    const check=element('input');
    check.type='checkbox';check.required=true;check.autocomplete='off';
    consent.append(check,element('span',pageLocale()==='pt'?(trial?'Concordo com a cobrança de '+amount+' ao fim dos '+trial+' dias de teste e, depois, a cada ano. Posso cancelar em Minha conta → Cobrança antes do fim do teste para evitar a cobrança.':'Concordo em pagar '+amount+' hoje e a cada '+cycle(period)+' até cancelar na seção Cobrança.'):pageLocale()==='fr'?(trial?'J’accepte de payer '+amount+' à la fin des '+trial+' jours d’essai, puis chaque année. Je peux résilier avant la fin de l’essai dans Mon compte → Facturation pour éviter tout prélèvement.':'J’accepte de payer '+amount+' aujourd’hui puis chaque '+cycle(period)+' jusqu’à résiliation dans la rubrique Facturation.'):pageLocale()==='ja'?(trial?'無料体験の'+trial+'日間が終了した時点で'+amount+'を支払い、以降は毎年自動更新することに同意します。無料体験の終了前に「アカウント」→「お支払い」で解約すると料金はかかりません。':'本日'+amount+'を支払い、解約するまで毎'+cycle(period)+'自動更新することに同意します。次回のお支払い前に「お支払い」から自動更新を停止できます。'):pageLocale()==='de'?(trial?'Ich stimme zu, nach der '+trial+'-tägigen Testphase und danach jährlich '+amount+' zu zahlen. Vor der ersten Abbuchung kann ich unter Konto → Abrechnung kündigen.':'Ich stimme zu, heute und danach einmal pro '+cycle(period)+' '+amount+' zu zahlen, bis ich das Abo unter Abrechnung kündige.'):pageLocale()==='es'?(trial?'Acepto pagar '+amount+' al terminar los 7 días de prueba y cada año a partir de entonces. Puedo cancelar antes del primer cobro en Cuenta → Facturación.':'Acepto pagar '+amount+' hoy y cada '+cycle(period)+' hasta que cancele la renovación en Facturación.') : zh ? (trial
      ? '我同意在 7 天后支付 '+amount+'，此后每年自动续费。试用结束前可在个人中心的账单管理中取消，届时不会扣款。'
      : '我同意今天支付 '+amount+'，此后每'+cycle(period)+'自动续费，直至取消。可在下次扣款前通过账单管理停止续订。') : trial
      ? uiLabel('I agree to pay ')+amount+' after 7 days and yearly thereafter. I can cancel in Account → Billing before the trial ends to avoid the charge.'
      : uiLabel('I agree to pay ')+amount+' today and every '+period+' until I cancel. I can stop renewal in Billing before the next charge.'));
    const links=element('div',null,'row');
    links.append(link('/terms',translate('Terms of Service')),link('/privacy-policy',translate('Privacy Policy')));
    const submit=element('button',test?translate('Open Stripe test checkout'):trial?translate('Start 7-day free trial'):(zh?'前往 Stripe 付款 · ':uiLabel('Continue to Stripe · '))+amount,'button gold');
    submit.type='submit';submit.disabled=true;
    check.addEventListener('change',()=>{submit.disabled=!check.checked;});
    form.append(consent,links,submit,link(url('plans'),translate('Back to plans'),'back'));
    main.append(element('h1',translate('Review your subscription')),card,form);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(!check.checked||submit.disabled)return;
      submit.disabled=true;
      try{await openCheckout(state,id,go);}
      catch(error){alert(error);submit.disabled=false;}
    });
    return;
  }
  if (id.startsWith('pending-') || id==='left') {
    const order=query.get('order');
    if(!order)return go('billing',{},true);
    const path='orders/'+resource(order);
    main.append(element('h1',id==='left'?translate('You left checkout'):translate('Confirming your membership')));
    const status=element('p',translate('Checking your order…'),'lead');
    status.setAttribute('role','status');
    main.append(status);
    const actions=element('div',null,'row');
    main.append(actions);
    let attempts=0,timer;
    window.addEventListener('pagehide',()=>clearTimeout(timer),{once:true});
    async function update() {
      clearTimeout(timer);
      const receipt=await api(path);
      const reading=tab.get('order-reading-'+order);
      if(receipt.status==='paid'||receipt.status==='trialing'){
        if(reading){
          tab.put('result',reading);
          tab.put('unlockReading',reading);
          return go('result',{},true);
        }
        return go('billing',{},true);
      }
      actions.replaceChildren();
      if(reading && reading===tab.get('result'))actions.append(link(url('result'),translate('Back to your reading')));
      if(receipt.status!=='pending') {
        status.textContent=receipt.status==='failed'?translate('Payment failed. No new membership was activated.'):translate('Checkout closed. No new membership was activated.');
        actions.append(plansLink());return;
      }
      status.textContent=translate('Waiting for Stripe to confirm your membership. Check here before starting another checkout.');
      actions.append(button(uiLabel('Check status'),update));
      if(id==='left' && receipt.checkoutUrl) {
        const oldAnnual=receipt.plan==='annual' && state.plans.annual.trialDays && receipt.amount>0;
        if(oldAnnual){
          status.textContent=translate('This earlier checkout charges the full annual price today. Close it to start your 7-day trial.');
        }else{
          actions.append(button(uiLabel('Resume checkout'),()=>resumeCheckout(receipt),true));
        }
        actions.append(button(uiLabel('Close unpaid checkout'),async()=>{await api(path+'/expire','POST',{});go('billing',{},true);}));
      } else if(++attempts<7)timer=setTimeout(()=>update().catch(alert),3000);
      actions.append(link(url('billing'),translate('Open billing')));
    }
    return update();
  }
  if (id!=='billing')return go('billing',{},true);
  main.classList.add('billing-overview');
  main.append(link(url('signin'),'← '+translate('Back to my account'),'billing-back'),
    element('h1',translate('Membership & billing')));
  const content=element('div',null,'billing-content');
  const help=element('div',null,'billing-help');
  const support=element('span',translate('Billing questions?'));
  support.append(' ',link('/contact',translate('Contact support')));
  help.append(support);
  main.append(content,help);
  const planName=plan=>translate(plan==='annual'?'Annual membership':'Monthly membership');
  const rate=plan=>price(plan)+' / '+cycle(plan.interval);
  const refresh=()=>location.reload();
  const actions=element('div',null,'billing-actions');
  const planButton=()=>link(url('plans'),translate('View membership plans'),'button gold');
  const reloadButton=()=>button(translate('Check status'),refresh,true);
  function textButton(label,action){
    const control=button(translate(label),action);
    control.className='billing-text';
    return control;
  }
  function card(title,status,tone,description,rows=[]){
    const section=element('section',null,'billing-card');
    const head=element('div',null,'billing-head');
    const name=element('h2',title);
    const icon=element('span',null,'billing-icon');
    icon.setAttribute('aria-hidden','true');
    name.prepend(icon);
    head.append(name,element('span',translate(status),'billing-badge '+tone));
    section.append(head);
    if(description)section.append(element('p',translate(description)));
    if(rows.length)section.append(summary(rows));
    if(actions.childElementCount)section.append(actions);
    content.replaceChildren(section);
  }
  function confirmAction(trigger,title,message,keepLabel,confirmLabel,perform){
    const box=element('section',null,'billing-confirm');
    const row=element('div',null,'billing-actions');
    const keep=button(translate(keepLabel),()=>{
      box.remove();actions.hidden=false;trigger.focus();
    });
    const confirm=button(translate(confirmLabel),async()=>{
      keep.disabled=true;
      try{await perform();}catch(error){note(box,error.message,'bad');}
      finally{keep.disabled=false;}
    });
    row.append(keep,confirm);
    box.append(element('h3',translate(title)),element('p',translate(message)),row);
    actions.hidden=true;actions.after(box);keep.focus();
  }
  function showOrder(order,mode){
    const plan=state.plans[order.plan];
    const title=planName(order.plan);
    if(mode==='processing'){
      actions.append(reloadButton());
      return card(title,'Processing','waiting','We’re checking your payment. Please don’t pay again.');
    }
    if(mode==='expired'){
      actions.append(planButton());
      return card(title,'Expired','neutral','The payment link has expired. Choose a plan to start again.');
    }
    const trial=order.plan==='annual' && order.amount===0;
    const review=mode==='preparing';
    const oldOffer=order.plan==='annual' && plan.trialDays && order.amount>0;
    if(review)actions.append(link(url(order.plan),translate('Review checkout details'),'button gold'));
    else if(!oldOffer)actions.append(button(translate('Continue to payment'),()=>resumeCheckout(order),true));
    actions.append(link(url('plans'),translate('Change plan'),oldOffer?'button gold':'button'));
    if(!review){
      const close=textButton('Close unpaid checkout',()=>confirmAction(close,
        'Close this unpaid checkout?','This payment link will stop working. You can choose a plan again later.',
        'Keep checkout','Confirm close',async()=>{
          await api('orders/'+resource(order.id)+'/expire','POST',{});
          refresh();
        }));
      actions.append(close);
    }
    const description=oldOffer?'This earlier checkout charges the full annual price today. Close it to start your 7-day trial.':
      trial?'': 'You’re on the free plan. Your membership starts once payment is confirmed.';
    card(trial?translate('Annual membership · 7 days free'):title,'Awaiting payment','waiting',description,
      [[translate('Due today'),formatUSD(order.amount)],[translate(trial?'After 7 days':'Renewal price'),rate(plan)]]);
  }
  function portalButton(label,primary=true){
    return button(translate(label),async()=>{
      const session=await api('billing/portal','POST',{});
      destination(session.url,'billing.stripe.com');
    },primary);
  }
  function showMember(mode){
    if(mode==='free'||mode==='ended'){
      actions.append(planButton());
      if(mode==='ended' && state.portalAvailable)actions.append(portalButton('View invoices',false));
      return card(translate('Free plan'),mode==='free'?'Active':'Membership ended',mode==='free'?'active':'neutral',
        mode==='free'?'You have no paid subscription.':'Your previous membership ended. No renewal is scheduled.');
    }
    const plan=state.plans[member.plan],end=new Date(member.periodEnd);
    const rows=[];
    if(state.portalAvailable)actions.append(portalButton(mode==='past_due'?'Update payment method':'Manage billing and invoices'));
    if(member.renews){
      const off=textButton(member.trialing?'Cancel trial':'Cancel subscription',()=>confirmAction(off,
        'Stop automatic renewal?',member.trialing?'Keep trial access until the end of your 7 days. You won’t be charged.':
          'Your subscription will not renew. Any remaining paid access continues until the end of this period. Cancellation does not issue a refund.',
        'Keep renewal','Confirm cancellation',async()=>{
          await api('billing/cancel','POST',{expectedSubscription:member.billingVersion});refresh();
        }));
      actions.append(off);
    }
    if(mode==='past_due')return card(planName(member.plan),'Payment failed','warning',
      'Check your payment method to resolve the failed renewal.',[[translate('Plan'),rate(plan)]]);
    const boundary=member.trialing?(member.renews?'First charge':'Trial ends'):(member.renews?'Next payment':'Access until');
    rows.push([translate(boundary),member.trialing?end.toLocaleString(formatLocale(),{dateStyle:'medium',timeStyle:'short'}):formatDate.format(end)]);
    if(member.renews)rows.push([translate('Renewal price'),rate(plan)]);
    rows.push([translate('Dream readings'),state.allowance.unlimited?translate('Unlimited'):state.allowance.remaining+' / '+state.allowance.limit]);
    if(state.imageAllowance){
      const {remaining,limit,resetsAt}=state.imageAllowance;
      rows.push([translate('Images left'),remaining+' / '+limit]);
      if(resetsAt && (member.renews || resetsAt<member.periodEnd))rows.push([translate('Image credits reset'),formatDate.format(new Date(resetsAt))]);
    }
    card(planName(member.plan),mode==='nonrenewing'?'Renewal off':mode==='trial'?'Free trial':'Active',
      mode==='nonrenewing'?'neutral':'active','',rows);
  }
  if(member&&!member.trialing){
    const refund=textButton('Request a refund',async()=>{
      const paid=(await api('billing/last-paid')).order;
      if(!paid)throw new Error(translate('No paid order was found. Please contact support.'));
      const confirm=element('div',null,'billing-confirm');
      const submit=button(translate('Send refund request'),async()=>{
        await api('support','POST',{type:'refund',message:paid.id});
        confirm.replaceChildren(element('p',translate('Request received. A refund has not been issued. Your renewal setting is unchanged.')));
      });
      confirm.append(element('p',translate('Ask support to review your latest paid membership. This does not stop automatic renewal.')),submit);
      refund.replaceWith(confirm);
    });
    help.append(refund);
  }
  if(subscribed)return showMember(billingMode(member,null));
  const loading=element('p',translate('Checking your order…'));
  loading.setAttribute('role','status');
  content.append(loading);
  let pending;
  try{pending=(await api('billing/pending?verify=1')).order;}
  catch{
    content.replaceChildren();
    note(content,translate('We couldn’t verify your order. Please try again.'),'bad',[button(translate('Retry'),refresh)]);
    return;
  }
  const mode=billingMode(member,pending);
  if(pending)showOrder(pending,mode);
  else showMember(mode);
}
