import {symbolNames} from './chinese-symbols.js';
import {renderDeepReading,isChinese} from './deep-reading.js';
import {element, note, select, link} from './dom.js';
import {loadDictionary} from './dictionary.js';
import {makeMatcher,dictionaryPath,chineseMentions} from './symbol-search.js';
import {attachReflections} from './reflections.js';
import {showSharing} from './gallery.js';
import {readingSharing,wantsMap} from './reading-sharing.js';
import {previewReading,readingOffer,returnToReading,showPreviousReadings} from './reading-offer.js';
import {originalCard} from './reading-history.js';
import {api, resource, startGoogle, tab} from './integration-api.js';
import {consentChoice,readingConsent} from './reading-consent.js';
import {pageLocale,translatedPath} from './locale.js';
import {translate} from './zh.js';

const topics=[
  [/\b(snakes?|serpents?)\b/i,'Snake dreams','/dream-dictionary/snake'],
  [/\b(water|rain|lake|river|ocean|sea|waves?|flood\w*|swim\w*)\b/i,'Water dreams','/dream-dictionary/water'],
  [/\b(teeth|tooth|dentist)\b/i,'Teeth dreams','/dream-dictionary/teeth'],
  [/\b(chased|chasing|pursued|running away)\b/i,'Being chased','/dream-scenarios/being-chased'],
  [/\b(fall|fell|falling)\b/i,'Falling','/dream-scenarios/falling'],
  [/\b(afraid|scared|fear|terrified)\b/i,'Feeling afraid','/dream-emotions/feeling-afraid'],
  [/\b(repeating|again|recurring)\b/i,'Recurring dreams','/dream-themes/recurring-dreams'],
];

async function readingTopics(text){
  const inChinese=pageLocale()==='zh'||isChinese(text);
  const labels=['蛇','水','牙齿','被追赶','坠落','恐惧','反复做同一个梦'];
  const guides=topics.flatMap(([pattern,label,path],index)=>pattern.test(text)?[[pattern,inChinese?labels[index]:label,path]]:[]);
  try{
    const catalog=await loadDictionary();
    const zh=isChinese(text);
    const matches=makeMatcher(catalog)(text);
    if(zh){
      matches.unshift(...new Set(chineseMentions(catalog,text)));
    }
    const links=[...new Set(matches)].map(entry=>[null,inChinese?symbolNames[entry.slug]||entry.title:entry.title+' dreams',dictionaryPath+'/'+entry.slug,entry.question]);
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
  for(const label of ['Preview your next reading for free','Save dreams to your private journal','Revisit your saved readings']){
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

export async function connectEditor({id, state, go, query, url, app, previewRequest}) {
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
  if(consent && state.mode==='production' && state.account && exhausted && !journalId && !tab.get('request')){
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
  const draft = entry?.description ?? tab.get('draft');
  if (draft !== null) field.value = draft;
  field.setAttribute('aria-describedby', 'hint status');
  const sampleOnly = state.mode === 'preview' && !state.services.ai && !tab.get('request');
  const footer = select('.notice small');
  const disclosure = Array.from(footer?.childNodes || []).find(node => node.nodeType === 3 && node.textContent.trim());
  if (disclosure && state.mode!=='production') disclosure.textContent = state.mode === 'local'
    ? 'Local integration stores sample dreams in the test database. Use fictional text only. '
    : 'This preview sends submitted text to the configured AI provider. Use fictional text only. ';
  if (sampleOnly && disclosure) {
    footer.parentNode.firstChild.textContent = translate('AI readings are offline. Explore the train dream instead.');
    disclosure.textContent = translate('Your text stays in this tab. The example uses no credits. ');
  }
  const liveHome=select('.home-hero');
  const mapChoice=liveHome && !entry && select('#share-on-map');
  if(mapChoice && state.services.map){
    mapChoice.closest('label').hidden=false;
    mapChoice.checked=tab.get('draftMapShare')==='yes';
    mapChoice.addEventListener('change',()=>{
      if(mapChoice.checked)tab.put('draftMapShare','yes');
      else tab.drop('draftMapShare');
    });
  }
  if(liveHome && state.account){
    if(state.allowance.unlimited && !entry)select('.notice').textContent=translate('Unlimited dream readings with your membership.');
  }
  if (!liveHome && state.allowance.unlimited && !sampleOnly && select('.notice')?.firstChild?.nodeType === 3) {
    select('.notice').firstChild.textContent = translate('Unlimited dream readings with your membership.');
  }
  const hint = select('#hint');
  const count = element('span');
  hint.append(count);
  function update() {
    count.textContent = consent ? field.value.length + ' / ' + state.characterLimit.toLocaleString('en-US')
      : ' · ' + field.value.length + ' / ' + state.characterLimit + ' characters';
    if (consent) count.setAttribute('aria-label',pageLocale()==='zh'?'已输入 '+field.value.length+' / '+state.characterLimit+' 字符':field.value.length+' of '+state.characterLimit+' characters');
    if (!consent && example) example.querySelector('span').textContent = field.value.trim() ? translate('Read an example') : translate('Try an example');
  }
  update();
  field.addEventListener('input', () => {
    if (entry) return;
    if (field.value) tab.put('draft', field.value);
    else tab.drop('draft');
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
    if (!field.value.trim()) return validation('Describe your dream to continue.');
    if (field.value.length > state.characterLimit) {
      return validation(pageLocale()==='zh'?'请把梦境缩短到 '+state.characterLimit+' 字符以内。':'Shorten your description to ' + state.characterLimit + ' characters or fewer.', 'over');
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
    status.textContent = !state.services.ai ? 'AI readings are temporarily unavailable. You can still view the example.' :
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
    if(!checking){
      if(state.services.map && mapChoice?.checked)tab.put('mapShareRequest',requestKey);
      else tab.drop('mapShareRequest');
    }
    field.readOnly = true;
    button.disabled = true;
    if(mapChoice)mapChoice.disabled=true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = '';
    button.setAttribute('aria-live','polite');
    text.textContent = translate('Interpreting…');
    const slow=setTimeout(()=>{status.textContent=translate('Still working on your reading. It will open automatically.');},12000);
    let retry = 'Try again';
    let opening=false;
    try {
      const result = await resolveReading(requestKey,checking ? null : {
          requestKey, preview:Boolean(preview), dream:field.value,
          entryId:entry?.id || (consent ? null : tab.get('draftEntry')),
          ...(authorized ? {consent:true,consentAccount:state.account?.id ?? null,keepReading:authorized.keepReading} : {}),
        });
      if (result.status === 'ready') {
        if(tab.get('mapShareRequest')===requestKey && state.services.map){
          tab.put('mapShareReading.'+result.id,'yes');
          tab.drop('draftMapShare');
        }
        tab.drop('mapShareRequest');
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
        const cause=result.reason==='report_incomplete' ? 'We couldn’t put the full report together.'
          : result.reason==='timed_out' ? 'Your reading took too long to finish.' : 'AI readings are temporarily unavailable.';
        status.textContent = pageLocale()==='zh'
          ? translate(cause)+' 输入的梦境仍在这里。'+(result.locked?'已有预览仍可回看。':'本次未消耗解梦额度。')+'请稍后重试。'
          : cause + ' Your description is still here. ' + (result.locked ? 'Your preview is still available.' : 'No reading was used.') + ' Try again later.';
      } else {
        retry = 'Check status';
        status.textContent = translate('Your reading hasn’t arrived yet. Check again without resubmitting your dream.');
      }
    } catch (error) {
      if (error.code === 'network') retry = 'Check status';
      else tab.drop('request');
      if(error.code==='sign_in_required'){
        if(liveHome && !entry && state.mode==='production'){
          retry='Interpret dream';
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
        if (error.code === 'result_unavailable') retry = 'Try again';
        validation(error.message);
      }
    } finally {
      clearTimeout(slow);
      // location.assign returns before the new page loads. Do not unlock
      // the composer or offer a second submission during that interval.
      if(!opening){
        field.readOnly = Boolean(entry) || Boolean(tab.get('request'));
        button.disabled = false;
        if(mapChoice)mapChoice.disabled=Boolean(tab.get('request'));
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
    main.querySelector('h1').textContent = pageLocale()==='zh'?'梦见在火车站等车':'A train station dream';
    main.querySelector('.lead').textContent = pageLocale()==='zh'?'这是火车站梦境的示例解读，没有使用你的草稿内容。':'Sample reading for the train dream. It uses no text from your draft.';
    main.querySelector('[data-target=save-signin]')?.remove();
    return;
  }
  if (id === 'unavailable') return;
  if(id==='result'&&['first','preview'].includes(query.get('show'))){
    const prefix=query.get('show');
    const target=tab.get(prefix+'Reading');
    if(target){tab.put('result',target);tab.put('resultUntil',tab.get(prefix+'Until'));history.replaceState({},'',url('result'));}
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
  const nextIsMap=state.services.map && wantsMap(token);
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
  const zh=pageLocale()==='zh'||(deep && isChinese(result.result.summary));
  const t=(cn,en)=>zh?cn:en;
  const full=state.mode==='production'&&state.account;
  if(deep)renderDeepReading(main,result.result,result.savedId,full||result.originalDream?result:null,url);
  else {
    main.querySelector('.lead').textContent = state.mode === 'local'
      ? t('示例解读，供你回顾和思考。','Sample interpretation for personal reflection.')
      : t('这份解读由 AI 生成，供你回顾和思考。','AI-generated interpretation for personal reflection.');
    const eyebrow = main.querySelector('.eyebrow');
    if (eyebrow) eyebrow.textContent = t('私人解读','Private reading');
    const keys = new Map([
      ['Possible themes','summary'], ['Details from your dream','details'], ['Key symbols','symbols'],
      ['Scenes and possible meanings','scenes'], ['How it felt','emotion'],
    ]);
    for (const heading of main.querySelectorAll('h2')) {
      const key = [...keys].find(([name])=>name===heading.textContent||translate(name)===heading.textContent)?.[1];
      if (key) heading.nextElementSibling.textContent = result.result[key];
    }
    main.querySelector('blockquote').replaceChildren(element('small', t('联系现实生活','A reflection for daily life')),
      document.createTextNode(result.result.questions));
    if (state.mode==='production') {
      main.querySelector('.lead').textContent=result.savedId?t('已保存到私人日记。此解读根据当时提交的梦境原文生成。','Saved in your private journal. This AI reading reflects the original dream text.'):
        t('这份临时解读保留 24 小时。保存到私人日记后可随时回看。','Available for 24 hours. Save it to your private journal to keep it until you delete it.');
      if(full && (result.originalDream||result.result.details)){
        for(const h of main.querySelectorAll('h2'))if(h.textContent===translate('Details from your dream')){h.nextElementSibling?.remove();h.remove();}
        main.querySelector('.lead').after(originalCard(result,{url}));
      }
      const related=element('nav',undefined,'reading-topics');
      related.setAttribute('aria-label',t('相关梦境词条','Related dream meanings'));
      readingTopics(result.originalDream||result.result.details).then(items=>{
        related.prepend(...items.map(([,label,href])=>link(href,label)));
      });
      const guide=element('a',t('如何解读自己的梦','How to interpret your dreams'));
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
    intro.textContent=t('已保存至私人日记。','Saved in your private journal.');
    const action=main.querySelector('.save-reading');
    if(action)action.replaceWith(link(url('entry',{entry:id}),t('查看日记','View journal entry'),'button'));
  }
  if(full){
    main.classList.add('full-reading');
    while(intro.nextSibling)content.append(intro.nextSibling);
    layout.append(content);
    main.append(layout);
    const notes=element('section');
    (content.querySelector('.report-body')||content.querySelector('blockquote')).after(notes);
    attachReflections(notes,result.savedId,token,markSaved,zh);
    const footer=content.querySelector(':scope > .row');
    if(footer&&result.savedId&&id==='saved') {
      footer.replaceChildren(link(url('entry',{entry:result.savedId}),t('查看日记','View journal entry'),'button'),
        link('/#interpret',t('解读另一个梦','Interpret another dream')));
    }
    if(state.services.map){
      sharing=readingSharing(result,async()=>{
        const entry=await api('interpretations/'+resource(token)+'/save','POST',{});
        tab.drop('resultUntil');
        markSaved(entry.id);
        return entry;
      },state.account.id);
      if(nextIsMap)content.prepend(sharing.panel);
      else notes.after(sharing.panel);
    }
  }
  if(!state.account && nextIsMap){
    const prompt=element('div',null,'reading-sharing');
    const signIn=link(url('signin',{next:'share'}),t('登录后确认分享到梦境地图','Sign in to confirm sharing on Dream Map'));
    signIn.addEventListener('click',()=>tab.put('journalSave',token));
    prompt.append(element('span',t('尚未公开','Private')),signIn);
    intro.after(prompt);
  }
  if (state.services.art && state.account) {
    const area=element('section',null,'dream-art result-art');
    area.id='dream-art';
    if(full){
      layout.classList.add('with-art');
      layout.prepend(area);
    }else intro.after(area);
    const create=element('button',t('生成梦境画作','Create dream art'),'button gold');
    create.type='button';
    const status=element('p',state.imageAllowance?.tier==='free'?t('首张免费，画作会和本次解读一起存入私人日记。','Your first image is free. We’ll save it with this reading in your private journal.'):t('使用一次生图额度，画作和解读将存入私人日记。','Uses one image credit and saves the artwork with this reading in your private journal.'),'art-status');
    status.setAttribute('role','status');
    const provider=state.imageAllowance?.tier==='member'?'fal.ai':'Cloudflare Workers AI';
    const info=element('small',t('生成画作会将梦境描述发送给 '+provider+'。','Creating art sends a description of your dream to '+provider+'. '));
    info.append(link('/privacy-policy',t('隐私政策','Privacy Policy')));
    const heading=element('h2',t('梦境画作','Dream art'));
    const artwork=element('div',null,'reading-art-cover');
    artwork.setAttribute('aria-hidden','true');
    area.append(artwork,heading,create,status,info);
    const storage='illustrate-'+token;
    async function show(job,temporary=false) {
      if(job.status==='processing'){
        area.replaceChildren(artwork,heading,status);
        status.textContent=t('正在创作梦境画作…','Creating your dream artwork…');
        setTimeout(async()=>{
          try{await show(temporary?(await api('interpretations/'+resource(token))).temporaryArt:await api('art/'+resource(job.id)),temporary);}
          catch{status.textContent=translate('Refresh to check your illustration.');area.append(link(location.href,translate('Refresh')));}
        },2200);return;
      }
      tab.drop(storage);
      if(job.status!=='ready'){
        status.textContent=translate('Your illustration was not saved. No image credit was used.');
        create.disabled=false;
        area.replaceChildren(artwork,heading,status,create,info);return;
      }
      const img=element('img');
      img.src='/api/art/'+resource(job.id)+'/image'+(temporary?'?reading='+resource(token):'');img.alt=translate('AI illustration of your dream');
      const actions=element('div',null,'row');
      if(temporary){
        for(const intent of ['save','share']){
          const a=link(url('signin',{next:intent}),state.account?(intent==='save'?translate('Save privately'):translate('Share')):(intent==='save'?translate('Sign in to save privately'):translate('Sign in to share')),intent==='save'?'button gold':'button');
          a.addEventListener('click',()=>tab.put('journalSave',token));
          actions.append(a);
        }
        status.textContent=translate('This image expires with your reading. Save it privately or preview what you’d like to share.');
        area.replaceChildren(img,status,actions);
      }else{
        const share=element('button',translate('Share artwork'),'button gold');
        share.type='button';
        share.addEventListener('click',async()=>{
          if(share.disabled)return;
          share.disabled=true;
          try{await showSharing(job.id,share,sharing?.update);}
          catch(error){note(area,error.message,'bad');}
          finally{share.disabled=false;}
        });
        actions.append(share,link(img.src+'?download=1',translate('Download artwork')));
        area.replaceChildren(img,actions);
        api('gallery/mine?art='+resource(job.id)).then(({items})=>{
          if(items.some(i=>i.id===job.id&&i.post))share.textContent=translate('Manage sharing');
        }).catch(()=>{});
      }
      if(state.services.stripe&&state.allowance.limit===1){
        const more=element('button',translate('Create another image'),'button');
        more.type='button';
        more.addEventListener('click',()=>{more.remove();const offer=readingOffer({state,url,go},token,true);layout.after(offer);offer.scrollIntoView({block:'nearest'});});
        actions.append(more);
      }else if(state.account&&state.imageAllowance?.tier==='member'&&state.imageAllowance.remaining){
        const next=element('button',temporary?translate('Save & create another image'):translate('Create another image'),'button');
        next.type='button';
        next.addEventListener('click',async()=>{
          if(next.disabled)return;
          next.disabled=true;
          try{
            const id=result.savedId||(await api('interpretations/'+resource(token)+'/save','POST',{})).id;
            location.assign(translatedPath('/dream-art?tab=create&entry='+resource(id)));
          }catch(error){note(area,error.message,'bad');next.disabled=false;}
        });
        actions.append(next);
      }
    }
    async function generate(){
      if(create.disabled)return;

      create.disabled=true;status.textContent=t('正在准备画作…','Preparing your illustration…');
      try{
        const requestKey=tab.get(storage)||crypto.randomUUID();
        tab.put(storage,requestKey);
        const saved=await api('interpretations/'+resource(token)+'/save','POST',{});
        if(tab.get('result')===token)tab.drop('resultUntil');
        markSaved(saved.id);
        if(saved.description!==result.result.details)throw Error('This entry has changed. Open your journal to illustrate the current version.');
        const job=await api('art','POST',{entryId:saved.id,version:saved.updatedAt,style:'auto',consent:true,tier:state.imageAllowance.tier,requestKey});
        await show(job);
      }catch(error){
        status.textContent=error.message;
        create.disabled=false;
        if(error.code!=='network')tab.drop(storage);
      }
    }
    create.addEventListener('click',generate);
    if(result.temporaryArt&&result.temporaryArt.status!=='failed')await show(result.temporaryArt,true);
    if(result.savedId){
      const data=await api('art?entry='+resource(result.savedId));
      const existing=data.items.find(a=>a.status==='processing'||a.status==='ready');
      if(existing)await show(existing);
    }
    if(create.isConnected && state.account && !state.imageAllowance?.remaining){
      if(state.services.stripe&&state.imageAllowance?.tier==='free'){
        const more=element('button',t('查看图片套餐','View image plans'),'button');
        more.type='button';
        more.addEventListener('click',()=>{
          more.remove();const offer=readingOffer({state,url,go},token,true);
          layout.after(offer);offer.scrollIntoView({block:'nearest'});
        });
        area.replaceChildren(artwork,heading,element('p',t('免费生图额度已用完。','You’ve used your free image.')),more);
      }
      else area.replaceChildren(element('p',t('本月的生图额度已用完。','No image credits remaining this month.')),link('/account?view=billing',translate('Open billing')));
    }

  }
  if(location.hash==='#dream-art')main.querySelector('#dream-art')?.scrollIntoView({block:'center'});
  const save = select('[data-target=save-signin], [data-target=saved]');
  if (save && state.mode==='production') {
    if(state.allowance.limit===1&&!state.allowance.remaining){
      const again=link(translatedPath('/#interpret'),t('解读另一个梦','Interpret another dream'));
      save.parentElement.querySelector('[data-target=home]')?.replaceWith(again);
    }
    if (result.savedId) {
      save.textContent=t('查看日记','View journal entry');
      save.href=url('entry',{entry:result.savedId});
      return;
    }
    if (!state.account) {
      save.textContent=t('登录后保存到私人日记','Sign in to save to my journal');
      save.href=url('signin',{next:'save'});
      save.addEventListener('click',()=>tab.put('journalSave',token));
      return;
    }
    if (query.get('save')==='retry') note(main,translate('We couldn’t save this reading. Please try again.'),'bad');
    const action=element('button',t('保存至私人日记','Save to my journal'),'button save-reading');
    save.replaceWith(action);
    action.addEventListener('click',async()=>{
      if (action.disabled) return;
      action.disabled=true;
      action.textContent=t('保存中…','Saving…');
      try {
        const entry=await api('interpretations/'+resource(token)+'/save','POST',{});
        tab.drop('resultUntil');
        markSaved(entry.id);
      } catch (error) {
        action.disabled=false;
        action.textContent=t('保存至私人日记','Save to my journal');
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
