import {randomUUID} from 'node:crypto';
import {addMonths, agreementVersion, assert, key, minute, plans, selectsPlan} from './policy.mjs';

export function createBilling(db, {now = Date.now, local = false, stripe = null} = {}) {
  const owner = identity => {
    assert(identity.account, 401, 'sign_in_required', 'Sign in to continue.');
    return identity.account.id;
  };
  const view = row => row && {id: row.id, provider: row.provider, plan: row.plan, status: row.status,
    amount: row.amount, currency: row.currency, checkoutUrl: row.status === 'pending' ? row.url : null};
  function lookup(identity, id) {
    const order = db.get('SELECT * FROM orders WHERE id=? AND account_id=?', id, owner(identity));
    assert(order, 404, 'order_unavailable', 'This order is unavailable.');
    return order;
  }
  function latestPaid(identity) {
    return view(db.get("SELECT * FROM orders WHERE account_id=? AND status='paid' ORDER BY consent_at DESC LIMIT 1", owner(identity))) || null;
  }

  async function start(identity, payload) {
    const account = owner(identity);
    const plan = payload.plan;
    const requestKey = key(payload.requestKey);
    assert(selectsPlan(plan), 400, 'invalid_plan', 'Choose monthly or annual membership.');
    assert(payload.consent === true && payload.agreementVersion === agreementVersion, 400, 'consent_required', 'Review and agree to automatic renewal first.');
    assert(local || stripe, 503, 'checkout_unavailable', 'Checkout is currently unavailable.');
    const time = now();
    const order = db.transaction(() => {
      const existing = db.get('SELECT * FROM orders WHERE account_id=? AND request_key=?', account, requestKey);
      if (existing) {
        assert(existing.plan === plan, 409, 'idempotency_conflict', 'This request identifier has already been used.');
        return existing;
      }
      const sub = db.get('SELECT * FROM subscriptions WHERE account_id=? AND period_end>? AND status<>?', account, time, 'ended');
      assert(!sub, 409, 'active_subscription', 'Manage your existing membership from Billing.');
      db.run("UPDATE orders SET status='canceled' WHERE account_id=? AND status='pending' AND provider='local' AND consent_at<=?",
        account, time - 30 * minute);
      const pending = db.get("SELECT * FROM orders WHERE account_id=? AND status='pending'", account);
      if (pending) {
        assert(pending.plan === plan, 409, 'pending_order', 'You already have an order in progress.');
        return pending;
      }
      const id = randomUUID();
      db.run('INSERT INTO orders VALUES (?,?,?,?,?,?,NULL,NULL,?,?,?,?)',
        id, account, requestKey, plan, 'pending', stripe ? 'stripe-test' : 'local', plans[plan].amount, 'usd', agreementVersion, time);
      return lookup(identity, id);
    });
    if (order.provider === 'stripe-test' && order.status === 'pending' && !order.provider_ref) {
      assert(stripe, 503, 'checkout_unavailable', 'Checkout is currently unavailable.');
      const session = await stripe.createCheckout(order, identity.account.email);
      db.run('UPDATE orders SET provider_ref=?,url=? WHERE id=? AND status=?', session.id, session.url, order.id, 'pending');
      return view(lookup(identity, order.id));
    }
    return view(order);
  }

  function settle(order, eventId, paid) {
    return db.transaction(() => {
      if (db.get('SELECT event_id FROM provider_events WHERE event_id=?', eventId)) return;
      db.run('INSERT INTO provider_events VALUES (?,?)', eventId, now());
      const current = db.get('SELECT * FROM orders WHERE id=?', order.id);
      if (!current || current.status === 'paid') return;
      if (!paid) {
        db.run("UPDATE orders SET status='canceled' WHERE id=? AND status='pending'", order.id);
        return;
      }
      const occupied = db.get("SELECT * FROM subscriptions WHERE account_id=? AND status<>'ended' AND period_end>?", order.account_id, now());
      assert(!occupied || occupied.provider_ref === paid.reference, 409, 'active_subscription', 'The account already has an active order.');
      db.run("UPDATE orders SET status='paid' WHERE id=?", order.id);
      db.run(`INSERT INTO subscriptions VALUES (?,?,?,?,?,'active',1,?,?,?)
        ON CONFLICT(account_id) DO UPDATE SET provider=excluded.provider,provider_ref=excluded.provider_ref,
        customer_ref=excluded.customer_ref,plan=excluded.plan,status='active',renews=1,
        anchor_at=excluded.anchor_at,period_end=excluded.period_end,updated_at=excluded.updated_at`,
      order.account_id, order.provider, paid.reference, paid.customer, order.plan, paid.anchor, paid.end, now());
    });
  }

  function settleLocal(identity, id, outcome) {
    const order = lookup(identity, id);
    assert(local && order.provider === 'local', 404, 'order_unavailable', 'This order is unavailable.');
    if (order.status === 'paid') return view(order);
    assert(order.status === 'pending' && order.consent_at + 30 * minute > now(), 409, 'order_expired', 'This order is no longer open.');
    assert(outcome === 'paid' || outcome === 'failed', 400, 'invalid_outcome', 'Choose a test outcome.');
    const time = now();
    if (outcome === 'failed') db.run("UPDATE orders SET status='failed' WHERE id=? AND status='pending'", id);
    else settle(order, 'local-order:' + id, {
      reference: 'local:' + id, customer: null, anchor: time, end: addMonths(time, plans[order.plan].months),
    });
    return view(lookup(identity, id));
  }

  async function expire(identity, id) {
    const order = lookup(identity, id);
    if (order.status !== 'pending') return view(order);
    if (order.provider === 'stripe-test') {
      assert(stripe && order.provider_ref, 409, 'order_pending', 'The checkout session is still being prepared.');
      await stripe.expireCheckout(order.provider_ref,order.id);
    }
    settle(order, 'abandon-order:' + id, null);
    return view(lookup(identity, id));
  }

  async function cancel(identity) {
    const id = owner(identity);
    const plan = db.get('SELECT * FROM subscriptions WHERE account_id=?', id);
    assert(plan && plan.period_end > now() && plan.status !== 'ended', 404, 'subscription_unavailable', 'No active membership was found.');
    if (plan.provider === 'stripe-test' && plan.renews) {
      assert(stripe, 503, 'checkout_unavailable', 'The billing service is unavailable.');
      await stripe.cancelSubscription(plan.provider_ref);
    }
    db.run('UPDATE subscriptions SET renews=0,updated_at=? WHERE account_id=? AND provider_ref=?',
      now(), id, plan.provider_ref);
    return {renews: false, periodEnd: plan.period_end};
  }

  async function webhook(raw, signature) {
    assert(stripe, 404, 'webhook_unavailable', 'Webhook unavailable.');
    const event = stripe.verify(raw, signature);
    if (db.get('SELECT event_id FROM provider_events WHERE event_id=?', event.id)) return;
    const object = event.data.object;
    if (['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.expired'].includes(event.type)) {
      const order = db.get("SELECT * FROM orders WHERE provider_ref=? AND provider='stripe-test'", object.id);
      if (!order) {
        const creating = typeof object.metadata?.orderId === 'string' &&
          db.get("SELECT id FROM orders WHERE id=? AND provider='stripe-test' AND provider_ref IS NULL", object.metadata.orderId);
        assert(!creating, 503, 'checkout_link_pending', 'Checkout is being linked.');
        return;
      }
      if (event.type === 'checkout.session.expired') return settle(order, event.id, null);
      const completed = await stripe.verifiedCheckout(order);
      if (completed) settle(order, event.id, completed);
      return;
    }
    if (event.type === 'checkout.session.async_payment_failed') {
      db.transaction(() => {
        if (!db.run('INSERT OR IGNORE INTO provider_events VALUES (?,?)', event.id, now()).changes) return;
        db.run("UPDATE orders SET status='failed' WHERE provider_ref=? AND provider='stripe-test' AND status='pending'", object.id);
      });
      return;
    }
    if (['invoice.paid','invoice.payment_failed','customer.subscription.updated','customer.subscription.deleted'].includes(event.type)) {
      const reference = event.type.startsWith('invoice.') ? object.parent?.subscription_details?.subscription : object.id;
      if (typeof reference !== 'string') return;
      const existing = db.get("SELECT * FROM subscriptions WHERE provider_ref=? AND provider='stripe-test'", reference);
      if (!existing) return;
      const current = await stripe.readSubscription(reference, existing.plan);
      db.transaction(() => {
        if (!db.run('INSERT OR IGNORE INTO provider_events VALUES (?,?)', event.id, now()).changes) return;
        db.run(`UPDATE subscriptions SET status=?,renews=?,period_end=MAX(period_end,?),updated_at=? WHERE provider_ref=?`,
          current.status, Number(current.renews), current.paidPeriodEnd || existing.period_end, now(), reference);
      });
    }
  }
  return {start, status: (identity, id) => view(lookup(identity,id)), latestPaid, settleLocal, expire, cancel, webhook};
}
