import {element} from './dom.js';

// A new recipient, purpose or age requirement needs a fresh, explicit choice.
export function readingConsent(notice, form, account, preview) {
  const key = 'dreamintegration.aiConsent.v2.' + (account?.id || 'guest');
  const submit = form.querySelector('[type=submit]');
  const status = form.querySelector('#status');
  const withdraw = element('button', 'Withdraw AI consent', 'consent-settings');
  withdraw.type = 'button';
  form.querySelector('.dream-privacy').append(withdraw);
  const initial = preview ? 'Agree & preview' : 'Agree & interpret';
  const regular = preview ? 'Preview dream' : 'Interpret dream';
  let action = regular;
  let storage;
  try {
    storage = account?.id ? localStorage : sessionStorage;
    storage.getItem(key);
  } catch {
    storage = sessionStorage;
  }
  notice.querySelector('[data-memory]').textContent = account?.id && storage !== sessionStorage
    ? 'We’ll remember your choice in this browser.' : 'We’ll remember your choice in this tab.';
  const allowed = () => storage.getItem(key) === 'yes';
  function render(next = action) {
    action = next;
    const remembered = allowed();
    const offer = !remembered && !submit.disabled && next !== 'Check status';
    withdraw.hidden = !remembered;
    notice.hidden = !offer;
    if (offer) submit.setAttribute('aria-describedby', notice.id);
    else submit.removeAttribute('aria-describedby');
    submit.lastChild.textContent = offer ? initial : action;
  }
  withdraw.onclick = () => {
    storage.removeItem(key);
    render();
    status.textContent = 'AI consent withdrawn for future submissions.';
  };
  if (account?.id) window.addEventListener('storage', event => {
    if ((event.key === key || event.key === null) && !form.hasAttribute('aria-busy')) {
      render();
      if (!allowed()) status.textContent = 'Consent cleared. Agree again to send your next dream.';
      else if (status.textContent === 'Consent cleared. Agree again to send your next dream.') status.textContent = '';
    }
  });
  return {
    render,
    confirm(submitter) {
      if (allowed()) return true;
      // A stale tab or a programmatic submit must not opt the reader back in.
      if (notice.hidden || submitter !== submit || submit.lastChild.textContent !== initial) {
        render();
        return false;
      }
      try { storage.setItem(key, 'yes'); } catch { /* This submission only. */ }
      return true;
    },
  };
}
