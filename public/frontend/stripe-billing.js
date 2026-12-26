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
  if(order.checkoutUrl){
    tab.put('order-locale-'+order.id,pageLocale());
    return destination(order.checkoutUrl,'checkout.stripe.com');
  }
  go('pending-'+order.plan,{order:order.id});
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
    for (const control of main.querySelectorAll('[data-target=monthly],[data-target=annual]')) {
      const plan=control.dataset.target;
      const target=subscribed?url('billing'):state.account?url(plan):url('signin',{next:plan});
      const trial=state.plans[plan].trialDays;
      if(plan==='annual'){
        const description=control.closest('section')?.querySelector('.amount + p');
        if(description)description.textContent=trial && !subscribed
          ? (zh?'首次年付免费试用 '+trial+' 天。':pageLocale()==='pt'?trial+' dias grátis na primeira assinatura anual. ':pageLocale()==='fr'?trial+' jours gratuits pour le premier abonnement annuel. ':pageLocale()==='ja'?'初めて年額プランを利用する場合は'+trial+'日間無料です。':pageLocale()==='de'?'Beim ersten Jahresabo sind '+trial+' Tage kostenlos. ':pageLocale()==='es'?'Primera suscripción anual · '+trial+' días gratis. ':'First annual membership only · '+trial+' days free. ')+trialNotice(state.plans.annual,zh)
          : translate('US$39.99 billed yearly until canceled.');
      }
      const label=trial?uiLabel('Try free for 7 days'):zh?(plan==='annual'?'选择年付':'选择月付'):pageLocale()==='pt'?(plan==='annual'?'Escolher plano anual':'Escolher plano mensal'):pageLocale()==='fr'?(plan==='annual'?'Choisir l’abonnement annuel':'Choisir l’abonnement mensuel'):pageLocale()==='ja'?(plan==='annual'?'年額プランを選ぶ':'月額プランを選ぶ'):pageLocale()==='de'?(plan==='annual'?'Jahresabo wählen':'Monatsabo wählen'):pageLocale()==='es'?(plan==='annual'?'Elegir plan anual':'Elegir plan mensual'):'Continue with '+plan;
      control.replaceWith(link(target,subscribed?translate('Manage membership'):label,'button gold'));
    }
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
    links.append(link('/terms',translate('Terms of Service')),link('/terms#s4',translate('Cancellations and refunds')),link('/privacy-policy',translate('Privacy Policy')));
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
          actions.append(button(uiLabel('Resume checkout'),()=>destination(receipt.checkoutUrl,'checkout.stripe.com'),true));
        }
        actions.append(button(uiLabel('Close unpaid checkout'),async()=>{await api(path+'/expire','POST',{});go('plans');}));
      } else if(++attempts<7)timer=setTimeout(()=>update().catch(alert),3000);
      actions.append(link(url('billing'),translate('Open billing')));
    }
    return update();
  }
  if (id!=='billing')return go('billing',{},true);
  main.append(element('h1',translate('Billing')));
  const pending=(await api('billing/pending')).order;
  if(pending) {
    const actions=element('div',null,'row');
    actions.append(link(pending.checkoutUrl?url('left',{order:pending.id}):url(pending.plan),translate('Review checkout'),'button gold'));
    if(!member)actions.append(link(url('plans'),translate('Change plan'),'button'));
    main.append(element('p',zh?'你有一笔未完成的'+(pending.plan==='annual'?'年付':'月付')+'订单。':pageLocale()==='pt'?'O pagamento do plano '+(pending.plan==='annual'?'anual':'mensal')+' está pendente.':pageLocale()==='fr'?'Le paiement de votre abonnement '+(pending.plan==='annual'?'annuel':'mensuel')+' est en attente.':pageLocale()==='ja'?(pending.plan==='annual'?'年額':'月額')+'プランのお支払い手続きが完了していません。':pageLocale()==='de'?'Für dein '+(pending.plan==='annual'?'Jahresabo':'Monatsabo')+' ist noch eine Zahlung offen.':pageLocale()==='es'?'Tienes un pedido pendiente del plan '+(pending.plan==='annual'?'anual':'mensual')+'.':'You have an unfinished '+pending.plan+' checkout.'),actions);
  }
  if(!member) {
    if(!pending)main.append(element('p',translate('You are on the free plan.'),'lead'),plansLink());
  } else {
    const plan=state.plans[member.plan];
    const active=member.status==='active';
    const card=element('section',null,'panel');
    const boundary=member.trialing ? (member.renews?uiLabel('First charge'):uiLabel('Trial ends'))
      : active ? (member.renews?uiLabel('Renews on'):uiLabel('Access until')) : uiLabel('Period ended');
    const end=new Date(member.periodEnd);
    const rows=[[uiLabel('Plan'),price(plan)+' / '+cycle(plan.interval)], [boundary,member.trialing?end.toLocaleString(zh?'zh-CN':formatLocale(),{dateStyle:'medium',timeStyle:'short'}):formatDate.format(end)]];
    if(active) {
      rows.push([uiLabel('Dream readings'),state.allowance.unlimited?uiLabel('Unlimited'):zh?'剩余 '+state.allowance.remaining+' / '+state.allowance.limit:pageLocale()==='pt'?state.allowance.remaining+' de '+state.allowance.limit+' disponíveis':pageLocale()==='fr'?state.allowance.remaining+' / '+state.allowance.limit+' disponibles':pageLocale()==='ja'?'残り '+state.allowance.remaining+' / '+state.allowance.limit+'回':pageLocale()==='de'?state.allowance.remaining+' von '+state.allowance.limit+' verfügbar':pageLocale()==='es'?state.allowance.remaining+' de '+state.allowance.limit+' disponibles':state.allowance.remaining+' of '+state.allowance.limit+' left']);
      if(state.imageAllowance)rows.push([uiLabel('Images left'),state.imageAllowance.remaining+(zh?' / ':pageLocale()==='pt'?' de ':pageLocale()==='fr'?' / ':pageLocale()==='ja'?' / ':pageLocale()==='de'?' von ':pageLocale()==='es'?' de ':' of ')+state.imageAllowance.limit]);
      const reset=state.imageAllowance?.resetsAt;
      if(reset && (member.renews || reset<member.periodEnd))rows.push([uiLabel('Image credits reset'),formatDate.format(new Date(reset))]);
    }
    card.append(element('h2',member.trialing?translate('Your free trial'):active?translate('Your membership'):member.status==='past_due'?translate('Payment needs attention'):translate('Membership ended')),summary(rows));
    main.append(card);
    const actions=element('div',null,'row');
    if(state.portalAvailable)actions.append(button(uiLabel('Manage billing and invoices'),async()=>{
      const session=await api('billing/portal','POST',{});
      destination(session.url,'billing.stripe.com');
    },true));
    if(member.renews && subscribed) {
      const off=button(member.trialing?uiLabel('Cancel trial'):uiLabel('Cancel subscription'),()=>{
        const confirmation=element('section',null,'panel');
        const keep=button(uiLabel('Keep renewal'),()=>{confirmation.remove();off.hidden=false;});
        const cancel=button(uiLabel('Confirm cancellation'),async()=>{await api('billing/cancel','POST',{expectedSubscription:member.billingVersion});location.reload();});
        const row=element('div',null,'row');row.append(keep,cancel);
        confirmation.append(element('h2',translate('Stop automatic renewal?')),element('p',member.trialing?translate('Keep trial access until the end of your 7 days. You won’t be charged.'):translate('Your subscription will not renew. Any remaining paid access continues until the end of this period. Cancellation does not issue a refund.')),row);
        off.hidden=true;actions.after(confirmation);keep.focus();
      });
      actions.append(off);
    }
    if(!subscribed)actions.append(plansLink());
    main.append(actions);
    const refund=button(uiLabel('Request a refund'),async()=>{
      const paid=(await api('billing/last-paid')).order;
      if(!paid)throw new Error('No paid order was found. Please contact support.');
      const submit=button(uiLabel('Send refund request'),async()=>{
        await api('support','POST',{type:'refund',message:paid.id});
        confirm.replaceChildren(element('p',translate('Request received. A refund has not been issued. Your renewal setting is unchanged.')));
      });
      const confirm=element('div',null,'panel');
      confirm.append(element('p',translate('Ask support to review your latest paid membership. This does not stop automatic renewal.')),submit);
      refund.replaceWith(confirm);
    });
    if(!member.trialing)main.append(refund);
    main.append(link('/contact',translate('Contact support'),'back'));
  }
  main.append(link(url('signin'),translate('Back to my account'),'account-legal'));
}
