import {ptName} from './portuguese-symbols.js';
import {frName} from './french-symbols.js';
import {symbolMatchers} from './symbol-matchers.js';
import {jaName} from './japanese-symbols.js';
import {deName} from './german-symbols.js';
import {esName} from './spanish-symbols.js';
import {uiLabel} from './ui-label.js';
import {symbolNames} from './chinese-symbols.js';
import {renderDeepReading,isChinese} from './deep-reading.js';
import {element, note, select, link} from './dom.js';
import {loadDictionary} from './dictionary.js';
import {makeMatcher,dictionaryPath,chineseMentions} from './symbol-search.js';
import {readingTools} from './reading-tools.js';
import {previewReading,readingOffer,returnToReading,showPreviousReadings} from './reading-offer.js';
import {originalCard} from './reading-history.js';
import {api, resource, startGoogle, tab} from './integration-api.js';
import {consentChoice,readingConsent} from './reading-consent.js';
import {formatLocale,pageLocale,translatedPath} from './locale.js';
import {translate} from './zh.js';

const topics=[
  [/\b(snakes?|serpents?)\b/i,uiLabel('Snake dreams'),'/dream-dictionary/snake'],
  [/\b(water|rain|lake|river|ocean|sea|waves?|flood\w*|swim\w*)\b/i,uiLabel('Water dreams'),'/dream-dictionary/water'],
  [/\b(teeth|tooth|dentist)\b/i,uiLabel('Teeth dreams'),'/dream-dictionary/teeth'],
  [/\b(chased|chasing|pursued|running away)\b/i,uiLabel('Being chased'),'/dream-scenarios/being-chased'],
  [/\b(fall|fell|falling)\b/i,uiLabel('Falling'),'/dream-scenarios/falling'],
  [/\b(afraid|scared|fear|terrified)\b/i,uiLabel('Feeling afraid'),'/dream-emotions/feeling-afraid'],
  [/\b(repeating|again|recurring)\b/i,uiLabel('Recurring dreams'),'/dream-themes/recurring-dreams'],
];

async function readingTopics(text){
  const inChinese=pageLocale()==='zh'||pageLocale()==='en'&&isChinese(text);
  const labels=['蛇','水','牙齿','被追赶','坠落','恐惧','反复做同一个梦'];
  const guides=topics.flatMap(([pattern,label,path],index)=>pattern.test(text)?[[pattern,inChinese?labels[index]:label,path]]:[]);
  try{
    const catalog=await loadDictionary();
    const zh=isChinese(text);
    const matcher=symbolMatchers[pageLocale()];
    const matches=matcher?matcher(text).map(slug=>catalog.find(r=>r.slug===slug)).filter(Boolean):makeMatcher(catalog)(text);
    if(zh){
      matches.unshift(...new Set(chineseMentions(catalog,text)));
    }
    const links=[...new Set(matches)].map(entry=>[null,pageLocale()==='pt'?ptName(entry.slug):pageLocale()==='fr'?frName(entry.slug):pageLocale()==='ja'?jaName(entry.slug):pageLocale()==='de'?deName(entry.slug):pageLocale()==='es'?esName(entry.slug):inChinese?symbolNames[entry.slug]||entry.title:entry.title+' dreams',dictionaryPath+'/'+entry.slug,entry.question]);
    return [...links,...guides.filter(([, ,href])=>!links.some(item=>item[2]===href))].slice(0,6);
  }catch{return guides;}
}

// Submit at most once. A slow response, lost connection or reload can only
// recover this same request by key, never start another generation.
export async function resolveReading(key, payload, pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))) {
  const check=()=>api('interpretations/by-key/'+resource(key));
  const deadline=Date.now()+125_000;
  let missing=0;
  for(let attempt=0; ; attempt++){
    try {
      const result=attempt===0 && payload ? await api('interpretations','POST',payload) : await check();
      if(result.status==='ready'||result.status==='failed')return result;
      missing=0;
    } catch(error) {
      // Navigation may interrupt the POST before its reservation is visible.
      const notVisibleYet=error.code==='result_unavailable' && ++missing<3;
      const interrupted=error.code==='network' || error instanceof SyntaxError || error.status>=500;
      if(!notVisibleYet && !interrupted)throw error;
    }
    const delay=Math.min(1000*2**attempt,6000);
    if(attempt>=23 || Date.now()+delay>deadline)return {status:'processing'};
    await pause(delay);
  }
}

function readingLoginDialog(field, googleAvailable) {
  const modal=element('dialog',null,'reading-login');
  const close=element('button','×','reading-login-close');
  close.type='button';
  close.setAttribute('aria-label',translate('Close'));
  close.onclick=()=>modal.close();

  const title=element('h2',translate('Keep exploring your dreams'));
  title.id='reading-login-title';
  const description=element('p',translate('Your dream is saved in this tab. Sign in to pick up where you left off.'));
  description.id='reading-login-description';
  modal.setAttribute('aria-labelledby',title.id);
  modal.setAttribute('aria-describedby',description.id);
  const benefits=element('ul');
  for(const label of [uiLabel('Preview your next reading for free'),uiLabel('Save dreams to your private journal'),uiLabel('Revisit your saved readings')]){
    benefits.append(element('li',translate(label)));
  }

  const login=element('button',translate('Continue with Google'),'reading-google');
  login.type='button';
  login.autofocus=true;
  const feedback=element('p',null,'reading-login-feedback');
  feedback.setAttribute('role','status');
  const details=element('details');
  details.append(element('summary',translate('What gets linked to my account?')),
    element('p',translate('Signing in links recent readings and images in this browser to your account. It won’t reset your free credits.')),
    element('p',translate('We use your verified email and Google account ID. Your dream is never sent to Google.')));
  const legal=element('div',null,'reading-login-legal');
  legal.append(element('span',translate('18+ only')),link('/terms',translate('Terms')),link('/privacy-policy',translate('Privacy')));
  modal.append(close,title,description,benefits,login,feedback,
    element('small',translate('Sign-in is free. No card required.')),details,legal);
  field.form.after(modal);

  let pending;
  if(!googleAvailable){
    login.disabled=true;
    feedback.textContent=translate('Google sign-in is temporarily unavailable.');
  }
  modal.addEventListener('close',()=>{
    if(pending){
      pending.abort();
      pending=null;
      tab.drop('afterLogin');
    }
    if(googleAvailable){
      login.disabled=false;
      feedback.textContent='';
    }
    field.focus({preventScroll:true});
  });
  login.onclick=async()=>{
    if(login.disabled || !modal.open)return;
    const attempt=new AbortController();
    pending=attempt;
    login.disabled=true;
    feedback.textContent=translate('Opening Google…');
    tab.put('afterLogin','interpret');
    tab.drop('journalSave');
    try {
      await startGoogle(attempt.signal,'interpret');
    } catch {
      if(attempt.signal.aborted)return;
      pending=null;
      tab.drop('afterLogin');
      login.disabled=false;
      feedback.textContent=translate('Could not open Google. Please try again.');
    }
  };
  return modal;
}

function saveDraft(field) {
  if (field.value) tab.put('draft', field.value);
  else tab.drop('draft');
}

function updateCount(count, field, limit) {
  const length=field.value.length;
  count.textContent = length + ' / ' + limit.toLocaleString(formatLocale());
  count.setAttribute('aria-label',pageLocale()==='zh'?'已输入 '+length+' / '+limit+' 字符':pageLocale()==='pt'?length+' de '+limit+' caracteres usados':pageLocale()==='fr'?length+' caractères saisis sur '+limit:pageLocale()==='ja'?limit+'文字中'+length+'文字入力済み':pageLocale()==='de'?length+' von '+limit+' Zeichen':pageLocale()==='es'?length+' de '+limit+' caracteres':length+' of '+limit+' characters');
}

// Bind the public input before awaiting the session. Never restore a stored draft
// into a journal entry or replace text the reader has already started editing.
export function startHomeDraft(query) {
  const field=select('#dream');
  if (!field || !select('#deepseek-consent') || query.get('journal') ||
      tab.get('request') || location.hash==='#resume-reading') return;
  const count=element('span');
  select('#hint').append(count);
  const change=()=>{
    saveDraft(field);
    updateCount(count,field,field.maxLength);
  };
  if (field.value) change();
  else updateCount(count,field,field.maxLength);
  field.addEventListener('input',change);
  return {count,stop:()=>field.removeEventListener('input',change)};
}

export async function connectEditor({id, state, go, query, url, app, previewRequest, homeDraft}) {
  const field = select('#dream');
  if (!field) return;
  const form = field.form;
  const belowEditor = select('.home-hero .composer-links') || form;
  const status = select('#status');
  const button = form.querySelector('[type=submit]');
  const example = select('#example');
  const dialog = form.querySelector('dialog');
  const consent = select('#deepseek-consent');
  const journalId=consent && query.get('journal');
  // Consume the return once. Reload, Back and a cancelled login must never submit a draft.
  const fromLogin=location.hash==='#resume-reading' && tab.get('afterLogin')==='interpret';
  if(location.hash==='#resume-reading'){
    history.replaceState({},'',translatedPath('/#interpret'));
  }
  if(tab.get('afterLogin')==='interpret')tab.drop('afterLogin');
  const exhausted=state.allowance.limit===1 && state.allowance.remaining===0 && !state.previewAvailable;
  // A returning account with no new preview should resume its reading before
  // restoring or focusing an unsent guest draft. Pending requests recover below.
  const reportOnly=consent && state.mode==='production' && state.account && exhausted && !journalId && !tab.get('request');
  if (id==='home' && consent && state.mode==='production' && !journalId) {
    if (reportOnly) tab.put('reportLayout',String(Date.now()));
    else tab.drop('reportLayout');
  }
  if(reportOnly){
    homeDraft?.stop();
    if(belowEditor!==form)belowEditor.remove();
    return returnToReading(form,{state,url,go,app,previewRequest});
  }
  const freeEditor = !journalId && !state.allowance.unlimited &&
    (state.previewAvailable || state.allowance.remaining > 0);
  if (belowEditor !== form && !freeEditor) {
    belowEditor.replaceChildren();
    form.querySelector('.dream-privacy').hidden=false;
  }
  let entry;
  if (journalId) {
    if (!state.account) return go('signin',{next:'journal'},true);
    try {entry=await api('journal/'+resource(journalId));}
    catch(error) {
      if (error.status===404) return go('journal',{},true);
      throw error;
    }
    field.readOnly=true;
    field.autocomplete='off';
    const back=element('a',translate('Back to this dream'));
    back.href=url('entry',{entry:entry.id});
    if(example)example.replaceWith(back);
    else belowEditor.append(back);
    select('.notice').textContent=translate('Your reading will be saved to this journal entry.');
  }
  homeDraft?.stop();
  const draft = entry?.description ?? tab.get('draft');
  if (draft !== null) field.value = draft;
  if (consent && id==='home') button.disabled=false;
  field.setAttribute('aria-describedby', 'hint status');
  const sampleOnly = state.mode === 'preview' && !state.services.ai && !tab.get('request');
  const footer = select('.notice small');
  const disclosure = Array.from(footer?.childNodes || []).find(node => node.nodeType === 3 && node.textContent.trim());
  if (disclosure && state.mode!=='production') disclosure.textContent = state.mode === 'local'
    ? uiLabel('Local integration stores sample dreams in the test database. Use fictional text only. ')
    : uiLabel('This preview sends submitted text to the configured AI provider. Use fictional text only. ');
  if (sampleOnly && disclosure) {
    footer.parentNode.firstChild.textContent = translate('AI readings are offline. Explore the train dream instead.');
    disclosure.textContent = translate('Your text stays in this tab. The example uses no credits. ');
  }
  const liveHome=select('.home-hero');
  if(liveHome && state.account){
    if(state.allowance.unlimited && !entry)select('.notice').textContent=translate('Unlimited dream readings with your membership.');
  }
  if (!liveHome && state.allowance.unlimited && !sampleOnly && select('.notice')?.firstChild?.nodeType === 3) {
    select('.notice').firstChild.textContent = translate('Unlimited dream readings with your membership.');
  }
  const hint = select('#hint');
  const count = homeDraft?.count ?? element('span');
  if (!homeDraft) hint.append(count);
  function update() {
    if (consent) updateCount(count,field,state.characterLimit);
    else count.textContent = ' · ' + field.value.length + ' / ' + state.characterLimit + ' characters';
    if (!consent && example) example.querySelector('span').textContent = field.value.trim() ? translate('Read an example') : translate('Try an example');
  }
  update();
  field.addEventListener('input', () => {
    if (entry) return;
    saveDraft(field);
    form.classList.remove('error', 'over');
    field.removeAttribute('aria-invalid');
    if (!tab.get('request') && !button.disabled) status.textContent = '';
    update();
  });
  example?.addEventListener('click', () => {
    if (consent) return go('result',{example:'train'});
    if (field.value.trim()) return dialog.showModal();
    field.value = dialog.querySelector('p').textContent;
    field.dispatchEvent(new Event('input'));
    field.focus();
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => example?.focus());

  const focus = () => {if (location.hash === '#interpret') field.focus({preventScroll: true});};
  focus();
  window.addEventListener('hashchange', focus);
  if (['paywall','exhausted'].includes(id)) {
    field.readOnly = true;
    if(state.allowance.unlimited)return go('home',{},true,'#interpret');
    return;
  }

  const validation = (message, type = 'error') => {
    status.textContent = translate(message);
    form.classList.add(type);
    field.setAttribute('aria-invalid', 'true');
    field.focus();
    return false;
  };
  function validDream(){
    if (!field.value.trim()) return validation(uiLabel('Describe your dream to continue.'));
    if (field.value.length > state.characterLimit) {
      return validation(pageLocale()==='pt'?'Seu sonho pode ter até '+state.characterLimit+' caracteres.':pageLocale()==='fr'?'Votre rêve ne doit pas dépasser '+state.characterLimit+' caractères.':pageLocale()==='ja'?'夢の内容は'+state.characterLimit+'文字以内で入力してください。':pageLocale()==='de'?'Kürze deinen Traum auf höchstens '+state.characterLimit+' Zeichen.':pageLocale()==='es'?'Reduce la descripción a '+state.characterLimit+' caracteres o menos.':pageLocale()==='zh'?'请把梦境缩短到 '+state.characterLimit+' 字符以内。':uiLabel('Shorten your description to ') + state.characterLimit + ' characters or fewer.', 'over');
    }
    return true;
  }
  const text = button.lastChild;
  const preview=state.previewAvailable&&!entry;
  let loginDialog;
  function requestLogin(){
    tab.put('draft',field.value);
    loginDialog ??= readingLoginDialog(field,state.services.google);
    if(!loginDialog.open)loginDialog.showModal();
  }
  if(consent && state.mode==='production' && !tab.get('request') && !entry){
    if(!state.account && exhausted){
      // Keep composing locally. Only an eligible, consented submission may start a reading.
      consent.remove();
      button.removeAttribute('aria-describedby');
      text.textContent=translate('Interpret dream');
      const info=select('.notice');
      info.replaceChildren();
      if(tab.get('result') && Number(tab.get('resultUntil'))>Date.now()){
        info.append(link(url('result'),translate('View my reading')));
      }
      form.addEventListener('submit',event=>{
        event.preventDefault();
        if(validDream())requestLogin();
      });
      return;
    }
  }
  const returning=liveHome && state.mode==='production' && state.account && !entry && !tab.get('request');
  const saveOnSubmit=liveHome && state.mode==='production' && state.account && !entry && state.allowance.limit===1;
  const authorized = consent ? readingConsent(consent, form, state.account, preview,Boolean(saveOnSubmit)) : null;
  if(consent&&!entry&&state.account&&state.allowance.limit===1&&state.allowance.remaining){
    select('.notice').textContent=translate('Your first interpretation is free. No card required.');
  }
  if(preview)select('.notice').replaceChildren();
  const resume=returning && fromLogin && Boolean(draft?.trim());
  if(resume){
    const info=select('.notice');
    if(tab.get('result') && Number(tab.get('resultUntil'))>Date.now()){
      info.append(link(url('result'),translate('View my last full reading')));
    }
    if(!consentChoice(state.account).allowed()){
      status.textContent=translate('Your dream is ready. Confirm below to continue.');
    }
  }else if(returning && (preview || state.allowance.unlimited)){
    const history=element('section',null,'read return-reading previous-readings');
    belowEditor.after(history);
    void showPreviousReadings(history,{state,url,go,previewRequest},select('.notice'));
  }
  if (consent && (!state.services.ai || (!preview && !state.allowance.unlimited && !state.allowance.remaining && !tab.get('request')))) {
    button.disabled = true;
    field.readOnly = true;
    authorized.render();
    status.textContent = !state.services.ai ? uiLabel('AI readings are temporarily unavailable. You can still view the example.') :
      state.previewId?translate('Your preview is ready. '):translate('Your free reading has been used. You can still explore the dictionary. ');
    if (!state.previewId && tab.get('result') && Number(tab.get('resultUntil'))>Date.now()) {
      const link=element('a',translate('View your reading'));
      link.href=translatedPath('/dream-interpretation?view=result');
      status.append(link);
    }
    const notice=select('.notice');
    notice.textContent=translate('The example and dictionary are always free.');
    if(state.previewId) {
      const reopen=link(url('result'),translate('Open your preview'));
      reopen.addEventListener('click',()=>tab.put('result',state.previewId));
      notice.append(' ',reopen);
    }
    if(state.services.stripe && state.allowance.limit===1) {
      const plans=element('a',translate('See membership options'));plans.href=url('plans');notice.append(' ',plans);
    }
    if (state.account) {
      const journal=element('a',translate('Open my journal'));
      journal.href=url('journal');
      notice.append(' ',journal);
    }
    return;
  }
  if (state.mode==='production' && !state.services.ai) {
    const panel=element('section',undefined,'local-reading');
    panel.tabIndex=-1;
    panel.hidden=true;
    belowEditor.after(panel);
    field.addEventListener('input',()=>{panel.hidden=true;});
    const sample=element('a',translate('Read the train dream example'));
    sample.href=translatedPath('/dream-interpretation?view=result&example=train');
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if (!field.value.trim()) {status.textContent=translate('Add a few details or try the example.');field.focus();return;}
      const train=field.value.trim()===dialog.querySelector('p').textContent.trim();
      if (train) return go('result',{example:'train'});
      const text=field.value;
      const matches=await readingTopics(text);
      if(field.value!==text)return;
      panel.replaceChildren(element('h2',matches.length?translate('Related dream meanings'):translate('Reflect on the scene')),
        element('p',matches.length?translate('Which detail felt most important when you woke up?'):translate('No exact topic matched. What changed in the scene, and how did that change make you feel?')));
      for (const [,label,href] of matches) {
        const link=element('a',label);link.href=translatedPath(href);panel.append(link);
      }
      const guide=element('a',translate('How to interpret your dream'));guide.href='/dream-guides/how-to-interpret-dreams';
      panel.append(guide,sample);
      panel.hidden=false;
      panel.focus();
    });
    return;
  }
  if (sampleOnly) {
    text.textContent = translate('View sample reading');
    form.addEventListener('submit', event => {
      event.preventDefault();
      go('result', {example: 'train'});
    });
    return;
  }
  const pending=tab.get('request');
  if (authorized) authorized.render(pending ? 'Check status' : preview ? 'Preview dream' : undefined);
  async function interpret(checking, submitter) {
    if (button.disabled) return;
    if (!checking && !validDream()) return;
    if (!checking && loginDialog) return requestLogin();
    if (!checking && authorized && !authorized.confirm(submitter)) return;
    const requestKey = checking || crypto.randomUUID();
    tab.put('request', requestKey);
    field.readOnly = true;
    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = '';
    button.setAttribute('aria-live','polite');
    text.textContent = translate('Interpreting…');
    const slow=setTimeout(()=>{status.textContent=translate('Still working on your reading. It will open automatically.');},12000);
    let retry = uiLabel('Try again');
    let opening=false;
    try {
      const result = await resolveReading(requestKey,checking ? null : {
          requestKey, preview:Boolean(preview), dream:field.value,
          entryId:entry?.id || (consent ? null : tab.get('draftEntry')),
          ...(authorized ? {consent:true,consentAccount:state.account?.id ?? null,keepReading:authorized.keepReading} : {}),
        });
      if (result.status === 'ready') {
        if(result.locked&&tab.get('result')&&Number(tab.get('resultUntil'))>Date.now()){
          tab.put('firstReading',tab.get('result'));tab.put('firstUntil',tab.get('resultUntil'));
        }
        if(result.locked){
          tab.put('previewReading',result.id);
          if(result.expiresAt)tab.put('previewUntil',String(result.expiresAt));
          else tab.drop('previewUntil');
        }
        tab.put('result', result.id);
        if (result.expiresAt) tab.put('resultUntil', String(result.expiresAt));
        else tab.drop('resultUntil');
        for (const name of ['request','draftEntry','journalSave']) tab.drop(name);
        if (!entry) tab.drop('draft');
        status.textContent='';
        text.textContent=translate('Opening reading…');
        if (consent && result.savedId) go('saved',{reading:result.id});
        else go('result');
        opening=true;
      } else if (result.status === 'failed') {
        tab.drop('request');
        const cause=result.reason==='report_incomplete' ? uiLabel('We couldn’t put the full report together.')
          : result.reason==='timed_out' ? uiLabel('Your reading took too long to finish.') : uiLabel('AI readings are temporarily unavailable.');
        status.textContent = pageLocale()==='zh'
          ? translate(cause)+' 输入的梦境仍在这里。'+(result.locked?'已有预览仍可回看。':'本次未消耗解梦额度。')+'请稍后重试。'
          : cause + uiLabel(' Your description is still here. ') + (result.locked ? uiLabel('Your preview is still available.') : uiLabel('No reading was used.')) + uiLabel(' Try again later.');
      } else {
        retry = 'Check status';
        status.textContent = translate('Your reading hasn’t arrived yet. Check again without resubmitting your dream.');
      }
    } catch (error) {
      if (error.code === 'network') retry = 'Check status';
      else tab.drop('request');
      if(error.code==='sign_in_required'){
        if(liveHome && !entry && state.mode==='production'){
          retry=uiLabel('Interpret dream');
          return requestLogin();
        }
        return go('signin',{next:'interpret'});
      }
      if (error.code === 'consent_account_changed') status.textContent=error.message;
      else if (consent && ['free_used','preview_changed','membership_changed'].includes(error.code)){
        status.textContent=translate('Your reading options have changed. No credit was used. ');
        const changed=error.code!=='free_used';
        const reopen=link('/',translate('View your readings'));
        if(changed)reopen.textContent=translate('Refresh to continue');
        reopen.onclick=event=>{event.preventDefault();location.reload();};
        status.append(reopen);
      }
      else if (error.code === 'free_used') go('paywall');
      else {
        if (error.code === 'result_unavailable') retry = uiLabel('Try again');
        validation(error.message);
      }
    } finally {
      clearTimeout(slow);
      // location.assign returns before the new page loads. Do not unlock
      // the composer or offer a second submission during that interval.
      if(!opening){
        field.readOnly = Boolean(entry) || Boolean(tab.get('request'));
        button.disabled = false;
        if (authorized) authorized.render(retry);
        else text.textContent = translate(retry);
        form.removeAttribute('aria-busy');
      }
    }
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    return interpret(tab.get('request'),event.submitter);
  });
  if(pending)void interpret(pending);
  else if(resume && authorized && consentChoice(state.account).allowed()){
    void interpret(null,button);
  }
}

export async function connectResult({id, state, go, url, query}) {
  if (id === 'result' && query.get('example') === 'train' && state.mode !== 'local') {
    const main = select('main');
    main.querySelector('h1').textContent = pageLocale()==='zh'?'梦见在火车站等车':uiLabel('A train station dream');
    main.querySelector('.lead').textContent = pageLocale()==='zh'?'这是火车站梦境的示例解读，没有使用你的草稿内容。':uiLabel('Sample reading for the train dream. It uses no text from your draft.');
    main.querySelector('[data-target=save-signin]')?.remove();
    return;
  }
  if (id === 'unavailable') return;
  if(id==='result'&&['first','preview'].includes(query.get('show'))){
    const prefix=query.get('show');
    const target=tab.get(prefix+uiLabel('Reading'));
    if(target){tab.put('result',target);tab.put('resultUntil',tab.get(prefix+uiLabel('Until')));history.replaceState({},'',url('result'));}
  }
  const token = id==='saved' && state.mode==='production' ? query.get('reading') : tab.get('result');
  if (!token) return go('unavailable', {}, true);
  let result;
  try {result = await api('interpretations/' + resource(token));}
  catch (error) {
    if(error.status===404 && tab.get('unlockReading')===token && state.account && state.allowance.unlimited){
      tab.drop('unlockReading');tab.drop('result');tab.drop('resultUntil');
      select('main').replaceChildren(element('h1',translate('Your membership is active')),
        element('p',translate('This preview has expired or was deleted. You can start a new reading with your membership.')),
        link('/#interpret',translate('Start a reading'),'button gold'));
      return;
    }
    if (error.status === 404) return go('unavailable', {}, true);
    throw error;
  }
  if (!result.result || result.status !== 'ready') return go('unavailable', {}, true);
  if (id==='saved' && state.mode==='production' && !result.savedId) return go('unavailable',{},true);
  const main = select('main');
  if(result.locked){
    await previewReading(main,{state,url,go},token,result);
    if(location.hash==='#membership-options')main.querySelector('#membership-options')?.scrollIntoView();
    if(query.get('checkout')==='retry')note(main,translate('Checkout could not open. Please try again.'),'bad');
    if(Number(tab.get('firstUntil'))>Date.now())main.append(' · ',link(url('result',{show:'first'}),translate('View my first reading')));
    return;
  }
  if(tab.get('previewReading')===token){tab.drop('previewReading');tab.drop('previewUntil');}
  if(tab.get('unlockReading')===token)tab.drop('unlockReading');
  if(state.previewId){
    const preview=link(url('result'),translate('View my second reading'),'back');
    preview.onclick=()=>{tab.put('result',state.previewId);tab.drop('resultUntil');};
    main.append(preview);
  }
  const deep=[2,3].includes(result.result.version);
  const zh=pageLocale()==='zh'||pageLocale()==='en'&&(deep && isChinese(result.result.summary));
  const t=(cn,en)=>zh?cn:en;
  const full=state.mode==='production'&&state.account;
  if(deep)renderDeepReading(main,result.result,result.savedId,full||result.originalDream?result:null,url);
  else {
    main.querySelector('.lead').textContent = state.mode === 'local'
      ? t('示例解读，供你回顾和思考。',uiLabel('Sample interpretation for personal reflection.'))
      : t('这份解读由 AI 生成，供你回顾和思考。',uiLabel('AI-generated interpretation for personal reflection.'));
    const eyebrow = main.querySelector('.eyebrow');
    if (eyebrow) eyebrow.textContent = t('私人解读',uiLabel('Private reading'));
    const keys = new Map([
      [uiLabel('Possible themes'),'summary'], [uiLabel('Details from your dream'),'details'], [uiLabel('Key symbols'),'symbols'],
      [uiLabel('Scenes and possible meanings'),'scenes'], [uiLabel('How it felt'),'emotion'],
    ]);
    for (const heading of main.querySelectorAll('h2')) {
      const key = [...keys].find(([name])=>name===heading.textContent||translate(name)===heading.textContent)?.[1];
      if (key) heading.nextElementSibling.textContent = result.result[key];
    }
    main.querySelector('blockquote').replaceChildren(element('small', t('联系现实生活',uiLabel('A reflection for daily life'))),
      document.createTextNode(result.result.questions));
    if (state.mode==='production') {
      main.querySelector('.lead').textContent=result.savedId?t('已保存到私人日记。此解读根据当时提交的梦境原文生成。',uiLabel('Saved in your private journal. This AI reading reflects the original dream text.')):
        t('这份临时解读保留 24 小时。保存到私人日记后可随时回看。',uiLabel('Available for 24 hours. Save it to your private journal to keep it until you delete it.'));
      if(full && (result.originalDream||result.result.details)){
        for(const h of main.querySelectorAll('h2'))if(h.textContent===translate('Details from your dream')){h.nextElementSibling?.remove();h.remove();}
        main.querySelector('.lead').after(originalCard(result,{url}));
      }
      const related=element('nav',undefined,'reading-topics');
      related.setAttribute('aria-label',t('相关梦境词条',uiLabel('Related dream meanings')));
      readingTopics(result.originalDream||result.result.details).then(items=>{
        related.prepend(...items.map(([,label,href])=>link(href,label)));
      });
      const guide=element('a',t('如何解读自己的梦',uiLabel('How to interpret your dreams')));
      guide.href=translatedPath('/dream-guides/how-to-interpret-dreams');
      related.append(guide);
      main.querySelector('blockquote').after(related);
    }
  }
  const journalLink = select('[data-target=entry]');
  if (journalLink && result.savedId) journalLink.href = url('entry', {entry: result.savedId});
  const content=element('div',null,'reading-copy');
  const layout=element('div',null,'reading-layout');
  const intro=main.querySelector('.lead');
  let sharing;
  function markSaved(id){
    const changed=result.savedId!==id;
    result.savedId=id;
    if(changed)void sharing?.refresh();
    main.querySelector('.dream-source')?.replaceWith(originalCard(result,{zh,url}));
    intro.textContent=t('已保存至私人日记。',uiLabel('Saved in your private journal.'));
    const action=main.querySelector('.save-reading');
    if(action)action.replaceWith(link(url('entry',{entry:id}),t('查看日记',uiLabel('View journal entry')),'button'));
  }
  if(full){
    main.classList.add('full-reading');
    while(intro.nextSibling)content.append(intro.nextSibling);
    layout.append(content);
    main.append(layout);
    const footer=content.querySelector(':scope > .row');
    if(footer&&result.savedId&&id==='saved') {
      footer.replaceChildren(link(url('entry',{entry:result.savedId}),t('查看日记',uiLabel('View journal entry')),'button'),
        link('/#interpret',t('解读另一个梦',uiLabel('Interpret another dream'))));
    }
  }
  if(state.mode==='production'){
    const anchor=full?content:main;
    const action=location.hash==='#dream-art'?'illustrate':query.get('action');
    sharing=readingTools(anchor.querySelector('.report-body')||anchor.querySelector('blockquote'),result,{
      state,url,token,markSaved,layout:full?layout:null,action,makeOffer:()=>readingOffer({state,url,go},token,true)
    });
    if(id==='saved' && query.get('share')==='1' && sharing){
      history.replaceState({},'',url('saved',{reading:token}));
      void sharing.open();
    }else if(query.has('action')){
      history.replaceState({},'',url('result'));
    }
  }
  const save = select('[data-target=save-signin], [data-target=saved]');
  if (save && state.mode==='production') {
    if(state.allowance.limit===1&&!state.allowance.remaining){
      const again=link(translatedPath('/#interpret'),t('解读另一个梦',uiLabel('Interpret another dream')));
      save.parentElement.querySelector('[data-target=home]')?.replaceWith(again);
    }
    if (result.savedId) {
      save.textContent=t('查看日记',uiLabel('View journal entry'));
      save.href=url('entry',{entry:result.savedId});
      return;
    }
    if (!state.account) {
      save.textContent=t('登录后保存到私人日记',uiLabel('Sign in to save to my journal'));
      save.href=url('signin',{next:'save'});
      save.addEventListener('click',()=>tab.put('journalSave',token));
      return;
    }
    if (query.get('save')==='retry') note(main,translate('We couldn’t save this reading. Please try again.'),'bad');
    const action=element('button',t('保存至私人日记',uiLabel('Save to my journal')),'button save-reading');
    save.replaceWith(action);
    action.addEventListener('click',async()=>{
      if (action.disabled) return;
      action.disabled=true;
      action.textContent=t('保存中…',uiLabel('Saving…'));
      try {
        const entry=await api('interpretations/'+resource(token)+'/save','POST',{});
        tab.drop('resultUntil');
        markSaved(entry.id);
      } catch (error) {
        action.disabled=false;
        action.textContent=t('保存至私人日记',uiLabel('Save to my journal'));
        if (error.status===401) return location.reload();
        note(main,error.message,'bad');
      }
    });
    return;
  }
  if (save && state.account) {
    save.addEventListener('click', async event => {
      event.preventDefault();
      try {
        await api('interpretations/' + resource(token) + '/save', 'POST', {});
        go('saved');
      } catch (error) {
        note(main, error.message, 'bad');
      }
    });
  }
}
