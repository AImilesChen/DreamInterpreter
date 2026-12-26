import {formatLocale} from './locale.js';
import {uiLabel} from './ui-label.js';
import {select, all, element, link, note} from './dom.js';
import {limits} from './demo-store.js';

export function setupEditor({store, demo, fixture, id, go, url}) {
  const text = select('#dream');
  if (!text) return;
  const form = text.form;
  const status = select('#status');
  const exampleButton = select('#example');
  const dialog = select('.composer dialog');
  const sample = dialog.querySelector('p').textContent;
  const submit = form.querySelector('[type=submit]');
  const submitLabel = submit.lastChild;
  const hint = select('#hint');
  const count = element('span', '', 'field-count');
  hint.append(count);
  let busy = false;

  const current = store.read();
  if (!fixture && demo) text.value = current.draft;
  const provider = select('.notice small');
  if (provider) {
    const disclosure = Array.from(provider.childNodes).find(node => node.nodeType === 3 && node.textContent.trim());
    if (disclosure) disclosure.textContent = demo
      ? uiLabel('Your dream stays in this browser tab in the local demo. The live service sends submitted text to its AI provider. ')
      : uiLabel('Your dream is private by default. The live service sends submitted text to its AI provider to generate your interpretation. ');
  }
  if (!fixture && current.freeUsed && select('.notice')?.firstChild?.nodeType === 3) {
    select('.notice').firstChild.textContent = current.plan
      ? current.plan.remaining + ' demo interpretations remaining.'
      : uiLabel('You have used your first free demo interpretation.');
  }

  function refresh() {
    exampleButton.querySelector('span').textContent = text.value.trim() ? uiLabel('Read an example') : uiLabel('Try an example');
    count.textContent = ' · ' + text.value.length + ' / ' + limits.characters + ' characters';
  }
  refresh();

  if (!fixture && demo && current.request?.status === 'pending' && id === 'home') {
    status.textContent = uiLabel('Your interpretation may still be processing. Check its status before trying again.');
    submitLabel.textContent = uiLabel('Check status');
  }

  function validation(message, state = 'error') {
    status.textContent = message;
    form.classList.remove('error', 'over');
    form.classList.add(state);
    text.setAttribute('aria-invalid', 'true');
    text.focus();
  }
  text.addEventListener('input', () => {
    if (demo && !fixture) store.update(state => {state.draft = text.value;});
    refresh();
    if (!busy && ['home', 'member-home', 'blank', 'over', 'failed', 'focus'].includes(id)) {
      form.classList.remove('error', 'over');
      text.removeAttribute('aria-invalid');
      status.textContent = '';
      if (fixture && id === 'over') submit.disabled = text.value.length > 200;
    }
  });
  exampleButton.addEventListener('click', () => {
    if (text.value.trim()) dialog.showModal();
    else {
      text.value = sample;
      text.dispatchEvent(new Event('input'));
      text.focus();
    }
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => exampleButton.focus());
  const focusEditor = () => {
    if (location.hash === '#interpret') text.focus({preventScroll: true});
  };
  if (location.hash) focusEditor();
  window.addEventListener('hashchange', focusEditor);
  for (const element of all('[data-target=home][href="/#interpret"]')) {
    element.addEventListener('click', () => { if (location.pathname === '/') requestAnimationFrame(focusEditor); });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    if (!text.value.trim()) return validation(uiLabel('Describe your dream to continue.'));
    if (text.value.length > limits.characters) {
      return validation(uiLabel('Shorten your description to ') + limits.characters + ' characters or fewer.', 'over');
    }
    if (!demo) {
      note(form, uiLabel('Dream interpretation is unavailable until the AI service is connected.'), 'bad');
      return;
    }
    if (fixture) return go('result', {fixture: '1'});
    const state = store.read();
    if (id === 'timeout' && state.request?.status === 'complete') return go('result');
    if (store.remaining(state) === 0 && state.request?.status !== 'pending') {
      if (state.plan) return go('exhausted');
      return go('paywall');
    }
    busy = true;
    text.readOnly = true;
    form.setAttribute('aria-busy', 'true');
    submit.disabled = true;
    status.textContent = uiLabel('Interpreting your dream…');
    submitLabel.textContent = uiLabel('Interpreting your dream…');
    try {
      const request = store.start(text.value.trim(), crypto.randomUUID(), state.draftEntryId);
      if (!request) return go('paywall');
      await new Promise(resolve => setTimeout(resolve, 550));
      const result = store.complete(request.id);
      if (result?.status === 'complete') go('result');
      else go('paywall');
    } catch {
      status.textContent = uiLabel("We couldn't complete your interpretation. Your description is still here.");
      form.classList.add('error');
      submitLabel.textContent = uiLabel('Try again');
      submit.disabled = false;
      text.readOnly = false;
      form.removeAttribute('aria-busy');
      busy = false;
    }
  });

  if (!fixture && ['paywall', 'exhausted', 'renew'].includes(id)) {
    submit.disabled = true;
    text.readOnly = true;
    if (id === 'exhausted') {
      const paragraph = select('.hero .panel p');
      const reset = current.plan?.resetAt;
      if (paragraph) paragraph.textContent = reset
        ? uiLabel('Your next 30 demo interpretations are available on ') + new Date(reset).toLocaleDateString(formatLocale(), {dateStyle: 'long'}) + '. You can still write in your journal and read saved interpretations.'
        : uiLabel('You can still write in your journal and read saved interpretations.');
    }
    if (!select('.hero .panel a')) note(form, uiLabel('Membership options are available.'), '', [link(url('plans'), uiLabel('See membership options'))]);
  }
}

export function setupResult({store, demo, fixture, id, go, url}) {
  if (location.pathname !== '/dream-interpretation' || fixture || id === 'unavailable') return;
  const state = store.read();
  if (!demo || state.request?.status !== 'complete') return go('unavailable', {}, true);
  const main = select('main');
  const sample = state.request.text.startsWith(uiLabel('I dreamed I was waiting for a train, but the platform number kept changing.'));
  main.querySelector('.lead').textContent = uiLabel('Sample interpretation for personal reflection.');
  if (!sample) {
    const replacements = {
      'Possible themes': uiLabel('Think about a moment in your dream when the setting or your choices changed.'),
      'Details from your dream': state.request.text,
      'Key symbols': uiLabel('Choose one detail you remember and consider what it means to you.'),
      'Scenes and possible meanings': uiLabel('Recall what happened just before the dream changed direction.'),
      'How it felt': uiLabel('Describe the feeling at the start and compare it with how you felt when you woke.'),
    };
    for (const heading of main.querySelectorAll('h2')) {
      if (Object.hasOwn(replacements, heading.textContent) && heading.nextElementSibling) {
        heading.nextElementSibling.textContent = replacements[heading.textContent];
      }
    }
    const reflection = main.querySelector('blockquote');
    if (reflection) reflection.replaceChildren(element('small', uiLabel('Questions to reflect on')),
      document.createTextNode(uiLabel('What detail stayed with you, and what does it remind you of?')));
  }
  const view = select('[data-target=entry]');
  if (view && state.request.savedId) view.href = url('entry', {entry: state.request.savedId});
  const save = select('[data-target=save-signin], [data-target=saved]');
  save?.addEventListener('click', event => {
    if (!store.read().profile) return;
    event.preventDefault();
    try {
      store.saveResult(crypto.randomUUID());
      go('saved');
    } catch {
      go('save-failed');
    }
  });
}
