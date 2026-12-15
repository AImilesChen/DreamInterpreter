import {addMonths, agreementVersion, assert, key, minute, plans, selectsPlan} from '../backend/policy.mjs';

export function createD1Billing(db,{now=Date.now,local=false,stripe=null}={}) {
  const owner = identity => {
    assert(identity.account,401,'sign_in_required','Sign in to continue.');
    return identity.account.id;
  };
  function view(row) {
    return row ? {id:row.id,provider:row.provider,plan:row.plan,status:row.status,amount:row.amount,
      currency:row.currency,checkoutUrl:row.status==='pending'?row.url:null} : null;
  }
  async function lookup(identity,id) {
    const order = await db.one('SELECT * FROM orders WHERE id=? AND account_id=?',key(id),owner(identity));
    assert(order,404,'order_unavailable','This order is unavailable.');
    return order;
  }
  async function start(identity,payload) {
    const account = owner(identity);
    const plan = payload.plan;
    const request = key(payload.requestKey);
    assert(selectsPlan(plan),400,'invalid_plan','Choose monthly or annual membership.');
    assert(payload.consent===true && payload.agreementVersion===agreementVersion,
      400,'consent_required','Review and agree to automatic renewal first.');
    assert(local||stripe,503,'checkout_unavailable','Checkout is currently unavailable.');
    const time = now();
    const provider = stripe?'stripe-test':'local';
    await db.batch([
      ["UPDATE orders SET status='canceled' WHERE provider='local' AND status='pending' AND account_id=? AND consent_at<=?",account,time-30*minute],
      [`INSERT OR IGNORE INTO orders(id,account_id,request_key,plan,status,provider,amount,currency,agreement_version,consent_at)
        SELECT ?,?,?,?,'pending',?,?,'usd',?,?
        WHERE NOT EXISTS (SELECT 1 FROM subscriptions WHERE account_id=? AND period_end>? AND status<>'ended')`,
        crypto.randomUUID(),account,request,plan,provider,plans[plan].amount,agreementVersion,time,account,time],
    ]);
    const order = await db.one('SELECT * FROM orders WHERE account_id=? AND request_key=?',account,request) ||
      await db.one("SELECT * FROM orders WHERE account_id=? AND status='pending'",account);
    assert(order,409,'active_subscription','Manage your existing membership from Billing.');
    assert(order.plan===plan,409,'order_conflict','You already have an order for a different plan.');
    if (order.provider==='stripe-test' && order.status==='pending' && !order.provider_ref) {
      assert(stripe,503,'checkout_unavailable','Checkout is currently unavailable.');
      const session = await stripe.createCheckout(order,identity.account.email);
      await db.exec("UPDATE orders SET provider_ref=?,url=? WHERE id=? AND status='pending' AND provider_ref IS NULL",
        session.id,session.url,order.id);
      return view(await lookup(identity,order.id));
    }
    return view(order);
  }

  async function settle(order,eventId,paid) {
    if (!paid) {
      await db.batch([
        [`UPDATE orders SET status='canceled' WHERE id=? AND status='pending'
          AND NOT EXISTS (SELECT 1 FROM provider_events WHERE event_id=?)`,order.id,eventId],
        ['INSERT OR IGNORE INTO provider_events VALUES (?,?)',eventId,now()],
      ]);
      return;
    }
    const time = now();
    await db.batch([
      [`INSERT INTO subscriptions(account_id,provider,provider_ref,customer_ref,plan,status,renews,anchor_at,period_end,updated_at)
        SELECT account_id,provider,?,?,plan,'active',1,?,?,? FROM orders
        WHERE id=? AND status='pending' AND NOT EXISTS (SELECT 1 FROM provider_events WHERE event_id=?)
        ON CONFLICT(account_id) DO UPDATE SET provider=excluded.provider,provider_ref=excluded.provider_ref,
          customer_ref=excluded.customer_ref,plan=excluded.plan,status='active',renews=1,
          anchor_at=excluded.anchor_at,period_end=excluded.period_end,updated_at=excluded.updated_at
        WHERE subscriptions.status='ended' OR subscriptions.period_end<=?`,
        paid.reference,paid.customer,paid.anchor,paid.end,time,order.id,eventId,time],
      [`UPDATE orders SET status='paid' WHERE id=? AND status='pending'
        AND EXISTS (SELECT 1 FROM subscriptions WHERE account_id=orders.account_id AND provider_ref=?)`,order.id,paid.reference],
      [`INSERT OR IGNORE INTO provider_events SELECT ?,? FROM orders WHERE id=? AND status='paid'`,eventId,time,order.id],
    ]);
    const confirmed = await db.one('SELECT status FROM orders WHERE id=?',order.id);
    assert(confirmed?.status==='paid',409,'order_not_confirmed','The order could not be confirmed.');
  }

  async function settleLocal(identity,id,outcome) {
    const order = await lookup(identity,id);
    assert(local && order.provider==='local',404,'order_unavailable','This order is unavailable.');
    if (order.status==='paid') return view(order);
    const time = now();
    assert(order.status==='pending' && order.consent_at+30*minute>time,409,'order_expired','This order is no longer open.');
    assert(['paid','failed'].includes(outcome),400,'invalid_outcome','Choose a test outcome.');
    if (outcome==='failed') await db.exec("UPDATE orders SET status='failed' WHERE id=? AND status='pending'",id);
    else await settle(order,'local-order:'+id,{reference:'local:'+id,customer:null,anchor:time,end:addMonths(time,plans[order.plan].months)});
    return view(await lookup(identity,id));
  }

  async function expire(identity,id) {
    const order = await lookup(identity,id);
    if (order.status!=='pending') return view(order);
    if (order.provider==='stripe-test') {
      assert(stripe && order.provider_ref,409,'order_pending','The checkout session is still being prepared.');
      await stripe.expireCheckout(order.provider_ref);
    }
    await settle(order,'abandon-order:'+id,null);
    return view(await lookup(identity,id));
  }

  async function cancel(identity) {
    const account = owner(identity);
    const member = await db.one('SELECT * FROM subscriptions WHERE account_id=?',account);
    assert(member && member.period_end>now() && member.status!=='ended',404,'subscription_unavailable','No active membership was found.');
    if (member.provider==='stripe-test' && member.renews) {
      assert(stripe,503,'checkout_unavailable','The billing service is unavailable.');
      await stripe.cancelSubscription(member.provider_ref);
    }
    await db.exec('UPDATE subscriptions SET renews=0,updated_at=? WHERE account_id=? AND provider_ref=?',now(),account,member.provider_ref);
    return {renews:false,periodEnd:member.period_end};
  }
  async function webhook(raw,signature) {
    assert(stripe,404,'webhook_unavailable','Webhook unavailable.');
    const event = await stripe.verifyWorker(raw,signature);
    if (await db.one('SELECT event_id FROM provider_events WHERE event_id=?',event.id)) return;
    const object=event.data.object;
    const checkoutEvents=['checkout.session.completed','checkout.session.async_payment_succeeded',
      'checkout.session.expired','checkout.session.async_payment_failed'];
    if (checkoutEvents.includes(event.type)) {
      const order=await db.one("SELECT * FROM orders WHERE provider_ref=? AND provider='stripe-test'",object.id);
      if (!order) {
        const linking=typeof object.metadata?.orderId==='string' &&
          await db.one("SELECT id FROM orders WHERE id=? AND provider='stripe-test' AND provider_ref IS NULL",object.metadata.orderId);
        assert(!linking,503,'checkout_link_pending','Checkout is being linked.');
        return;
      }
      if (event.type==='checkout.session.expired') return settle(order,event.id,null);
      if (event.type==='checkout.session.async_payment_failed') {
        await db.batch([
          ["UPDATE orders SET status='failed' WHERE id=? AND status='pending' AND NOT EXISTS (SELECT 1 FROM provider_events WHERE event_id=?)",order.id,event.id],
          ['INSERT OR IGNORE INTO provider_events VALUES (?,?)',event.id,now()],
        ]);
        return;
      }
      const verified=await stripe.verifiedCheckout(order);
      if (verified) await settle(order,event.id,verified);
      return;
    }
    const updates=['invoice.paid','invoice.payment_failed','customer.subscription.updated','customer.subscription.deleted'];
    if (!updates.includes(event.type)) return;
    const reference=event.type.startsWith('invoice.') ? object.parent?.subscription_details?.subscription : object.id;
    if (typeof reference!=='string') return;
    const existing=await db.one("SELECT * FROM subscriptions WHERE provider_ref=? AND provider='stripe-test'",reference);
    if (!existing) return;
    const current=await stripe.readSubscription(reference,existing.plan);
    await db.batch([
      [`UPDATE subscriptions SET status=?,renews=?,period_end=MAX(period_end,?),updated_at=? WHERE provider_ref=?
        AND NOT EXISTS (SELECT 1 FROM provider_events WHERE event_id=?)`,
        current.status,Number(current.renews),current.paidPeriodEnd||existing.period_end,now(),reference,event.id],
      ['INSERT OR IGNORE INTO provider_events VALUES (?,?)',event.id,now()],
    ]);
  }

  return {start,cancel,webhook,expire,settleLocal,
    async status(identity,id) {return view(await lookup(identity,id));},
    async latestPaid(identity) {return view(await db.one("SELECT * FROM orders WHERE account_id=? AND status='paid' ORDER BY consent_at DESC LIMIT 1",owner(identity)));}};
}
