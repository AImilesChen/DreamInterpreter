import {uiLabel} from './ui-label.js';
import {element, formatDate, link, note, select} from './dom.js';
import {api, resource, tab} from './integration-api.js';
import {stripeBilling} from './stripe-billing.js';
const money = value => 'US$' + (value / 100).toFixed(2);

export async function connectBilling({id, state, go, url, query}) {
  if (state.services.stripe) return stripeBilling({id,state,go,url,query});
  const main = select('main');
  const member = state.membership;
  const checkoutOff = state.mode !== 'local' && !state.services.stripe;
  if (id.startsWith('plans')) {
    if (id === 'plans-active' && member?.status !== 'active') return go('plans', {}, true);
    if (checkoutOff && member?.status !== 'active') {
      const explanation = element('p', uiLabel('Checkout is unavailable in this preview. No payments will be taken.'), 'note');
      main.querySelector('.lead').after(explanation);
      for (const anchor of main.querySelectorAll('[data-target=annual],[data-target=monthly]')) {
        anchor.replaceWith(element('span', uiLabel('Checkout unavailable'), 'button'));
      }
      return;
    }
    if (id !== 'plans-active' && member?.status === 'active' && state.account) return go('plans-active', {}, true);
    for (const anchor of main.querySelectorAll('[data-target=annual],[data-target=monthly]')) {
      if (!state.account) anchor.href = url('signin', {next: anchor.dataset.target});
    }
    return;
  }
  if (id === 'monthly' || id === 'annual') {
    if (member?.status === 'active') return go('billing', {}, true);
    const form = main.querySelector('form');
    const submit = form.querySelector('[type=submit]');
    const setting = state.plans[id];
    const rows = main.querySelectorAll('dd');
    rows[0].textContent = money(setting.amount) + ' / ' + setting.interval;
    rows[1].textContent = uiLabel('US$0.00 · Test');
    rows[2].textContent = money(setting.amount) + ' · Test';
    rows[3].textContent = money(setting.amount) + ' / ' + setting.interval + ' · Test';
    if (checkoutOff) {
      form.querySelector('input[type=checkbox]').disabled = true;
      submit.disabled = true;
      submit.textContent = uiLabel('Checkout unavailable');
      return;
    }
    submit.textContent = state.services.stripe ? uiLabel('Open Stripe test checkout') : uiLabel('Create local test order');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      const keyName = 'checkoutKey-' + id;
      const requestKey = tab.get(keyName) || crypto.randomUUID();
      tab.put(keyName, requestKey);
      try {
        const order = await api('billing/orders', 'POST', {plan: id, requestKey,
          consent: form.querySelector('input[type=checkbox]').checked, agreementVersion: state.agreementVersion});
        tab.put('order', order.id);
        tab.drop(keyName);
        if (order.checkoutUrl) return location.assign(order.checkoutUrl);
        go('pending-' + id, {order: order.id});
      } catch (error) {note(main, error.message, 'bad');}
      finally {submit.disabled = false;}
    });
    return;
  }
  if (id.startsWith('pending-') || id === 'left') {
    const orderId = query.get('order') || tab.get('order');
    if (!orderId) return go('plans', {}, true);
    const path = 'orders/' + resource(orderId);
    async function check() {
      const order = await api(path);
      if (order.status === 'paid') go('active');
      else if (order.status === 'failed') go('failed-' + order.plan);
      else if (order.status === 'canceled' && id !== 'left') go('left', {order: order.id});
      else note(main, order.status === 'pending' ? uiLabel('The test order is still pending.') : uiLabel('The test order was canceled.'));
    }
    const action = main.querySelector('.gold');
    const order = await api(path);
    if (id !== 'left') {
      action.addEventListener('click', async event => {
        event.preventDefault();
        try {await check();}
        catch (error) {note(main, error.message, 'bad');}
      });
      if (order.provider === 'local' && order.status === 'pending') {
        const buttons = element('div', '', 'row');
        for (const [outcome, label] of [['paid',uiLabel('Simulate payment confirmation')], ['failed',uiLabel('Simulate payment failure')]]) {
          const simulate = element('button', label, 'button');
          simulate.addEventListener('click', async () => {
            simulate.disabled = true;
            try {
              await api(path + '/test-outcome', 'POST', {outcome});
              await check();
            } catch (error) {note(main, error.message, 'bad');}
            finally {simulate.disabled = false;}
          });
          buttons.append(simulate);
        }
        buttons.append(link(url('left', {order: order.id}), uiLabel('Leave checkout')));
        main.append(buttons);
      }
    } else if (order.status === 'pending') {
      main.querySelector('p').textContent = uiLabel('The order remains open until canceled or confirmed.');
      const expire = element('button', uiLabel('Cancel this test order'), 'button');
      expire.addEventListener('click', async () => {
        try {await api(path + '/expire', 'POST', {}); go('plans');}
        catch (error) {note(main, error.message, 'bad');}
      });
      main.append(expire);
    }
    return;
  }
  if (id === 'active') {
    if (member?.status !== 'active') return go('billing', {}, true);
    main.querySelector('h1').textContent = uiLabel('Your test membership is active.');
    tab.drop('order');
    return;
  }
  if (id === 'billing') {
    const panel = main.querySelector('.panel');
    if (!member) {
      panel.replaceChildren(element('h2', uiLabel('Free')), element('p', uiLabel('No subscription')),
        link(url('plans'), uiLabel('See membership options'), 'button'));
      main.querySelector('[data-target=refund]')?.remove();
      return;
    }
    const name = member.plan === 'annual' ? uiLabel('Annual') : uiLabel('Monthly');
    const period = formatDate.format(new Date(member.periodEnd));
    const fields = main.querySelectorAll('dd');
    panel.querySelector('h2').textContent = name + ' membership';
    fields[0].textContent = name + ' · ' + money(state.plans[member.plan].amount);
    fields[1].textContent = member.status === 'ended' ? uiLabel('Ended ') + period : period;
    fields[2].textContent = state.allowance.unlimited ? uiLabel('Unlimited') : state.allowance.remaining + ' of ' + state.allowance.limit;
    fields[3].textContent = state.allowance.resetsAt ? formatDate.format(new Date(state.allowance.resetsAt)) : '—';
    if (!member.renews || member.status === 'ended') {
      main.querySelectorAll('dt')[1].textContent = uiLabel('Membership ends');
      main.querySelector('[data-target=cancel]')?.remove();
    }
    return;
  }
  if (['manage','cancel','canceled'].includes(id)) {
    if (!member) return go('billing', {}, true);
    const end = formatDate.format(new Date(member.periodEnd));
    if (id === 'manage') {
      main.querySelector('.lead').textContent = (member.renews ? uiLabel('Your test membership renews on ') : uiLabel('Your test membership ends on ')) + end + '.';
      const fields = main.querySelectorAll('dd');
      fields[0].textContent = member.renews ? money(state.plans[member.plan].amount) + ' · Test' : uiLabel('None');
      fields[1].textContent = member.provider === 'stripe-test' ? uiLabel('Managed by Stripe test mode') : uiLabel('Local fixture');
      if (!member.renews) main.querySelector('[data-target=cancel]')?.remove();
    } else if (id === 'cancel') {
      if (!member.renews) return go('canceled', {}, true);
      main.querySelector('.lead').textContent = uiLabel('Turn off automatic renewal. You can use your remaining test benefits until ') + end + '.';
      main.querySelector('[data-target=canceled]').addEventListener('click', async event => {
        event.preventDefault();
        try {await api('billing/cancel', 'POST', {}); go('canceled');}
        catch (error) {note(main, error.message, 'bad');}
      });
    } else {
      if (member.renews) return go('billing', {}, true);
      main.querySelector('.lead').textContent = uiLabel('Your test membership ends on ') + end + '.';
    }
    return;
  }
  if (id !== 'refund') return;
  const form = main.querySelector('form');
  const paid = (await api('billing/last-paid')).order;
  const [email, order] = form.querySelectorAll('input');
  email.value = state.account.email;
  order.value = paid?.id || '';
  email.readOnly = true;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      const receipt = await api('support', 'POST', {type: 'refund', message: order.value});
      tab.put('refundReceipt', receipt.id);
      go('requested');
    } catch (error) {note(main, error.message, 'bad');}
  });
}
