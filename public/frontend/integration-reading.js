import {element, note, select} from './dom.js';
import {api, resource, tab} from './integration-api.js';

export function connectEditor({id, state, go}) {
  const field = select('#dream');
  if (!field) return;
  const form = field.form;
  const status = select('#status');
  const button = form.querySelector('[type=submit]');
  const example = select('#example');
  const dialog = form.querySelector('dialog');
  const draft = tab.get('draft');
  if (draft !== null) field.value = draft;
  field.setAttribute('aria-describedby', 'hint status');
  const sampleOnly = state.mode === 'preview' && !state.services.ai && !tab.get('request');
  const footer = select('.notice small');
  const disclosure = Array.from(footer?.childNodes || []).find(node => node.nodeType === 3 && node.textContent.trim());
  if (disclosure) disclosure.textContent = state.mode === 'local'
    ? 'Local integration stores sample dreams in the test database. Use fictional text only. '
    : 'This preview sends submitted text to the configured AI provider. Use fictional text only. ';
  if (sampleOnly && disclosure) {
    footer.parentNode.firstChild.textContent = 'AI readings are offline. Explore the train dream instead.';
    disclosure.textContent = 'Your text stays in this tab. The example uses no credits. ';
  }
  if (state.allowance.limit > 1 && !sampleOnly && select('.notice')?.firstChild?.nodeType === 3) {
    select('.notice').firstChild.textContent = state.allowance.remaining + ' test interpretations remaining.';
  }
  const hint = select('#hint');
  const count = element('span');
  hint.append(count);
  function update() {
    count.textContent = ' · ' + field.value.length + ' / ' + state.characterLimit + ' characters';
    example.querySelector('span').textContent = field.value.trim() ? 'Read an example' : 'Try an example';
  }
  update();
  field.addEventListener('input', () => {
    tab.put('draft', field.value);
    form.classList.remove('error', 'over');
    field.removeAttribute('aria-invalid');
    if (!tab.get('request')) status.textContent = '';
    update();
  });
  example.addEventListener('click', () => {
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
    let retry = 'Interpret my dream';
    try {
      const result = checking
        ? await api('interpretations/by-key/' + resource(requestKey))
        : await api('interpretations', 'POST', {requestKey, dream: field.value, entryId: tab.get('draftEntry')});
      if (result.status === 'ready') {
        tab.put('result', result.id);
        for (const name of ['draft','request','draftEntry']) tab.drop(name);
        go('result');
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
      if (error.code === 'free_used') go('paywall');
      else if (error.code === 'allowance_exhausted') go('exhausted');
      else {
        if (error.code === 'result_unavailable') retry = 'Try again';
        validation(error.message);
      }
    } finally {
      text.textContent = retry;
      field.readOnly = false;
      button.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
}

export async function connectResult({id, state, go, url, query}) {
  if (id === 'result' && query.get('example') === 'train' && state.mode === 'preview') {
    const main = select('main');
    main.querySelector('h1').textContent = 'A train station dream';
    main.querySelector('.lead').textContent = 'Sample reading for the train dream. It uses no text from your draft.';
    main.querySelector('[data-target=save-signin]')?.remove();
    return;
  }
  if (id === 'unavailable') return;
  const token = tab.get('result');
  if (!token) return go('unavailable', {}, true);
  let result;
  try {result = await api('interpretations/' + resource(token));}
  catch (error) {
    if (error.status === 404) return go('unavailable', {}, true);
    throw error;
  }
  if (!result.result || result.status !== 'ready') return go('unavailable', {}, true);
  const main = select('main');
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
  const journalLink = select('[data-target=entry]');
  if (journalLink && result.savedId) journalLink.href = url('entry', {entry: result.savedId});
  const save = select('[data-target=save-signin], [data-target=saved]');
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
