import {journalDate} from './local-forms.js';
import {uiLabel} from './ui-label.js';
import {select, all, element, link, note, entryTitle, formatDate} from './dom.js';

export function setupAccount(context) {
  const {store, demo, fixture, id, go, url, query} = context;
  const main = select('main');
  const form = main.querySelector('form');
  const state = store.read();
  const unavailable = event => {
    event.preventDefault();
    note(main, uiLabel('This service will be available after the account service is connected.'), 'bad');
  };

  if (['signin', 'save-signin'].includes(id)) {
    const email = form.querySelector('input[type=email]');
    if (!fixture) email.value = '';
    if (!demo) {
      form.addEventListener('submit', unavailable);
      return;
    }
    if (state.profile && !fixture) return go('journal', {}, true);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      store.update(draft => {draft.demoSignIn = id;});
      go(id === 'signin' ? 'sent' : 'save-sent', query.has('next') ? {next: query.get('next')} : {});
    });
    return;
  }

  if (['sent', 'save-sent'].includes(id)) {
    if (!demo) return;
    if (!state.demoSignIn && !fixture) return go('signin', {}, true);
    main.querySelector('h1').textContent = uiLabel('Open your demo account');
    main.querySelector('p').textContent = uiLabel('Email delivery is disabled in this preview.');
    const open = main.querySelector('.gold');
    open.textContent = uiLabel('Continue in demo');
    open.addEventListener('click', event => {
      event.preventDefault();
      store.update(draft => {draft.profile = {demo: true}; draft.demoSignIn = null;});
      if (id === 'save-sent' && store.read().request?.status === 'complete') {
        store.saveResult(crypto.randomUUID());
        return go('saved');
      }
      const next = query.get('next');
      go(['annual', 'monthly'].includes(next) ? next : 'journal');
    });
    return;
  }

  if (fixture || !demo) return;
  if (id === 'journal' && state.entries.length === 0) return go('journal-empty', {}, true);
  if (id === 'journal-empty' && state.entries.length) return go('journal', {}, true);
  if (id === 'journal' || id === 'deleted') {
    const container = select('#list') || main.querySelector('.listing');
    if (!container) return;
    const filter = select('#query');
    const sort = select('#sort');
    const empty = select('#empty');
    const render = () => {
      const term = filter?.value.trim().toLowerCase() || '';
      const entries = store.read().entries
        .filter(entry => [entryTitle(entry), entry.description].some(value => value.toLowerCase().includes(term)))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      if (sort?.selectedIndex === 1) entries.reverse();
      container.replaceChildren();
      if (empty) empty.hidden = entries.length !== 0;
      for (const entry of entries) {
        const detail = link(url('entry', {entry: entry.id}), '', 'entry');
        const title = element('div');
        if (entry.date) title.append(element('small', formatDate.format(new Date(entry.date + 'T00:00:00Z'))));
        title.append(element('h3', entryTitle(entry)), element('p', entry.description.slice(0, 86)));
        detail.append(title);
        container.append(detail);
      }
      if (!entries.length && !filter) container.append(link(url('journal-empty'), uiLabel('Open my journal')));
    };
    filter?.addEventListener('input', render);
    sort?.addEventListener('change', render);
    render();
    return;
  }

  const entryId = query.get('entry');
  const entry = state.entries.find(item => item.id === entryId);
  const usesEntry = ['entry', 'edit-entry', 'delete-entry'].includes(id);
  if (usesEntry && !entry) return go('journal', {}, true);

  if (usesEntry) {
    for (const anchor of all('[data-target=entry], [data-target=edit-entry], [data-target=delete-entry]')) {
      anchor.href = url(anchor.dataset.target, {entry: entry.id});
    }
  }
  if (id === 'entry') {
    main.querySelector('h1').textContent = entryTitle(entry);
    main.querySelector(':scope > .eyebrow').textContent = entry.date
      ? formatDate.format(new Date(entry.date + 'T00:00:00Z')) : '';
    main.querySelector('.lead').textContent = entry.description;
    main.querySelector('blockquote')?.remove();
    main.querySelector('[data-target=saved]')?.remove();
    const interpret = main.querySelector('[data-target=result]');
    interpret.textContent = entry.interpretations ? uiLabel('Reinterpret this dream') : uiLabel('Interpret this dream');
    interpret.addEventListener('click', event => {
      event.preventDefault();
      store.update(draft => {draft.draft = entry.description; draft.draftEntryId = entry.id;});
      go('home', {}, false, '#interpret');
    });
    return;
  }
  if (id === 'delete-entry') {
    main.querySelector('.lead').textContent = entryTitle(entry);
    const keep = main.querySelector('[data-target=entry]');
    keep?.focus();
    main.querySelector('[data-target=deleted]').addEventListener('click', event => {
      event.preventDefault();
      store.deleteEntry(entry.id);
      go('deleted');
    });
    return;
  }
  if (id === 'new' || id === 'edit-entry') {
    const fields = form.querySelectorAll('input,textarea');
    fields[0].value = entry?.title || '';
    journalDate(fields[1],entry?.date);
    fields[2].value = entry?.description || '';
    fields[0].maxLength = 120;
    fields[2].maxLength = 2000;
    form.addEventListener('submit', event => {
      event.preventDefault();
      const description = fields[2].value.trim();
      if (!description) {
        note(form, uiLabel('Describe your dream before saving.'), 'bad');
        fields[2].focus();
        return;
      }
      const key = entry?.id || crypto.randomUUID();
      store.writeEntry(key, {title: fields[0].value.trim(), date: fields[1].value, description});
      go('entry', {entry: key});
    });
    return;
  }
  if (id === 'account-privacy' && !state.plan) {
    const billingWarning = main.querySelector('[data-target=billing]');
    billingWarning?.closest('.row')?.previousElementSibling?.remove();
    billingWarning?.remove();
  }
}
