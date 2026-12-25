import {isChinese,readingParagraphs,reportBody} from './deep-reading.js';
import {element as el,link,note} from './dom.js';
import {api,resource,tab} from './integration-api.js';
import {openCheckout,trialNotice} from './stripe-billing.js';
import {originalCard,recentHistory,rememberReading} from './reading-history.js';
import {readingSharing} from './reading-sharing.js';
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
        ? (state.account?'今天支付 US$0。':'首次年付今天支付 US$0。')+trialNotice(annual,true)
        : '含税价格 '+usd(amount)+(plan==='annual'?'/年':'/月')+'，到期自动续订。可在续订前到个人中心取消。';
      return;
    }
    submit.textContent=!state.account?'Sign in & continue':trial?'Start '+trialDays+'-day free trial':'Continue to Stripe';
    terms.textContent=trial
      ? (state.account?'US$0 today. ':'First annual membership only · US$0 today. ')+trialNotice(annual,false)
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
  legal.append(link('/terms',t('Terms')),link('/privacy-policy',t('Privacy')));
  form.append(choices,submit,terms);
  if(!state.account){
    const restore=link(url('signin',{next:'reading'}),t('Already subscribed? Sign in'));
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
    submit.textContent=t('Opening Stripe…');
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

// Never wait for AI to show an existing opening. A second tab observing an
// in-flight expansion only checks for completion, it never submits a second job.
function continueOpening(line,item,token,account,render){
  const t=(cn,en)=>pageLocale()==='zh'?cn:en;
  const choice=consentChoice(account);
  const path='interpretations/'+resource(token);
  const panel=el('div',null,'preview-confirm');
  const status=el('span');
  status.setAttribute('role','status');
  const next=el('button',null,'text-action');
  next.type='button';
  panel.append(status,next);
  line.after(panel);
  let busy=false;
  function ask(retry){
    status.textContent=retry
      ?t('暂时无法更新，原解读已保留。','Your original preview is still available.')
      :t('继续解读需将梦境和已有内容发送至位于中国的 DeepSeek。','To continue, your dream and opening will be sent to DeepSeek in China.');
    next.textContent=retry?t('重试','Retry'):t('同意并继续','Agree and continue');
    next.hidden=false;
    next.onclick=()=>{
      if(retry && !choice.allowed())return ask(false);
      void run(false,false);
    };
  }
  async function run(automatic,watch){
    if(busy || panel.isConnected===false)return;
    if(automatic && !watch && !choice.allowed())return ask(false);
    busy=true;
    next.hidden=true;
    status.textContent=t('正在更新这篇解读…','Updating this reading…');
    try{
      if(!watch){
        try{
          await api(path+'/expand-preview','POST',{consent:true,consentAccount:account.id,automatic});
        }catch(error){
          if(!['expansion_unavailable','network'].includes(error.code))throw error;
        }
      }
      const deadline=Date.now()+100000;
      while(panel.isConnected!==false){
        const updated=await api(path);
        if(!updated.locked){location.reload();return;}
        if(!updated.needsCompletion){
          render(updated.result);
          panel.remove();
          return;
        }
        if(updated.expansionState!=='pending'||Date.now()>=deadline)break;
        await new Promise(resolve=>setTimeout(resolve,3000));
      }
      ask(true);
    }catch{ask(true);}
    finally{busy=false;}
  }
  if(item.expansionState==='pending')void run(false,true);
  else if(!choice.allowed())ask(false);
  else if(item.expansionState==='retry')ask(true);
  else void run(true,false);
}

function renderPreviewBody(body,result,zh){
  const labels={
    needs:zh?'你内心的愿望与需要':'What you may want or need',
    clues:zh?'梦里值得留意的线索':'Clues in your dream',
    overlooked:zh?'你可能忽略的感受':'A feeling you may have missed',
    takeaway:zh?'这个梦给你的启发':'What you can take from this dream',
    scenes:zh?'逐幕解读':'Scenes and possible meanings',
    emotion:zh?'情绪在哪里发生了变化':'The emotional turning point',
    perspectives:zh?'换个角度看这个梦':'Another way to read it',
    life:zh?'和现实生活的联系':'Where this might show up in your life',
  };
  body.replaceChildren(el('h2',zh?'这个梦可能意味着什么':'What your dream may mean'));
  const symbols=el('div',null,'preview-symbols');
  readingParagraphs(result.symbols?body:symbols,result.summary,true);
  if(result.symbols){
    body.append(el('h2',result.symbolHeading||(zh?'梦里的关键意象':'Key symbols')));
    readingParagraphs(symbols,result.symbols);
  }
  // Previously staged records keep their existing text until the reader opts in.
  for(const part of result.previewSituations||[]){
    symbols.append(el('h3',part.heading,'reflection-heading'));
    readingParagraphs(symbols,part.reading);
    readingParagraphs(symbols,part.connection);
  }
  if(result.needsLead){
    symbols.append(el('h2',labels.needs));
    readingParagraphs(symbols,result.needsLead);
  }
  let last;
  for(const {key,heading,paragraphs} of result.previewBlocks||[]){
    if(labels[key] && key!==last)symbols.append(el('h2',labels[key]));
    if(heading)symbols.append(el('h3',heading,'reflection-heading'));
    for(const paragraph of paragraphs)readingParagraphs(symbols,paragraph);
    last=key;
  }
  body.append(symbols);
}

export async function previewReading(main,context,token,item){
  const result=item.result;
  const {state,url}=context;
  main.classList.add('reading-preview');
  const text=el('div',null,'preview-text');
  const body=el('div',null,'preview-body');
  const zh=pageLocale()==='zh'||isChinese(result.summary);
  if(!context.home){
    text.append(el('div',zh?'私人解读 · 预览':'Private reading · Preview','eyebrow'),
      el('h1',item.title||(zh?'你的梦境解读':'Your dream interpretation')));
  }
  if(item.originalDream)text.append(originalCard(item,{zh,url,heading:context.home}));
  if(state.account && state.services.map && item.originalDream){
    text.append(readingSharing(item,null,state.account.id).panel);
  }
  let line;
  if(item.locked && state.account){
    const saved=zh?'私人预览 · 删除前可免费回看':'Private preview · Free to revisit until deleted';
    line=el('div',saved,'preview-retention');
    if(item.expiresAt){
      const expires=new Date(item.expiresAt).toLocaleString(zh?'zh-CN':'en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      const keep=el('button',zh?'保存至我主动删除':'Keep until I delete it');
      keep.type='button';
      keep.onclick=async()=>{
        keep.disabled=true;
        try{
          await api('interpretations/'+resource(token)+'/keep-preview','POST',{});
          item.expiresAt=null;
          line.firstChild.textContent=saved;
          keep.remove();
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
  renderPreviewBody(body,result,zh);
  text.append(body);
  main.replaceChildren(text);
  if(item.locked && item.needsCompletion && state.account && !state.allowance.unlimited && state.services.ai){
    continueOpening(line,item,token,state.account,updated=>{
      item.result=updated;
      item.needsCompletion=false;
      renderPreviewBody(body,updated,zh);
    });
  }
  if(state.allowance.unlimited&&state.account){
    const choice=consentChoice(state.account);
    const button=el('button',null,'button gold');
    const explain=el('p',translate('Completing this reading sends your dream and preview to DeepSeek in China.')+' ');
    explain.append(link('/privacy-policy',translate('Privacy Policy')));
    const needsConsent=()=>item.needsCompletion&&!choice.allowed();
    function update(){
      explain.hidden=!needsConsent();
      button.textContent=item.needsCompletion===false
        ? (pageLocale()==='zh'?'查看完整解读':'View full reading')
        : explain.hidden?translate('Finish reading'):translate('Agree & finish');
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
      button.textContent=item.needsCompletion?translate('Completing…'):translate('Opening reading…');
      progress.textContent=item.needsCompletion?translate('Completing your reading. Your preview stays available while you wait.'):'';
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
    const offer=readingOffer({...context,item},token);
    offer.id='membership-options';
    const card=el('div',null,'preview-card');
    card.append(text,offer);
    main.append(card);
  }
  else main.append(el('p',translate('Membership checkout is temporarily unavailable.')));
  if(!context.home)main.append(link(url('home'),translate('Back to the interpreter'),'back'));
}

function previousFull(item,url,state){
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
  if(state.account && state.services.map){
    const sharing=readingSharing(item,async()=>{
      const saved=await api('interpretations/'+resource(item.id)+'/save','POST',{});
      item.savedId=saved.id;
      bar.firstChild.textContent=t('已存入私人日记','Saved in your journal');
      card.querySelector('.dream-source')?.replaceWith(originalCard(item,{zh,heading:true,url}));
      return saved;
    },state.account.id);
    card.append(sharing.panel);
  }
  const more=el('details');
  more.append(el('summary',t('完整解读','Full interpretation')));
  if([2,3].includes(data.version)){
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
export async function readHistory(previewId,onPreview,previewRequest){
  let incomplete=false;
  async function get(id){
    try{return await api('interpretations/'+resource(id));}
    catch(err){if(err.status!==404)incomplete=true;}
  }
  // A slow history list or first report should not hold up the current preview.
  const list=api('interpretations/recent').catch(()=>{incomplete=true;return {items:[]};});
  const directRead=async()=>{
    if(!previewId)return null;
    const warm=await previewRequest;
    return warm?.id===previewId?warm:get(previewId);
  };
  const direct=directRead();
  const fullRead=list.then(({items})=>{
    const latest=items.find(i=>!i.locked && i.id!==previewId);
    return latest && get(latest.id);
  });
  const selected=await direct;
  let current=selected?.locked?selected:null;
  if(!current){
    const alternate=(await list).items.find(i=>i.locked && i.id!==previewId);
    if(alternate)current=await get(alternate.id);
  }
  if(current?.locked && current.status==='ready')await onPreview?.(current);
  const [{items},latest]=await Promise.all([list,fullRead]);
  const full=selected && !selected.locked?selected:latest;
  return {items,current,full,incomplete};
}

export async function showPreviousReadings(container,context,info,exhausted=false){
  const {state,url}=context;
  const report=el('div',null,'returned-report');
  report.id='return-preview';
  container.append(report);
  if(exhausted){
    report.setAttribute('aria-busy','true');
    report.setAttribute('aria-label',pageLocale()==='zh'?'正在读取解读':'Loading your reading');
  }
  try{
    const {items,current,full,incomplete}=await readHistory(state.previewId,async item=>{
      await previewReading(report,{...context,home:true},item.id,item);
      report.setAttribute('aria-busy','false');
      if(!exhausted)info.append(info.textContent?' · ':'',link('#return-preview',translate('View my preview')));
    },context.previewRequest);
    report.setAttribute('aria-busy','false');
    const locked=current?.locked && current.status==='ready';
    if(full?.status==='ready' && !full.locked && full.originalDream && full.result){
      container.append(previousFull(full,url,state));
      if(!exhausted || locked)info.append(info.textContent?' · ':'',link('#previous-reading',translate('View my last full reading')));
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
      }else container.append(el('p',translate('Membership checkout is temporarily unavailable.')));
    }
    if(!locked && !report.childElementCount)report.remove();
    recentHistory(container,url,items.filter(i=>i.id!==current?.id && i.id!==full?.id),pageLocale()==='zh');
    if(!container.childElementCount)container.remove();
  }catch{
    report.setAttribute('aria-busy','false');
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
  // The signed-in layout is ready. Fill each private card independently.
  if(context.app)context.app.dataset.ready='true';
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
