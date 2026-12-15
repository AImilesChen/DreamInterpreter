import {all, element, note, select} from './dom.js';
import {api, tab} from './integration-api.js';
import {connectEditor, connectResult} from './integration-reading.js';
import {connectAuth, connectJournal} from './integration-account.js';
import {connectBilling} from './integration-billing.js';

const accountScreens = new Set(['signin','save-signin','sent','save-sent']);
const journalScreens = new Set(['journal','journal-empty','journal-none','deleted','entry','edit-entry','delete-entry','new','account-privacy','delete-account']);
const billingScreens = new Set(['billing','manage','payment-method','cancel','canceled','refund','requested','refunded',
  'monthly','annual','active','ended','left','opening','checkout-error','plans','plans-used','plans-active']);

export async function setupIntegration(context) {
  const {app, id, go, url} = context;
  const main = select('main');
  // Keep statically labelled controls inoperative if fetching the session fails.
  for (const form of all('form')) form.addEventListener('submit', event => event.preventDefault());
  try {
    const state = await api('session');
    const integrated = {...context,state};
    if (context.app.dataset.access === 'account' && !state.account) {
      return go('signin', ['monthly','annual'].includes(id) ? {next: id} : {}, true);
    }
    if (app.dataset.staff === 'true') {
      const staffReady = wireStaff(integrated);
      if (!staffReady) return;
    }
    if (state.account) {
      for (const anchor of all('header [data-target=signin]')) {
        anchor.textContent = 'Account';
        anchor.href = url('journal');
      }
    }
    if (location.pathname === '/') connectEditor(integrated);
    if (location.pathname === '/dream-interpretation') await connectResult(integrated);
    if (accountScreens.has(id)) connectAuth(integrated);
    if (journalScreens.has(id)) await connectJournal(integrated);
    if (billingScreens.has(id) || id.startsWith('pending-') || id.startsWith('failed-')) {
      await connectBilling(integrated);
    }
    if (id === 'requested') {
      if (!tab.get('refundReceipt')) return go('refund', {}, true);
      main.querySelector('h1').textContent = 'Your local test refund request was recorded.';
      main.querySelector('p').textContent = 'Refund review remains pending.';
    }
    if (id === 'refunded') return go('billing', {}, true);
    if (location.pathname === '/contact') wireContact(integrated);
    if (id === 'cookies' || id === 'cookie-confirm') wirePreferences(integrated);
  } catch (error) {
    if (app.dataset.access !== 'public' && main) {
      main.replaceChildren(element('h1', 'This page is unavailable'));
    }
    if (main) note(main, error.message || 'The integration is unavailable.', 'bad');
  }
  app.dataset.ready = 'true';
}

function wireStaff({state,id,go}) {
  const main = select('main');
  const scope = location.pathname.split('/').pop();
  if (!state.account?.staff) {
    if (id !== 'admin-denied') {
      location.replace(location.pathname + '?view=admin-denied');
      return false;
    }
    note(main, 'For local verification, sign in as staff@example.test.', '');
    return true;
  }
  if (id === 'admin-denied') {
    go('admin-' + scope, {}, true);
    return false;
  }
  const commit = async action => {
    try {await api('staff/review', 'POST', {scope, action}); go('admin-reviewed');}
    catch (error) {note(main, error.message, 'bad');}
  };
  for (const anchor of main.querySelectorAll('[data-target=admin-reviewed]')) {
    anchor.addEventListener('click', event => {
      event.preventDefault();
      commit(id.endsWith('confirm') ? 'confirm' : 'review');
    });
  }
  main.querySelector('form[data-next=admin-reviewed]')?.addEventListener('submit', () => commit('draft'));
  if (id === 'admin-reviewed') {
    main.querySelector('.note').textContent = 'The local audit action was recorded. Illustrated editorial records remain fixture data.';
  }
  return true;
}

function wireContact({id,go}) {
  const main = select('main');
  if (id === 'received') {
    if (!tab.get('supportReceipt')) return go('contact', {}, true);
    main.querySelector('p').textContent = 'The request was stored in the local support queue.';
    return;
  }
  const form = main.querySelector('form');
  form.querySelector('input[type=email]').value = '';
  form.querySelector('button').textContent = 'Send test message';
  const notes = main.querySelectorAll('.note');
  const updates = notes[notes.length - 1];
  if (updates) updates.textContent = 'Use a fictional address and message. Test submissions are saved to the local support queue.';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const receipt = await api('support', 'POST', {
        type: form.querySelector('select').value,
        email: form.querySelector('input[type=email]').value,
        message: form.querySelector('textarea').value,
      });
      tab.put('supportReceipt', receipt.id);
      go('received');
    } catch (error) {note(form, error.message, 'bad');}
    finally {button.disabled = false;}
  });
}

function wirePreferences({id,go}) {
  if (id !== 'cookies') return;
  const name = 'dreaminterpretation.analyticsPreference';
  select('main').querySelectorAll('[data-target=cookie-confirm]').forEach((option, i) => {
    const value = i === 0 ? 'allow' : 'reject';
    if (localStorage.getItem(name) === value) option.textContent += ' · current';
    option.addEventListener('click', event => {
      event.preventDefault();
      localStorage.setItem(name, value);
      go('cookie-confirm');
    });
  });
}
