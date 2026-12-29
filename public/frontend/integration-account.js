import {journalDate,forms} from './local-forms.js';
import {uiLabel} from './ui-label.js';
import {translate} from './zh.js';
import {element, entryTitle, formatDate, link, note, select} from './dom.js';
import {attachReflections} from './reflections.js';
import {api, resource, tab, startGoogle} from './integration-api.js';
import {openCheckout,takePlan} from './stripe-billing.js';
import {sharingButton} from './gallery.js';
import {connectArt} from './integration-art.js';
import {showJournal,journalDetail,feelingPicker} from './journal.js';
import {showAccount} from './account-dashboard.js';
import {formatLocale,pageLocale,translatedPath} from './locale.js';

function submit(form, action) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const control = form.querySelector('button[type=submit]');
    if (control.disabled) return;
    control.disabled = true;
    try {await action();}
    catch (error) {note(form, error.message, 'bad');}
    finally {control.disabled = false;}
  });
}

export async function connectGoogle({state,go,query,url}) {
  const main=select('main');
  const outcome=query.get('google');
  if (outcome) history.replaceState({},'',location.pathname);
  const pending=tab.get('journalSave');
  const intent=outcome?tab.get('afterLogin'):query.get('next');
  const action=['reflect','illustrate'].includes(intent)?intent:null;
  const returning=(action||['reading','checkout'].includes(intent))&&tab.get('returnReading')&&tab.get('returnReading')===tab.get('result');
  const checkout=returning&&intent==='checkout'?tab.get('offerCheckout'):null;
  const artTab=state.services.art && ['create','mine','review'].includes(intent)?intent:null;
  const billingNext=state.services.stripe && ['monthly','annual','billing'].includes(intent)?intent:null;
  const openJournal=query.get('next')==='journal' || (outcome==='success' && tab.get('afterLogin')==='journal');
  const saving=['save','share'].includes(intent) && pending && pending===tab.get('result');
  if (outcome) tab.drop('afterLogin');
  if (intent==='interpret' && outcome==='cancelled' && tab.get('draft')) {
    return location.replace(translatedPath('/#interpret'));
  }
  if (state.account) {
    if(intent==='interpret')return location.replace(translatedPath('/#interpret'));
    if(returning){
      const token=tab.get('returnReading');
      tab.drop('returnReading');tab.drop('offerCheckout');
      if(action)return go('result',{action},true);
      if(state.allowance.limit===1&&['monthly','annual'].includes(checkout)&&outcome==='success'&&state.services.stripe){
        if(checkout==='annual' && !state.plans.annual.trialDays)return go('result',{},true);
        try{return await openCheckout(state,checkout,go,token);}
        catch{ return go('result',{checkout:'retry'},true); }
      }
      return go('result',{},true);
    }
    if(artTab)return location.replace(translatedPath('/dream-art?tab='+artTab));
    if (saving) {
      tab.drop('journalSave');
      try {
        const entry=await api('interpretations/'+resource(pending)+'/save','POST',{});
        tab.drop('resultUntil');
        if(intent==='share'&&state.services.map)return go('saved',{reading:pending,share:'1'},true);
        if(intent==='share'){
          const data=await api('art?entry='+resource(entry.id));
          if(data.items[0])return location.replace(translatedPath('/dream-art?tab=mine&share=1&art='+resource(data.items[0].id)));
        }
        return go('saved',{reading:pending},true);
      } catch {return go('result',{save:'retry'},true);}
    }

    if (billingNext && billingNext!=='billing' && outcome==='success'){
      const selected=takePlan(state,billingNext);
      if(state.membership && state.membership.status!=='ended')return go('billing',{},true);
      if(!selected)return go('plans',{checkout:'changed'},true);
      try{return await openCheckout(state,billingNext,go);}
      catch(error){return error.code==='order_pending'?go('billing',{},true):go('plans',{checkout:'retry'},true);}
    }
    if (billingNext) return go(billingNext,{},true);
    if (openJournal) return go('journal',{},true);
    const signout=showAccount(main,state,url);
    signout.addEventListener('click',async()=>{
      signout.disabled=true;
      try {
        await api('auth/signout','POST',{});
        tab.clear();
        if ('BroadcastChannel' in window) {
          const channel=new BroadcastChannel('dream-account');
          channel.postMessage('signout');
          channel.close();
        }
        go('home',{},true);
      } catch {signout.disabled=false;note(main,translate('We could not sign you out. Please try again.'),'bad');}
    });
    return;
  }
  const button=select('#google-login'), status=select('#login-status');
  if(intent==='interpret'){
    main.querySelector('h1').textContent=translate('Sign in for your AI reading');
    main.querySelector('.lead').textContent=translate('Your draft stays in this tab. Sign in to preview your next reading or continue with your membership.');
  }
  if(billingNext && billingNext!=='billing'){
    main.querySelector('h1').textContent=translate('Sign in to continue to Stripe');
    main.querySelector('.lead').textContent=translate(billingNext==='annual'?'Annual membership':'Monthly membership');
  }
  if (saving||returning) {
    main.querySelector('h1').textContent=returning?(checkout?translate('Sign in to continue to Stripe'):translate('Sign in to return to your reading')):intent==='share'?translate('Sign in to preview your share'):translate('Sign in to save');
    main.querySelector('.lead').textContent=returning?(checkout?(pageLocale()==='zh'?'已选择'+(checkout==='annual'?'年付':'月付')+'方案，登录后可在 Stripe 确认付款。':pageLocale()==='pt'?'Você escolheu o plano '+(checkout==='annual'?'anual':'mensal')+'. Entre para confirmar o pagamento na Stripe.':pageLocale()==='fr'?'Vous avez choisi l’abonnement '+(checkout==='annual'?'annuel':'mensuel')+'. Connectez-vous pour confirmer le paiement sur Stripe.':pageLocale()==='ja'?(checkout==='annual'?'年額':'月額')+'プランを選択しました。ログイン後、Stripeでお支払い内容をご確認ください。':pageLocale()==='de'?'Du hast das '+(checkout==='annual'?'Jahresabo':'Monatsabo')+' gewählt. Bestätige die Zahlung nach dem Anmelden bei Stripe.':uiLabel('Your ')+checkout+' plan is selected. Confirm payment on Stripe after sign-in.'):translate('Finish your first reading for free. If you’ve read a dream before, we’ll check your membership.')):
      translate('Your dream, reading and any illustration will be saved privately. Only you can choose to publish them.');
    const back=main.querySelector('.guest-link');
    if(returning && action){
      const zh=pageLocale()==='zh';
      main.querySelector('.lead').textContent=action==='reflect'
        ? (zh?'登录后即可为这个梦添加私人反思。':uiLabel('Sign in to add a private reflection to this dream.'))
        : (zh?'登录后可查看配图或为这个梦生成图片。':uiLabel('Sign in to view or create an image for this dream.'));
    }
    back.href=url('result');
    back.textContent=translate('Back to my reading');
  }
  if (!state.services.google) {
    status.textContent=translate('Google sign-in is temporarily unavailable. You can still explore the dictionary.');
    return;
  }
  const messages=new Map([
    ['cancelled',uiLabel('Sign-in cancelled. You can try again below.')],
    ['expired',uiLabel('This sign-in request expired. Start again below.')],
    ['restart',uiLabel('Your sign-in request is missing or expired. Try again in this browser.')],
    ['exchange',uiLabel('Google couldn’t complete sign-in. Start again below.')],
    ['unavailable',uiLabel('Sign-in is temporarily unavailable. Try again in a moment.')],
    ['success',uiLabel('Your session didn’t start. Allow site cookies and try again.')],
  ]);
  if (outcome) status.textContent=translate(messages.get(outcome))||translate('We couldn’t verify this sign-in. Try again below.');
  button.disabled=false;
  button.addEventListener('click',async()=>{
    if(returning||saving||intent==='interpret')tab.put('afterLogin',intent);
    else if (artTab) tab.put('afterLogin',artTab);
    else if (billingNext) tab.put('afterLogin',billingNext);
    else if (openJournal) tab.put('afterLogin','journal');
    else tab.drop('afterLogin');
    if (!saving) tab.drop('journalSave');
    button.disabled=true;
    status.textContent=translate('Opening Google…');
    try {
      await startGoogle();
    } catch (error) {
      button.disabled=false;
      status.textContent=error.status?error.message:translate('Could not open Google. Please try again.');
    }
  });
}

export function connectAuth({id, state, go, query}) {
  const main = select('main');
  if (id === 'signin' || id === 'save-signin') {
    if (state.account) return go('journal', {}, true);
    const form = main.querySelector('form');
    const email = form.querySelector('input[type=email]');
    email.value = '';
    const info = main.querySelector('.note > div');
    if (info) info.textContent = state.mode === 'local'
      ? uiLabel('Use a fictional email address for local testing.')
      : state.services.email ? uiLabel('Open the sign-in email in this browser within 15 minutes.')
        : uiLabel('Email sign-in is not connected in this preview. You can still explore the dictionary.');
    if (!state.services.email) {
      email.disabled = true;
      form.querySelector('button[type=submit]').disabled = true;
      main.append(link('/dream-dictionary', translate('Explore the dictionary')));
      return;
    }
    submit(form, async () => {
      const receipt = await api('auth/request', 'POST', {email: email.value});
      tab.put('loginIntent', id);
      if (query.has('next')) tab.put('loginNext', query.get('next'));
      if (receipt.localToken) tab.put('login', receipt.localToken);
      go(id === 'signin' ? 'sent' : 'save-sent', query.has('next') ? {next: query.get('next')} : {});
    });
    return true;
  }
  if (id !== 'sent' && id !== 'save-sent') return false;
  const linkToken = new URLSearchParams(location.hash.slice(1)).get('token');
  if (linkToken) history.replaceState({}, '', location.pathname + location.search);
  const localToken = tab.get('login');
  const verify = main.querySelector('.gold');
  main.querySelector('p').textContent = localToken
    ? uiLabel('The local email adapter issued a one-time sign-in link for this browser.')
    : uiLabel('Open your sign-in message in this browser.');
  if (!localToken && !linkToken) {
    verify.hidden = true;
    return true;
  }
  verify.textContent = localToken ? uiLabel('Verify local sign-in') : uiLabel('Verify sign-in');
  verify.addEventListener('click', async event => {
    event.preventDefault();
    if (verify.getAttribute('aria-disabled') === 'true') return;
    verify.setAttribute('aria-disabled', 'true');
    try {
      await api('auth/confirm', 'POST', {token: linkToken || localToken});
      tab.drop('login');
      const loginIntent = tab.get('loginIntent');
      const next = query.get('next') || tab.get('loginNext');
      tab.drop('loginIntent');
      tab.drop('loginNext');
      if ((id === 'save-sent' || loginIntent === 'save-signin') && tab.get('result')) {
        try {
          await api('interpretations/' + resource(tab.get('result')) + '/save', 'POST', {});
          return go('saved');
        } catch {return go('save-failed');}
      }
      go(['monthly','annual'].includes(next) ? next : 'journal');
    } catch (error) {
      note(main, error.message, 'bad');
      verify.removeAttribute('aria-disabled');
    }
  });
  return true;
}

export async function connectJournal({id, state, go, url, query}) {
  const main = select('main');
  if (id === 'delete-account') {
    main.querySelector('[data-target=contact-privacy]')?.addEventListener('click', () => tab.put('privacyRequest', 'delete'));
    return;
  }
  if (id === 'account-privacy') {
    if (!state.membership) {
      main.querySelector('[data-target=billing]')?.closest('.row')?.previousElementSibling?.remove();
      main.querySelector('[data-target=billing]')?.remove();
    }
    const signout = element('button', translate('Sign out'), 'button');
    signout.addEventListener('click', async () => {
      try {
        await api('auth/signout', 'POST', {});
        tab.clear();
        go('home');
      } catch (error) {note(main, error.message, 'bad');}
    });
    main.append(signout);
    return;
  }
  const entryId = query.get('entry');
  if (['journal','journal-empty','journal-none','deleted'].includes(id)) {
    const {entries,preferences} = await api('journal');
    if(preferences&&main.classList.contains('journal-screen')){
      showJournal(main,state,url,entries,preferences);
      if(tab.get('journalDeleted')){
        tab.drop('journalDeleted');
        const message=element('p',translate('Dream deleted.'),'journal-note');
        message.setAttribute('role','status');
        main.prepend(message);
      }
      return;
    }
    if (!entries.length && id === 'journal') return go('journal-empty', {}, true);
    if (entries.length && id === 'journal-empty') return go('journal', {}, true);
    if (id === 'journal-empty' && state.mode === 'production') {
      const next = main.querySelector('.panel [data-target=home]');
      if (state.previewId) {
        main.querySelector('.panel p').textContent = translate('Your preview is available in My account. Unlock the full reading to save it here.');
        next.replaceWith(link(url('signin'), translate('View in My account')));
      } else if (state.allowance.remaining < state.allowance.limit) {
        next.replaceWith(link(url('signin'), translate('View my readings')));
      }
    }
    if (tab.get('journalDeleted')) {
      tab.drop('journalDeleted');
      main.querySelector('h1').after(note(main,translate('Dream deleted.')));
    }
    const list = main.querySelector('#list, .listing');
    if (!list) return;
    const filter = select('#query');
    const sort = select('#sort');
    const empty = select('#empty');
    const withReadings=select('#with-readings');
    const count=select('#journal-count');
    const render = () => {
      const query = filter?.value.toLowerCase().trim() || '';
      const matches = entries.filter(entry => (!withReadings?.checked || entry.interpretations>0) &&
        (entryTitle(entry)+' '+entry.description+' '+entry.date).toLowerCase().includes(query));
      if (sort?.selectedIndex === 1) matches.reverse();
      if (count) count.textContent=matches.length+(pageLocale()==='zh'?' 个梦境':matches.length===1?' dream':' dreams');
      list.replaceChildren();
      for (const entry of matches) {
        const anchor = link(url('entry', {entry: entry.id}), '', 'entry');
        const summary = element('div');
        const date=entry.date?new Date(entry.date+'T00:00:00Z'):new Date(entry.updatedAt);
        const readings=entry.interpretations?' · '+entry.interpretations+(pageLocale()==='zh'?' 次解读':entry.interpretations===1?' reading':' readings'):'';
        summary.append(element('small',(entry.date?'':(pageLocale()==='zh'?'更新于 ':uiLabel('Updated ')))+formatDate.format(date)+readings));
        summary.append(element('h3', entryTitle(entry)), element('p', entry.description.slice(0, 86)+(entry.description.length>86?'…':'')));
        anchor.append(summary);
        list.append(anchor);
      }
      if (empty) empty.hidden = matches.length > 0;
      else if (!matches.length) list.append(link(url('journal-empty'), translate('Open my journal')));
    };
    render();
    filter?.addEventListener('input', render);
    sort?.addEventListener('change', render);
    withReadings?.addEventListener('change',render);
    empty?.querySelector('a')?.addEventListener('click',event=>{
      event.preventDefault();
      filter.value='';
      if(withReadings) withReadings.checked=false;
      render();
      filter.focus();
    });
    return;
  }
  if (!['new','edit-entry','entry','delete-entry'].includes(id)) return;
  let entry;
  if (id !== 'new') {
    if (!entryId) return go('journal', {}, true);
    try {entry = await api('journal/' + resource(entryId));}
    catch (error) {
      if (error.status === 404) return go('journal', {}, true);
      throw error;
    }
  }
  if (id === 'new' || id === 'edit-entry') {
    const form = main.querySelector('form');
    const [title, date, text] = form.querySelectorAll('input,textarea');
    const feeling=state.mode==='production'?feelingPicker(form,entry,(await api('journal/preferences')).moods):null;
    title.value = entry?.title || '';
    journalDate(date,entry?.date);
    text.value = entry?.description || '';
    title.maxLength = 120;
    text.maxLength = state.characterLimit;
    const limit=select('#journal-limit');
    const update=()=>{if (limit) limit.textContent=text.value.length.toLocaleString(formatLocale())+' / '+state.characterLimit.toLocaleString(formatLocale())+' '+forms[pageLocale()].characters;};
    update();
    text.addEventListener('input',update);
    const requestKey=crypto.randomUUID();
    if (entry) form.querySelector('.back').href=url('entry',{entry:entry.id});
    if (entry?.interpretations) main.querySelector('.journal-note')?.append(translate(' Editing keeps the original text in earlier readings.'));
    submit(form, async () => {
      const payload = {title:title.value,date:date.value,description:text.value,mood:feeling?.value,requestKey,updatedAt:entry?.updatedAt,expectedOwner:state.account.id};
      const saved = entry
        ? await api('journal/' + resource(entry.id), 'PATCH', payload)
        : await api('journal', 'POST', payload);
      go('entry', {entry: saved.id},true);
    });
    return;
  }
  if (id === 'delete-entry') {
    main.querySelector('.lead').textContent = entryTitle(entry);
    const keep = main.querySelector('[data-target=entry]');
    keep.href = url('entry', {entry: entry.id});
    keep.focus();
    main.querySelector('[data-target=deleted]').addEventListener('click', async event => {
      event.preventDefault();
      const remove=event.currentTarget;
      if (remove.disabled) return;
      remove.disabled=true;
      try {
        await api('journal/' + resource(entry.id), 'DELETE');
        if (state.mode==='production') {
          if(entry.history?.some(item=>item.id===tab.get('result'))) {
            for(const key of ['result','resultUntil','journalSave']) tab.drop(key);
          }
          tab.put('journalDeleted','1');
          go('journal',{},true);
        } else go('deleted');
      } catch (error) {remove.disabled=false;note(main, error.message, 'bad');}
    });
    return;
  }
  main.querySelector('h1').textContent = entryTitle(entry);
  main.querySelector(':scope > .eyebrow').textContent = entry.date
    ? formatDate.format(new Date(entry.date + 'T00:00:00Z')) : (pageLocale()==='zh'?'更新于 ':uiLabel('Updated '))+formatDate.format(new Date(entry.updatedAt));
  const original=main.querySelector('.lead');
  original.classList.add('source-words');
  original.textContent=entry.description;
  main.querySelector('blockquote')?.remove();
  const historyList=select('#reading-history');
  const enhanced=state.mode==='production'&&historyList&&Array.isArray(entry.history);
  if(enhanced)journalDetail(main,state,entry,url);
  // Older posts can outlive the report. Keep their removal controls available.
  if(state.services.map && historyList && !entry.history?.length){
    try{
      const {items}=await api('gallery/sharing?entry='+resource(entry.id));
      if(items.length)historyList.before(sharingButton(()=>entry.id,uiLabel('Manage sharing')));
    }catch(error){note(main,error.message,'bad');}
  }
  if (state.services.art && historyList) connectArt(entry,historyList);
  if(state.mode==='production'&&historyList){
    const mount=element('section');
    if(enhanced)(main.querySelector('#art')||historyList).after(mount);
    else historyList.before(mount);
    attachReflections(mount,entry.id,undefined,undefined,pageLocale()==='zh');
  }
  if (!enhanced && historyList && entry.history?.length) {
    historyList.hidden=false;
    historyList.append(element('h2',translate('Saved interpretations')));
    const timestamp=new Intl.DateTimeFormat(formatLocale(),{dateStyle:'medium',timeStyle:'short'});
    for (const [i,reading] of entry.history.entries()) {
      historyList.append(link(url('saved',{reading:reading.id}),(pageLocale()==='zh'?'解读 ':uiLabel('Reading '))+(entry.history.length-i)+' · '+timestamp.format(new Date(reading.createdAt))));
    }
  }
  const savedLink = main.querySelector('[data-target=saved]');
  if (savedLink && entry.latestInterpretationId) {
    savedLink.addEventListener('click', event => {
      event.preventDefault();
      tab.put('result', entry.latestInterpretationId);
      go('saved');
    });
  } else savedLink?.remove();
  for (const target of ['edit-entry','delete-entry']) {
    main.querySelector('[data-target=' + target + ']').href = url(target, {entry: entry.id});
  }
  const interpret = main.querySelector('[data-target=result]');
  interpret.textContent = entry.interpretations ? translate('Reinterpret this dream') : translate('Interpret this dream');
  if (state.mode==='production') {
    if (!state.services.ai || (!state.allowance.unlimited && !state.allowance.remaining)) {
      interpret.previousElementSibling.textContent=!state.services.ai?translate('AI readings are temporarily unavailable.'):translate('Your free reading has been used. You can still write and revisit saved dreams for free.');
      interpret.remove();
    } else {
      interpret.href=url('home',{journal:entry.id},'#interpret');
      interpret.previousElementSibling.textContent=translate('Your new reading will be saved with this dream.');
    }
    return;
  }
  interpret.addEventListener('click', event => {
    event.preventDefault();
    tab.put('draft', entry.description);
    tab.put('draftEntry', entry.id);
    go('home', {}, false, '#interpret');
  });
}
