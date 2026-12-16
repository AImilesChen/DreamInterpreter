import {element, note, select, link} from './dom.js';
import {previewReading,readingOffer} from './reading-offer.js';
import {api, resource, tab} from './integration-api.js';

const topics=[
  [/\b(snakes?|serpents?)\b/i,'Snake dreams','/dream-dictionary/snake'],
  [/\b(water|rain|lake|river|ocean|sea|waves?|flood\w*|swim\w*)\b/i,'Water dreams','/dream-dictionary/water'],
  [/\b(teeth|tooth|dentist)\b/i,'Teeth dreams','/dream-dictionary/teeth'],
  [/\b(chased|chasing|pursued|running away)\b/i,'Being chased','/dream-scenarios/being-chased'],
  [/\b(fall|fell|falling)\b/i,'Falling','/dream-scenarios/falling'],
  [/\b(afraid|scared|fear|terrified)\b/i,'Feeling afraid','/dream-emotions/feeling-afraid'],
  [/\b(repeating|again|recurring)\b/i,'Recurring dreams','/dream-themes/recurring-dreams'],
];

export async function connectEditor({id, state, go, query, url}) {
  const field = select('#dream');
  if (!field) return;
  const form = field.form;
  const status = select('#status');
  const button = form.querySelector('[type=submit]');
  const example = select('#example');
  const dialog = form.querySelector('dialog');
  const consent = select('#deepseek-consent');
  const journalId=consent && query.get('journal');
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
    const back=element('a','Back to this dream');
    back.href=url('entry',{entry:entry.id});
    example.replaceWith(back);
    select('.notice').textContent='Your reading will be saved to this journal entry. One interpretation is used when it is ready.';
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
    footer.parentNode.firstChild.textContent = 'AI readings are offline. Explore the train dream instead.';
    disclosure.textContent = 'Your text stays in this tab. The example uses no credits. ';
  }
  if (state.allowance.limit > 1 && !sampleOnly && select('.notice')?.firstChild?.nodeType === 3) {
    select('.notice').firstChild.textContent = state.allowance.remaining + ' interpretations remaining this month.';
  }
  const hint = select('#hint');
  const count = element('span');
  hint.append(count);
  function update() {
    count.textContent = (consent ? '' : ' · ') + field.value.length + ' / ' + state.characterLimit + ' characters';
    if (!consent) example.querySelector('span').textContent = field.value.trim() ? 'Read an example' : 'Try an example';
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
  example.addEventListener('click', () => {
    if (consent) return go('result',{example:'train'});
    if (field.value.trim()) return dialog.showModal();
    field.value = dialog.querySelector('p').textContent;
    field.dispatchEvent(new Event('input'));
    field.focus();
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => example.focus());

  const focus = () => {if (location.hash === '#interpret') field.focus({preventScroll: true});};
  focus();
  window.addEventListener('hashchange', focus);
  if (['paywall','exhausted'].includes(id)) {
    field.readOnly = true;
    if (id === 'exhausted' && state.allowance.resetsAt) {
      select('.hero .panel p').textContent = 'Your next 30 interpretations are available on ' +
        new Date(state.allowance.resetsAt).toLocaleDateString('en-US', {dateStyle: 'long'}) + '.';
    }
    return;
  }

  const text = button.lastChild;
  if(consent && state.services.stripe && !state.account && !state.allowance.remaining && !tab.get('request')){
    const links=element('div',null,'row');
    links.append(link(url('signin',{next:'interpret'}),'Sign in for another reading','button gold'));
    if(tab.get('result')&&Number(tab.get('resultUntil'))>Date.now())links.append(link(url('result'),'View my reading'));
    form.replaceChildren(element('h2','Your first reading is complete'),element('p','Sign in to preview another dream. Membership unlocks the full interpretation.'),links);
    select('.notice').textContent='Sign-in is free. No charge until you confirm a subscription on Stripe.';
    return;
  }
  const preview=state.previewAvailable&&!entry;
  if(preview){
    select('.notice').textContent='Your first reading was free. Preview your next dream here. Membership unlocks the rest.';
    text.textContent='Preview my reading';
    if(tab.get('result')&&Number(tab.get('resultUntil'))>Date.now())select('.notice').append(' ',link(url('result'),'View my first reading'));
  }
  if (consent && (!state.services.ai || (!preview && !state.allowance.remaining && !tab.get('request')))) {
    button.disabled = true;
    field.readOnly = true;
    consent.closest('label').remove();
    status.textContent = !state.services.ai ? 'AI readings are temporarily unavailable. You can still view the example.' :
      state.allowance.limit>1?'Your monthly readings have been used. ':
      state.previewId?'Your preview is ready. ':'Your free reading has been used. You can still explore the dictionary. ';
    if (!state.previewId && tab.get('result') && Number(tab.get('resultUntil'))>Date.now()) {
      const link=element('a','View your reading');
      link.href='/dream-interpretation?view=result';
      status.append(link);
    }
    const notice=select('.notice');
    notice.textContent='The example and dictionary are always free.';
    if(state.previewId) {
      const reopen=link(url('result'),'Open your preview');
      reopen.addEventListener('click',()=>tab.put('result',state.previewId));
      notice.append(' ',reopen);
    }
    if(state.services.stripe && state.allowance.limit===1) {
      const plans=element('a','See membership options');plans.href=url('plans');notice.append(' ',plans);
    }
    if (state.account) {
      const journal=element('a','Open my journal');
      journal.href=url('journal');
      notice.append(' ',journal);
    }
    return;
  }
  if (state.mode==='production' && !state.services.ai) {
    const panel=element('section',undefined,'local-reading');
    panel.tabIndex=-1;
    panel.hidden=true;
    form.after(panel);
    field.addEventListener('input',()=>{panel.hidden=true;});
    const sample=element('a','Read the train dream example');
    sample.href='/dream-interpretation?view=result&example=train';
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if (!field.value.trim()) {status.textContent='Add a few details or try the example.';field.focus();return;}
      const train=field.value.trim()===dialog.querySelector('p').textContent.trim();
      if (train) return go('result',{example:'train'});
      const matches=topics.filter(([pattern])=>pattern.test(field.value));
      panel.replaceChildren(element('h2',matches.length?'Related dream meanings':'Reflect on the scene'),
        element('p',matches.length?'Which detail felt most important when you woke up?':'No exact topic matched. What changed in the scene, and how did that change make you feel?'));
      for (const [,label,href] of matches) {
        const link=element('a',label);link.href=href;panel.append(link);
      }
      const guide=element('a','How to interpret your dream');guide.href='/dream-guides/how-to-interpret-dreams';
      panel.append(guide,sample);
      panel.hidden=false;
      panel.focus();
    });
    return;
  }
  if (sampleOnly) {
    text.textContent = 'View sample reading';
    form.addEventListener('submit', event => {
      event.preventDefault();
      go('result', {example: 'train'});
    });
    return;
  }
  const validation = (message, type = 'error') => {
    status.textContent = message;
    form.classList.add(type);
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  };
  if (tab.get('request')) {
    if (consent) consent.required=false;
    text.textContent = 'Check status';
    status.textContent = 'Your interpretation may still be processing. Check its status before trying again.';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const checking = tab.get('request');
    if (!checking && !field.value.trim()) return validation('Describe your dream to continue.');
    if (!checking && field.value.length > state.characterLimit) {
      return validation('Shorten your description to ' + state.characterLimit + ' characters or fewer.', 'over');
    }
    const requestKey = checking || crypto.randomUUID();
    tab.put('request', requestKey);
    field.readOnly = true;
    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = text.textContent = checking ? 'Checking status…' : 'Interpreting your dream…';
    let retry = preview?'Preview my reading':'Interpret my dream';
    try {
      const result = checking
        ? await api('interpretations/by-key/' + resource(requestKey))
        : await api('interpretations', 'POST', {requestKey, preview:Boolean(preview), dream: field.value, entryId: entry?.id || (consent ? null : tab.get('draftEntry')),consent:consent?.checked});
      if (result.status === 'ready') {
        if(result.locked&&tab.get('result')&&Number(tab.get('resultUntil'))>Date.now()){
          tab.put('firstReading',tab.get('result'));tab.put('firstUntil',tab.get('resultUntil'));
        }
        if(result.locked){tab.put('previewReading',result.id);tab.put('previewUntil',String(result.expiresAt));}
        tab.put('result', result.id);
        if (result.expiresAt) tab.put('resultUntil', String(result.expiresAt));
        else tab.drop('resultUntil');
        for (const name of ['request','draftEntry','journalSave']) tab.drop(name);
        if (!entry) tab.drop('draft');
        if (consent && result.savedId) go('saved',{reading:result.id});
        else go('result');
      } else if (result.status === 'failed') {
        tab.drop('request');
        retry = 'Try again';
        validation("We couldn't complete your interpretation. Your description is still here. No interpretation was used.");
      } else {
        retry = 'Check status';
        status.textContent = 'Your interpretation is still processing.';
      }
    } catch (error) {
      if (error.code === 'network') retry = 'Check status';
      else tab.drop('request');
      if (error.code === 'free_used' && consent) status.textContent='Your free interpretation has been used. You can still explore the dictionary.';
      else if (error.code === 'free_used') go('paywall');
      else if (error.code === 'allowance_exhausted' && consent) status.textContent='Your monthly readings have been used.';
      else if (error.code === 'allowance_exhausted') go('exhausted');
      else {
        if (error.code === 'result_unavailable') retry = 'Try again';
        validation(error.message);
      }
    } finally {
      if (consent) consent.required=!tab.get('request');
      text.textContent = retry;
      field.readOnly = Boolean(entry);
      button.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
}

export async function connectResult({id, state, go, url, query}) {
  if (id === 'result' && query.get('example') === 'train' && state.mode !== 'local') {
    const main = select('main');
    main.querySelector('h1').textContent = 'A train station dream';
    main.querySelector('.lead').textContent = 'Sample reading for the train dream. It uses no text from your draft.';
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
    if (error.status === 404) return go('unavailable', {}, true);
    throw error;
  }
  if (!result.result || result.status !== 'ready') return go('unavailable', {}, true);
  if (id==='saved' && state.mode==='production' && !result.savedId) return go('unavailable',{},true);
  const main = select('main');
  if(result.locked){
    await previewReading(main,{state,url,go},token,result.result);
    if(query.get('checkout')==='retry')note(main,'Checkout could not open. Please try again.','bad');
    if(Number(tab.get('firstUntil'))>Date.now())main.append(' · ',link(url('result',{show:'first'}),'View my first reading'));
    return;
  }
  if(tab.get('previewReading')!==token&&Number(tab.get('previewUntil'))>Date.now())main.append(link(url('result',{show:'preview'}),'View my second reading','back'));
  main.querySelector('.lead').textContent = state.mode === 'local'
    ? 'Sample interpretation for personal reflection.'
    : 'AI-generated interpretation for personal reflection.';
  const eyebrow = main.querySelector('.eyebrow');
  if (eyebrow) eyebrow.textContent = 'Private reading';
  const keys = new Map([
    ['Possible themes','summary'], ['Details from your dream','details'], ['Key symbols','symbols'],
    ['Scenes and possible meanings','scenes'], ['How it felt','emotion'],
  ]);
  for (const heading of main.querySelectorAll('h2')) {
    const key = keys.get(heading.textContent);
    if (key) heading.nextElementSibling.textContent = result.result[key];
  }
  main.querySelector('blockquote').replaceChildren(element('small', 'Questions to reflect on'),
    document.createTextNode(result.result.questions));
  if (state.mode==='production') {
    main.querySelector('.lead').textContent=result.savedId?'Saved in your private journal. This AI reading reflects the original dream text.':
      'Available in this tab for 24 hours. Save it to your private journal to keep it until you delete it.';
    if (result.savedId && result.originalDream) {
      const original=element('details',undefined,'original-dream');
      original.append(element('summary','Read the original dream'),element('p',result.originalDream));
      main.querySelector('.lead').after(original);
    }
    const related=element('nav',undefined,'reading-topics');
    related.setAttribute('aria-label','Related dream meanings');
    for (const [pattern,label,href] of topics) {
      if (!pattern.test(result.result.details)) continue;
      const link=element('a',label);
      link.href=href;
      related.append(link);
    }
    const guide=element('a','How to interpret your dreams');
    guide.href='/dream-guides/how-to-interpret-dreams';
    related.append(guide);
    main.querySelector('blockquote').after(related);
  }
  const journalLink = select('[data-target=entry]');
  if (journalLink && result.savedId) journalLink.href = url('entry', {entry: result.savedId});
  if (state.services.art) {
    const area=element('section',null,'dream-art result-art');
    main.querySelector('.lead').after(area);
    const create=element('button','Create dream art','button gold');
    create.type='button';
    const status=element('p','The illustration stays private. Creating it saves this dream and reading in your journal and uses one image credit.','art-status');
    status.setAttribute('role','status');
    const provider=state.imageAllowance?.tier==='member'?'fal.ai':'Cloudflare Workers AI';
    const info=element('small','By choosing Create dream art, you agree to send a description based on this dream to '+provider+'. ');
    info.append(link('/privacy-policy','Privacy Policy'));
    area.append(create,status,info);
    const storage='illustrate-'+token;
    async function show(job,temporary=false) {
      if(job.status==='processing'){
        area.replaceChildren(status);
        status.textContent='Creating your dream artwork…';
        setTimeout(async()=>{
          try{await show(temporary?(await api('interpretations/'+resource(token))).temporaryArt:await api('art/'+resource(job.id)),temporary);}
          catch{status.textContent='Refresh to check your illustration.';area.append(link(location.href,'Refresh'));}
        },2200);return;
      }
      tab.drop(storage);
      if(job.status!=='ready'){
        status.textContent='Your illustration was not saved. No image credit was used.';
        create.disabled=false;
        area.replaceChildren(status,create,info);return;
      }
      const img=element('img');
      img.src='/api/art/'+resource(job.id)+'/image'+(temporary?'?reading='+resource(token):'');img.alt='AI illustration of your dream';
      const actions=element('div',null,'row');
      if(temporary){
        for(const intent of ['save','share']){
          const a=link(url('signin',{next:intent}),state.account?(intent==='save'?'Save privately':'Share'):(intent==='save'?'Sign in to save privately':'Sign in to share'),intent==='save'?'button gold':'button');
          a.addEventListener('click',()=>tab.put('journalSave',token));
          actions.append(a);
        }
        status.textContent='This image expires with your reading. Save it privately or preview what you’d like to share.';
        area.replaceChildren(img,status,actions);
      }else{
        actions.append(link(img.src+'?download=1','Download artwork'),link('/dream-art?tab=mine&art='+resource(job.id),'Sharing settings'));
        area.replaceChildren(img,actions);
      }
      if(state.services.stripe&&state.allowance.limit===1){
        const more=element('button','Create another image','button');
        more.type='button';
        more.addEventListener('click',()=>{more.remove();const offer=readingOffer({state,url,go},token,true);area.after(offer);offer.scrollIntoView({block:'nearest'});});
        actions.append(more);
      }else if(state.account&&state.imageAllowance?.tier==='member'&&state.imageAllowance.remaining){
        const next=element('button',temporary?'Save & create another image':'Create another image','button');
        next.type='button';
        next.addEventListener('click',async()=>{
          if(next.disabled)return;
          next.disabled=true;
          try{
            const id=result.savedId||(await api('interpretations/'+resource(token)+'/save','POST',{})).id;
            location.assign('/dream-art?tab=create&entry='+resource(id));
          }catch(error){note(area,error.message,'bad');next.disabled=false;}
        });
        actions.append(next);
      }
    }
    async function generate(){
      if(create.disabled)return;

      create.disabled=true;status.textContent='Preparing your illustration…';
      try{
        const requestKey=tab.get(storage)||crypto.randomUUID();
        tab.put(storage,requestKey);
        if(!state.account){
          const job=await api('art','POST',{readingId:token,style:'auto',consent:true,tier:'free',requestKey});
          await show(job,true);return;
        }
        const saved=await api('interpretations/'+resource(token)+'/save','POST',{});
        tab.drop('resultUntil');
        if(saved.description!==result.result.details)throw Error('This entry has changed. Open your journal to illustrate the current version.');
        const job=await api('art','POST',{entryId:saved.id,version:saved.updatedAt,style:'auto',consent:true,tier:state.imageAllowance.tier,requestKey});
        if(!result.savedId)return go('saved',{reading:token},true);
        await show(job);
      }catch(error){
        status.textContent=error.message;
        create.disabled=false;
        if(error.code!=='network')tab.drop(storage);
      }
    }
    create.addEventListener('click',generate);
    if(!state.account)status.textContent='Your first image is free. No sign-in needed. It stays private and expires with this reading unless you save it.';
    if(result.temporaryArt&&result.temporaryArt.status!=='failed')await show(result.temporaryArt,true);
    if(result.savedId){
      const data=await api('art?entry='+resource(result.savedId));
      const existing=data.items.find(a=>a.status==='processing'||a.status==='ready');
      if(existing)await show(existing);
    }
    if(create.isConnected && state.account && !state.imageAllowance?.remaining){
      if(state.services.stripe&&state.imageAllowance?.tier==='free')area.replaceWith(readingOffer({state,url,go},token,true));
      else area.replaceChildren(element('p','No image credits remaining this month.'),link('/account?view=billing','Open billing'));
    }

  }
  const save = select('[data-target=save-signin], [data-target=saved]');
  if (save && state.mode==='production') {
    if(state.services.stripe&&state.allowance.limit===1&&!state.allowance.remaining){
      const again=link(state.account?'/#interpret':url('signin',{next:'interpret'}),state.account?'Interpret another dream':'Sign in for another reading');
      save.parentElement.querySelector('[data-target=home]')?.replaceWith(again);
    }
    if (result.savedId) {
      save.textContent='View journal entry';
      save.href=url('entry',{entry:result.savedId});
      return;
    }
    if (!state.account) {
      save.textContent='Sign in to save';
      save.href=url('signin',{next:'save'});
      save.addEventListener('click',()=>tab.put('journalSave',token));
      return;
    }
    if (query.get('save')==='retry') note(main,'We couldn’t save this reading. Please try again.','bad');
    const action=element('button','Save to my journal','button gold');
    save.replaceWith(action);
    action.addEventListener('click',async()=>{
      if (action.disabled) return;
      action.disabled=true;
      action.textContent='Saving…';
      try {
        await api('interpretations/'+resource(token)+'/save','POST',{});
        tab.drop('resultUntil');
        go('saved',{reading:token},true);
      } catch (error) {
        action.disabled=false;
        action.textContent='Save to my journal';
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
