import {element, entryTitle, formatDate, link, note, select} from './dom.js';
import {api, resource, tab} from './integration-api.js';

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

export function connectGoogle({state,go,query}) {
  const main=select('main');
  const outcome=query.get('google');
  if (outcome) history.replaceState({},'',location.pathname);
  // Recheck the session when returning from Google's account chooser or signing out.
  window.addEventListener('pageshow',event=>{if(event.persisted) location.reload();});
  if (state.account) {
    const panel=element('section',undefined,'account-panel');
    const signout=element('button','Sign out','button');
    const available=state.allowance.remaining>0;
    panel.append(element('h1','Your account'),element('p','Signed in with Google','lead'),element('p',state.account.email,'account-email'),
      element('p',available?'You have one free reading available.':'Your free reading has been used.'));
    const actions=element('div',undefined,'row');
    if (tab.get('result') && Number(tab.get('resultUntil'))>Date.now()) {
      actions.append(link('/dream-interpretation?view=result','View your reading','button gold'));
    } else actions.append(link(available?'/#interpret':'/dream-dictionary',available?'Interpret my dream':'Explore the dictionary','button gold'));
    actions.append(signout);
    panel.append(actions);
    main.replaceChildren(panel,link('/contact?view=contact-privacy','Privacy and account requests','account-legal'));
    signout.addEventListener('click',async()=>{
      signout.disabled=true;
      try {
        await api('auth/signout','POST',{});
        tab.clear();
        go('home',{},true);
      } catch {signout.disabled=false;note(panel,'We could not sign you out. Please try again.','bad');}
    });
    return;
  }
  const button=select('#google-login'), status=select('#login-status');
  if (!state.services.google) {
    status.textContent='Google sign-in is temporarily unavailable. You can still use the interpreter.';
    return;
  }
  const messages=new Map([
    ['cancelled','Sign-in cancelled. You can try again below.'],
    ['expired','This sign-in request expired. Start again below.'],
    ['restart','Your sign-in request is missing or expired. Try again in this browser.'],
    ['exchange','Google couldn’t complete sign-in. Start again below.'],
    ['unavailable','Sign-in is temporarily unavailable. Try again in a moment.'],
    ['success','Your session didn’t start. Allow site cookies and try again.'],
  ]);
  if (outcome) status.textContent=messages.get(outcome)||'We couldn’t verify this sign-in. Try again below.';
  button.disabled=false;
  button.addEventListener('click',async()=>{
    button.disabled=true;
    status.textContent='Opening Google…';
    try {
      const {url}=await api('auth/google/start','POST',{});
      const target=new URL(url);
      if (target.origin!=='https://accounts.google.com') throw new Error();
      location.assign(target.href);
    } catch (error) {
      button.disabled=false;
      status.textContent=error.status?error.message:'Could not open Google. Please try again.';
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
      ? 'Use a fictional email address for local testing.'
      : state.services.email ? 'Open the sign-in email in this browser within 15 minutes.'
        : 'Email sign-in is not connected in this preview. You can still explore the dictionary.';
    if (!state.services.email) {
      email.disabled = true;
      form.querySelector('button[type=submit]').disabled = true;
      main.append(link('/dream-dictionary', 'Explore the dictionary'));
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
    ? 'The local email adapter issued a one-time sign-in link for this browser.'
    : 'Open your sign-in message in this browser.';
  if (!localToken && !linkToken) {
    verify.hidden = true;
    return true;
  }
  verify.textContent = localToken ? 'Verify local sign-in' : 'Verify sign-in';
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
    const signout = element('button', 'Sign out', 'button');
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
    const {entries} = await api('journal');
    if (!entries.length && id === 'journal') return go('journal-empty', {}, true);
    if (entries.length && id === 'journal-empty') return go('journal', {}, true);
    const list = main.querySelector('#list, .listing');
    if (!list) return;
    const filter = select('#query');
    const sort = select('#sort');
    const empty = select('#empty');
    const render = () => {
      const query = filter?.value.toLowerCase().trim() || '';
      const matches = entries.filter(entry => (entryTitle(entry) + ' ' + entry.description).toLowerCase().includes(query));
      if (sort?.selectedIndex === 1) matches.reverse();
      list.replaceChildren();
      for (const entry of matches) {
        const anchor = link(url('entry', {entry: entry.id}), '', 'entry');
        const summary = element('div');
        if (entry.date) summary.append(element('small', formatDate.format(new Date(entry.date + 'T00:00:00Z'))));
        summary.append(element('h3', entryTitle(entry)), element('p', entry.description.slice(0, 86)));
        anchor.append(summary);
        list.append(anchor);
      }
      if (empty) empty.hidden = matches.length > 0;
      else if (!matches.length) list.append(link(url('journal-empty'), 'Open my journal'));
    };
    render();
    filter?.addEventListener('input', render);
    sort?.addEventListener('change', render);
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
    title.value = entry?.title || '';
    date.value = entry?.date || '';
    text.value = entry?.description || '';
    title.maxLength = 120;
    text.maxLength = state.characterLimit;
    submit(form, async () => {
      const payload = {title: title.value, date: date.value, description: text.value};
      const saved = entry
        ? await api('journal/' + resource(entry.id), 'PATCH', payload)
        : await api('journal', 'POST', payload);
      go('entry', {entry: saved.id});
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
      try {
        await api('journal/' + resource(entry.id), 'DELETE');
        go('deleted');
      } catch (error) {note(main, error.message, 'bad');}
    });
    return;
  }
  main.querySelector('h1').textContent = entryTitle(entry);
  main.querySelector(':scope > .eyebrow').textContent = entry.date
    ? formatDate.format(new Date(entry.date + 'T00:00:00Z')) : '';
  main.querySelector('.lead').textContent = entry.description;
  main.querySelector('blockquote')?.remove();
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
  interpret.textContent = entry.interpretations ? 'Reinterpret this dream' : 'Interpret this dream';
  interpret.addEventListener('click', event => {
    event.preventDefault();
    tab.put('draft', entry.description);
    tab.put('draftEntry', entry.id);
    go('home', {}, false, '#interpret');
  });
}
