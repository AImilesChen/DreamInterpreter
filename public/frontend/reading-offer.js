import {isChinese,readingParagraphs,reportBody} from './deep-reading.js';
import {element as el,link,note} from './dom.js';
import {api,resource,tab,startGoogle} from './integration-api.js';
import {openCheckout} from './stripe-billing.js';
import {originalCard,recentHistory,rememberReading} from './reading-history.js';
import {consentChoice} from './reading-consent.js';
import {pageLocale} from './locale.js';
import {translate} from './zh.js';

const usd=cents=>'US$'+(cents/100).toFixed(2);
export function readingOffer(context,token,art=false){
  const {state,url,go}=context;
  const zh=pageLocale()==='zh', t=value=>translate(value);
  const panel=el('section',null,'reading-offer');
  panel.setAttribute('aria-label',t('Membership options'));
  const copy=el('div'),benefits=el('ul');
  copy.append(el('h2',t(art?'Create more dream art':token?'Read the rest of your dream':'Keep exploring your dreams')),benefits);
  const {annual,monthly}=state.plans;
  const trialDays=annual.trialDays;
  const perks=[el('li',t('Unlimited dream readings')),el('li',t('30 dream images per month'))];
  if(art)perks.reverse();
  benefits.append(...perks,el('li',t('Your private dream journal')));
  const form=el('form'),choices=el('fieldset');
  choices.append(el('legend',t('Choose a billing period')));
  const saving=Math.round(100*(1-annual.amount/(12*monthly.amount)));
  const submit=el('button',null,'button gold'),terms=el('p',null,'offer-terms');
  terms.setAttribute('aria-live','polite');
  function choose(plan){
    const {amount}=state.plans[plan];
    const trial=plan==='annual' && trialDays;
    if(zh){
      submit.textContent=!state.account?'登录并继续':trial?'开始 '+trialDays+' 天免费试用':'前往 Stripe';
      terms.textContent=trial
        ? (state.account?'今天支付 US$0。':'仅限首次订阅年付。')+'试用 '+trialDays+' 天后按 '+usd(amount)+'/年续订，含税。在试用结束前到「个人中心 → 账单管理」取消即可免于扣款。'
        : '含税价格 '+usd(amount)+(plan==='annual'?'/年':'/月')+'，到期自动续订。可在续订前到个人中心取消。';
      return;
    }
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
    amount.textContent=annualPlan?usd(annual.amount)+(zh?'/年':' / year'):usd(monthly.amount)+(zh?'/月':' / month');
    if(annualPlan)amount.append(el('small',usd(annual.amount/12)+(zh?'/月，按年计费':' / month, billed yearly')));
    const name=el('span',t(annualPlan?'Yearly':'Monthly'));
    if(annualPlan&&trialDays)name.append(el('small',zh?'免费试用 '+trialDays+' 天':trialDays+' days free','trial-label'));
    label.append(radio,name);
    row.append(label);
    if(direct){
      amount.type='button';
      amount.setAttribute('aria-label',zh?'前往 Stripe，'+name.firstChild.textContent+' '+amount.firstChild.textContent:'Continue to Stripe for '+plan+' membership, '+(annualPlan&&trialDays?trialDays+' days free, then ':'')+amount.firstChild.textContent);
      amount.addEventListener('click',()=>{
        if(submit.disabled)return;
        radio.checked=true;choose(plan);tab.put('offerPlan',plan);
        form.requestSubmit(submit);
      });
      row.append(amount);
    }else label.append(amount);
    if(annualPlan)row.append(el('b',zh?'节省 '+saving+'%':'Save '+saving+'%'));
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
  const zh=pageLocale()==='zh'||isChinese(result.summary);
  if(!context.home){
    text.append(el('div',zh?'私人解读 · 预览':'Private reading · Preview','eyebrow'),
      el('h1',item.title||(zh?'你的梦境解读':'Your dream interpretation')));
  }
  if(item.originalDream)text.append(originalCard(item,{zh,url,heading:context.home}));
  if(item.locked && state.account){
    const saved=zh?'私人预览 · 删除前可免费回看':'Private preview · Free to revisit until deleted';
    const line=el('div',saved,'preview-retention');
    if(item.expiresAt){
      const expires=new Date(item.expiresAt).toLocaleString(zh?'zh-CN':'en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      const keep=el('button',zh?'保存至我主动删除':'Keep until I delete it');
      keep.type='button';
      keep.onclick=async()=>{
        keep.disabled=true;
        try{
          await api('interpretations/'+resource(token)+'/keep-preview','POST',{});
          item.expiresAt=null;
          line.textContent=saved;
          if(tab.get('previewReading')===token)tab.drop('previewUntil');
          if(tab.get('result')===token)tab.drop('resultUntil');
        }catch(err){keep.disabled=false;note(line,err.message,'bad');}
      };
      line.replaceChildren((zh?'预览截止时间 ':'Preview expires ')+expires+' ',keep);
    }
    text.append(line);
  }else if(item.expiresAt){
    const expires=new Date(item.expiresAt).toLocaleString(zh?'zh-CN':'en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    text.append(el('small',(zh?'预览截止时间 ':'Preview expires ')+expires,'preview-expiry'));
  }
  text.append(el('h2',zh?'这个梦可能意味着什么':'What your dream may mean'));
  readingParagraphs(text,result.summary,true);
  text.append(el('h2',result.symbolHeading||(zh?'梦里的关键意象':'Key symbols')));
  const symbols=el('div',null,'preview-symbols');
  readingParagraphs(symbols,result.symbols);
  text.append(symbols);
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
    const explain=el('p','Completing this reading sends your dream and preview to DeepSeek in China. ');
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
    if(!context.home && tab.get('unlockReading')===token && !needsConsent())void unlock();
  }else if(state.services.stripe){
    if(item.locked && result.previewQuestions?.length){
      const next=el('section',null,'reading-next');
      const list=el('ul');
      for(const question of result.previewQuestions)list.append(el('li',question));
      next.append(el('h2',pageLocale()==='zh'?'完整解读会继续探索':'What your full reading explores'),list);
      text.append(next);
    }
    const offer=readingOffer({...context,item},token);
    offer.id='membership-options';
    const card=el('div',null,'preview-card');
    card.append(text,offer);
    main.append(card);
  }
  else main.append(el('p','Membership checkout is temporarily unavailable.'));
  if(!context.home)main.append(link(url('home'),'Back to the interpreter','back'));
}

function previousFull(item,url){
  const data=item.result,zh=pageLocale()==='zh'||isChinese(data.summary);
  const t=(cn,en)=>zh?cn:en;
  const card=el('article',null,'previous-full deep-reading');
  card.id='previous-reading';
  if(zh)card.lang='zh';
  const open=link(url('result'),t('打开报告','Open report'));
  open.onclick=()=>rememberReading(item);
  const bar=el('div',null,'source-top');
  bar.append(el('span',item.savedId?t('已存入私人日记','Saved in your journal'):t('临时解读 · 保留 24 小时','Temporary reading · 24 hours'),'source-label'),open);
  card.append(bar,originalCard(item,{zh,heading:true,url}));
  const more=el('details');
  more.append(el('summary',t('完整解读','Full interpretation')));
  if(data.version===2){
    const body=reportBody(data,null,url);
    card.append(body.querySelector('.report-summary'));
    more.append(body);
  }else{
    card.append(el('h2',t('这个梦可能意味着什么','What your dream may mean')));
    readingParagraphs(card,data.summary,true);
    for(const [key,title] of [['symbols',t('关键意象','Key symbols')],['scenes',t('逐幕解读','Scenes and possible meanings')],
      ['emotion',t('梦中的感受','How it felt')],['questions',t('留给自己的问题','A reflection for daily life')]]){
      if(data[key])more.append(el('h3',title),el('p',data[key]));
    }
  }
  card.append(more);
  return card;
}

// Load the two reports independently. Never regenerate a missing or expired reading.
export async function readHistory(previewId){
  let incomplete=false;
  async function get(id){
    try{return await api('interpretations/'+resource(id));}
    catch(err){if(err.status!==404)incomplete=true;}
  }
  const [{items},direct]=await Promise.all([
    api('interpretations/recent').catch(()=>{incomplete=true;return {items:[]};}),
    previewId?get(previewId):null,
  ]);
  const alternate=items.find(i=>i.locked && i.id!==previewId);
  const latest=items.find(i=>!i.locked && i.id!==previewId);
  const [current,full]=await Promise.all([
    direct?.locked?direct:alternate && get(alternate.id),
    direct && !direct.locked?direct:latest && get(latest.id),
  ]);
  return {items,current,full,incomplete};
}

export async function showPreviousReadings(container,context,info,exhausted=false){
  const {state,url}=context;
  const report=el('div',null,'returned-report');
  report.id='return-preview';
  container.append(report);
  try{
    const {items,current,full,incomplete}=await readHistory(state.previewId);
    const locked=current?.locked && current.status==='ready';
    if(locked){
      await previewReading(report,{...context,home:true},current.id,current);
      if(!exhausted)info.append(info.textContent?' · ':'',link('#return-preview','View my preview'));
    }
    if(full?.status==='ready' && !full.locked && full.originalDream && full.result){
      container.append(previousFull(full,url));
      if(!exhausted || locked)info.append(info.textContent?' · ':'',link('#previous-reading','View my last full reading'));
    }
    if(incomplete)note(container,'Some readings couldn’t load. Refresh to try again.','bad',[link(url('signin'),'My account')]);
    if(!locked && exhausted && !incomplete && !current){
      if(!full){
        const empty=el('div',null,'empty-readings');
        empty.append(el('h2','Your previous preview is unavailable'),
          el('p','Older temporary previews expired after 24 hours. Subscribing can’t restore an expired or deleted dream.'),
          link(url('journal'),'Check your saved dreams'));
        report.append(empty);
      }else if(state.services.stripe){
        const offer=readingOffer(context,null);
        offer.id='membership-options';
        container.append(offer);
      }else container.append(el('p','Membership checkout is temporarily unavailable.'));
    }
    if(!locked && !report.childElementCount)report.remove();
    recentHistory(container,url,items.filter(i=>i.id!==current?.id && i.id!==full?.id),pageLocale()==='zh');
    if(!container.childElementCount)container.remove();
  }catch{
    note(container,'We couldn’t load all your readings. Refresh to try again.','bad',[link(url('signin'),'My account')]);
  }
}

export async function returnToReading(form,context){
  const {state,url}=context;
  const hero=form.closest('.home-hero');
  const info=hero.querySelector('.notice');
  hero.classList.add('returning-reader');
  hero.querySelector('.subtitle').hidden=true;
  hero.querySelector('.center h1').textContent=translate(state.previewPending?'Preparing your preview':'Your dream readings');
  const container=el('section',null,'read return-reading');
  container.id='interpret';
  form.replaceWith(container);
  if(state.previewPending){
    info.textContent=translate('Check back in a moment.');
    const check=link('/#interpret',translate('Check status'),'button gold');
    check.onclick=e=>{e.preventDefault();location.reload();};
    container.append(check);
    await showPreviousReadings(container,context,info);
    return;
  }
  info.textContent=translate('You’ve used your free reading and preview.');
  await showPreviousReadings(container,context,info,true);
  if(state.services.stripe)info.append(' · ',link(container.querySelector('#membership-options')?'#membership-options':url('plans'),translate('View plans')));
  const row=el('div',null,'return-links');
  if(!container.querySelector('.empty-readings'))row.append(link(url('journal'),'Open journal'));
  row.append(link('/dream-dictionary','Explore the dictionary'));
  const choice=consentChoice(state.account);
  if(choice.allowed()){
    const withdraw=el('button','Withdraw AI consent','consent-settings');
    withdraw.onclick=()=>{choice.withdraw();withdraw.replaceWith(el('span','Consent withdrawn'));};
    row.append(withdraw);
  }
  container.append(row);
}
