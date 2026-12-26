import {esLabel} from './es.js';
import {select, all, element, link, note, formatDate} from './dom.js';

const plans = {
  monthly: {name: esLabel('Monthly'), amount: 'US$4.99', period: 'month'},
  annual: {name: esLabel('Annual'), amount: 'US$39.99', period: 'year'},
};
function addUtcMonths(date, count) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + count);
  const last = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, last));
  return result.toISOString();
}
export function setupBilling({store, demo, fixture, id, url, go}) {
  const main = select('main');
  const state = store.read();
  const form = main.querySelector('form');
  const chosen = plans[id];
  if (id.startsWith('plans')) {
    if (demo && !fixture && id !== 'plans-active' && state.plan) return go('plans-active', {}, true);
    if (demo && !fixture && id === 'plans' && state.freeUsed) return go('plans-used', {}, true);
    for (const anchor of main.querySelectorAll('[data-target=annual], [data-target=monthly]')) {
      if (demo && !state.profile) anchor.href = url('signin', {next: anchor.dataset.target});
      if (!demo) anchor.addEventListener('click', event => {
        event.preventDefault();
        note(main, esLabel('Membership checkout is unavailable until payment processing is connected.'), 'bad');
      });
    }
    return;
  }
  if (fixture || !demo) return;

  if (chosen) {
    const total = chosen.amount;
    const months = id === 'annual' ? 12 : 1;
    const renewalDate = addUtcMonths(new Date(), months);
    const resetAt = addUtcMonths(new Date(), 1);
    const cells = main.querySelectorAll('dd');
    cells[3].textContent = total + ' on ' + formatDate.format(new Date(renewalDate));
    form.querySelector('[type=submit]').textContent = esLabel('Preview subscription');
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      store.update(draft => {
        if (draft.plan || draft.order?.status === 'pending') return;
        draft.order = {plan: id, status: 'pending', total, renewalDate, resetAt, consentAt: new Date().toISOString()};
      });
      const pending = store.read().order;
      go(pending?.status === 'pending' ? 'pending-' + pending.plan : 'billing');
    });
    return;
  }
  if (id.startsWith('pending-')) {
    if (!state.order || state.order.plan !== id.replace('pending-', '')) return go('plans', {}, true);
    main.querySelector('h1').textContent = esLabel('Check your demo payment');
    main.querySelector('p').textContent = esLabel('Confirm the sample order to review the membership state.');
    main.querySelector('[data-target=active]').addEventListener('click', event => {
      event.preventDefault();
      store.update(draft => {
        if (!draft.order || draft.plan) return;
        draft.order.status = 'confirmed';
        draft.plan = {id: draft.order.plan, remaining: 30, renews: true, renewalDate: draft.order.renewalDate, resetAt: draft.order.resetAt};
      });
      go('active');
    });
    return;
  }
  if (id === 'active') {
    if (!state.plan) return go('plans', {}, true);
    main.querySelector('h1').textContent = esLabel('Your demo membership is active.');
    return;
  }
  if (id === 'billing' && !state.plan) {
    const panel = main.querySelector('.panel');
    panel.replaceChildren(element('h2', esLabel('Free')), element('p', esLabel('No subscription')), link(url('plans'), esLabel('See membership options'), 'button'));
    main.querySelector('[data-target=refund]')?.remove();
    return;
  }
  if (['manage', 'cancel', 'canceled', 'payment-method'].includes(id) && !state.plan) return go('billing', {}, true);
  const plan = state.plan;
  if (plan) {
    const name = plans[plan.id].name;
    const date = formatDate.format(new Date(plan.renewalDate));
    const reset = formatDate.format(new Date(plan.resetAt));
    if (id === 'billing') {
      main.querySelector('.panel h2').textContent = name + ' membership';
      const fields = main.querySelectorAll('dd');
      [name + ' · ' + plans[plan.id].amount, date, plan.remaining + ' of 30', reset]
        .forEach((value, i) => {fields[i].textContent = value;});
      if (!plan.renews) {
        main.querySelectorAll('dt')[1].textContent = esLabel('Membership ends');
        main.querySelector('[data-target=cancel]')?.remove();
      }
    }
    if (id === 'manage') {
      main.querySelector('.lead').textContent = plan.renews
        ? esLabel('Your demo membership renews on ') + date + '.'
        : esLabel('Your demo membership ends on ') + date + '.';
      main.querySelector('dd').textContent = plan.renews ? plans[plan.id].amount + ' · Sample total' : esLabel('None');
      if (!plan.renews) main.querySelector('[data-target=cancel]')?.remove();
    }
    if (id === 'cancel') {
      if (!plan.renews) return go('canceled', {}, true);
      main.querySelector('.lead').textContent = esLabel('Turn off automatic renewal. Your demo benefits continue until ') + date + '.';
      main.querySelector('[data-target=canceled]').addEventListener('click', event => {
        event.preventDefault();
        store.update(draft => {draft.plan.renews = false;});
        go('canceled');
      });
    }
    if (id === 'canceled') {
      if (plan.renews) return go('billing', {}, true);
      main.querySelector('.lead').textContent = esLabel('Your demo membership ends on ') + date + '.';
    }
  }
  if (id === 'refund') {
    all('form input').forEach(field => {field.value = '';});
    form.querySelector('button').textContent = esLabel('Preview refund request');
    form.addEventListener('submit', event => {
      event.preventDefault();
      store.update(draft => {draft.refunded = true;});
      go('requested');
    });
  }
  if (id === 'requested') {
    if (!state.refunded) return go('refund', {}, true);
    main.querySelector('h1').textContent = esLabel('Demo refund request received.');
  }
}
