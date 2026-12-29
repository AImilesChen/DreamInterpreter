import {addMonths, agreementVersion, annualTrialDays, trialAgreement, assert, key, minute, plans, selectsPlan} from '../backend/policy.mjs';

// A completed annual checkout includes a settled zero-value trial invoice.
const priorAnnual = "SELECT 1 FROM orders WHERE account_id=? AND plan='annual' AND status='paid'";
export async function eligibleForAnnualTrial(db,account) {
  return !await db.one(priorAnnual,account);
}

export function createD1Billing(db,{now=Date.now,local=false,stripe=null,production=false}={}) {
  const provider=stripe?.provider || (stripe?'stripe-test':'local');
  const enabled=production?provider==='stripe-live':local||provider==='stripe-test';
  const owner = identity => {
    assert(identity.account,401,'sign_in_required','Sign in to continue.');
    return identity.account.id;
  };
  function view(row) {
    return row ? {id:row.id,provider:row.provider,plan:row.plan,status:row.status==='paid' && row.amount===0?'trialing':row.status,amount:row.amount,
      currency:row.currency,checkoutUrl:row.status==='pending'?row.url:null} : null;
  }
  async function lookup(identity,id) {
    const order = await db.one('SELECT * FROM orders WHERE id=? AND account_id=?',key(id),owner(identity));
    assert(order,404,'order_unavailable','This order is unavailable.');
    return order;
  }
  async function start(identity,payload,replacing=false) {
    const account = owner(identity);
    const plan = payload.plan;
    if (payload.expectedOwner!==undefined) assert(payload.expectedOwner===account,409,'account_changed','Your account changed. Review the subscription again.');
    const request = key(payload.requestKey);
    assert(selectsPlan(plan),400,'invalid_plan','Choose monthly or annual membership.');
    assert(payload.consent===true && payload.agreementVersion===agreementVersion,
      400,'consent_required','Review and agree to automatic renewal first.');
    assert(enabled,503,'checkout_unavailable','Checkout is currently unavailable.');
    const trial=Boolean(stripe) && plan==='annual' && await eligibleForAnnualTrial(db,account);
    const version=trial?trialAgreement:agreementVersion;
    assert((payload.trialDays??0)===(trial?annualTrialDays:0),409,'trial_changed',
      'Your trial eligibility changed. Refresh and review the amount due before continuing.');
    const time = now();
    await db.batch([
      ["UPDATE orders SET status='canceled' WHERE provider='local' AND status='pending' AND account_id=? AND consent_at<=?",account,time-30*minute],
      [`INSERT OR IGNORE INTO orders(id,account_id,request_key,plan,status,provider,amount,currency,agreement_version,consent_at)
        SELECT ?,?,?,?,'pending',?,?,'usd',?,?
        WHERE NOT EXISTS (SELECT 1 FROM subscriptions WHERE account_id=? AND status<>'ended' AND (period_end>? OR renews=1))
          AND (?=0 OR NOT EXISTS (${priorAnnual}))`,
        crypto.randomUUID(),account,request,plan,provider,trial?0:plans[plan].amount,version,time,account,time,Number(trial),account],
    ]);
    const order = await db.one('SELECT * FROM orders WHERE account_id=? AND request_key=?',account,request) ||
      await db.one("SELECT * FROM orders WHERE account_id=? AND status='pending'",account);
    assert(order,409,'active_subscription','Manage your existing membership from Billing.');
    const sameOffer=order.plan===plan && order.agreement_version===version && order.currency==='usd' &&
      (order.status!=='pending' || order.amount===(trial?0:plans[plan].amount));
    // Only a fresh, account-bound selection may replace a different checkout.
    // Keep the pending row locked until Stripe confirms the old URL is unusable.
    if (!replacing && stripe && order.provider===provider && order.status==='pending' &&
        order.provider_ref && order.request_key!==request && payload.expectedOwner===account && payload.replacePending===true) {
      const status=await stripe.pendingCheckout(order.provider_ref,order.id,!sameOffer);
      if(status==='expired'){
        await settle(order,'abandon-order:'+order.id,null);
        // Recheck trial eligibility, subscriptions and the unique pending slot.
        return start(identity,payload,true);
      }
    }
    assert(order.provider===provider && sameOffer,
      409,'order_conflict','Another checkout is being prepared. Wait a moment and try again.');
    if (order.provider!=='local' && order.status==='pending' && !order.provider_ref) {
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
        SELECT account_id,provider,?,?,plan,'active',?,?,?,? FROM orders
        WHERE id=? AND status='pending' AND NOT EXISTS (SELECT 1 FROM provider_events WHERE event_id=?)
        ON CONFLICT(account_id) DO UPDATE SET provider=excluded.provider,provider_ref=excluded.provider_ref,
          customer_ref=excluded.customer_ref,plan=excluded.plan,status='active',renews=excluded.renews,
          anchor_at=excluded.anchor_at,period_end=excluded.period_end,updated_at=excluded.updated_at
        WHERE subscriptions.status='ended' OR subscriptions.period_end<=?`,
        paid.reference,paid.customer,Number(paid.renews!==false),paid.anchor,paid.end,time,order.id,eventId,time],
      [`UPDATE orders SET status='paid',amount=? WHERE id=? AND status='pending'
        AND EXISTS (SELECT 1 FROM subscriptions WHERE account_id=orders.account_id AND provider_ref=?)`,paid.trialing?0:plans[order.plan].amount,order.id,paid.reference],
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
    if (order.provider!=='local') {
      assert(order.provider===provider,404,'order_unavailable','This order is unavailable.');
      assert(stripe && order.provider_ref,409,'order_pending','The checkout session is still being prepared.');
      await stripe.expireCheckout(order.provider_ref,order.id);
    }
    await settle(order,'abandon-order:'+id,null);
    return view(await lookup(identity,id));
  }

  async function cancel(identity,expectedSubscription) {
    const account = owner(identity);
    const member = await db.one('SELECT * FROM subscriptions WHERE account_id=?',account);
    assert(member && member.provider===provider && member.status!=='ended',404,'subscription_unavailable','No active membership was found.');
    if(expectedSubscription!==undefined) assert(expectedSubscription===member.updated_at,409,'subscription_changed','Please reload Billing and review the latest subscription status.');
    if (member.provider!=='local' && member.renews) {
      assert(stripe,503,'checkout_unavailable','The billing service is unavailable.');
      await stripe.cancelSubscription(member.provider_ref);
    }
    await db.exec('UPDATE subscriptions SET renews=0,updated_at=? WHERE account_id=? AND provider_ref=?',now(),account,member.provider_ref);
    return {renews:false,periodEnd:member.period_end};
  }
  async function webhook(raw,signature) {
    assert(stripe && enabled,404,'webhook_unavailable','Webhook unavailable.');
    const event = await stripe.verifyWorker(raw,signature);
    if (await db.one('SELECT event_id FROM provider_events WHERE event_id=?',event.id)) return;
    const object=event.data.object;
    // A shared Stripe account delivers events for every site to this endpoint.
    const project=object.metadata?.project ?? object.parent?.subscription_details?.metadata?.project;
    if (project && project!=='dreaminterpretation.online') return;
    if (event.type==='charge.refunded' && (!object.refunded || typeof object.customer!=='string' ||
        !await db.one('SELECT 1 FROM subscriptions WHERE provider=? AND customer_ref=?',provider,object.customer))) return;
    const checkoutEvents=['checkout.session.completed','checkout.session.async_payment_succeeded',
      'checkout.session.expired','checkout.session.async_payment_failed'];
    if (checkoutEvents.includes(event.type)) {
      const order=await db.one('SELECT * FROM orders WHERE provider_ref=? AND provider=?',object.id,provider);
      if (!order) {
        const linking=typeof object.metadata?.orderId==='string' &&
          await db.one('SELECT id FROM orders WHERE id=? AND provider=? AND provider_ref IS NULL',object.metadata.orderId,provider);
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
    const updates=['invoice.paid','invoice.payment_failed','customer.subscription.updated','customer.subscription.deleted','charge.refunded'];
    if (!updates.includes(event.type)) return;
    const invoice=event.type.startsWith('invoice.');
    const reference=event.type==='charge.refunded' ? await stripe.refundSubscription(object) :
      invoice ? object.parent?.subscription_details?.subscription : object.id;
    if (typeof reference!=='string') return;
    const existing=await db.one('SELECT * FROM subscriptions WHERE provider_ref=? AND provider=?',reference,provider);
    if (!existing) {
      // Stripe can deliver the paid invoice before Checkout's completion event.
      const orderId=invoice && object.parent?.subscription_details?.metadata?.orderId;
      if (event.type!=='invoice.paid' || typeof orderId!=='string') return;
      const order=await db.one("SELECT * FROM orders WHERE id=? AND provider=? AND status='pending'",orderId,provider);
      if (!order) return;
      assert(order.provider_ref,503,'checkout_link_pending','Checkout is being linked.');
      const paid=await stripe.verifiedCheckout(order);
      assert(paid && paid.reference===reference,503,'invoice_pending','Payment confirmation pending.');
      return settle(order,event.id,paid);
    }
    const current=await stripe.readSubscription(reference,existing.plan);
    assert(current.customer===existing.customer_ref,409,'customer_mismatch','The customer does not match this subscription.');
    // Keep already-paid access until its boundary on an unpaid renewal. No new
    // period can be granted by a redirect, a failure, or a stale webhook body.
    const wasTrial=existing.plan==='annual' && existing.anchor_at===existing.period_end;
    if(current.trialEnd){
      assert(current.trialEnd===existing.anchor_at,409,'trial_changed','Unexpected trial end date.');
      if(!wasTrial)return;
    }
    const status=current.status==='past_due' && !wasTrial && existing.period_end>now() && !current.refunded && existing.status==='active'
      ? 'active':current.status;
    const stamp=Math.max(now(),existing.updated_at+1);
    await db.batch([
      [`UPDATE subscriptions SET status=?,renews=?,period_end=MAX(period_end,?),updated_at=? WHERE provider_ref=? AND updated_at=?
        AND NOT EXISTS (SELECT 1 FROM provider_events WHERE event_id=?)`,
        status,Number(current.renews),current.paidPeriodEnd||existing.period_end,stamp,reference,existing.updated_at,event.id],
      ['INSERT OR IGNORE INTO provider_events SELECT ?,? WHERE changes()=1',event.id,now()],
      ...(current.paidPeriodEnd && current.orderId ? [[
        `UPDATE orders SET amount=? WHERE id=? AND account_id=? AND agreement_version=? AND status='paid'
         AND amount=0 AND EXISTS (SELECT 1 FROM provider_events WHERE event_id=?)`,
        plans.annual.amount,current.orderId,existing.account_id,trialAgreement,event.id,
      ]] : []),
    ]);
    assert(await db.one('SELECT event_id FROM provider_events WHERE event_id=?',event.id),503,'update_pending','Retry subscription update.');
  }

  async function portal(identity,locale) {
    const member=await db.one('SELECT customer_ref FROM subscriptions WHERE account_id=? AND provider=?',owner(identity),provider);
    assert(enabled && stripe && member?.customer_ref,404,'portal_unavailable','No Stripe billing account was found.');
    return stripe.portal(member.customer_ref,locale);
  }
  async function pending(identity,{verify=false}={}) {
    const row=await db.one("SELECT * FROM orders WHERE account_id=? AND provider=? AND status='pending'",owner(identity),provider);
    const order=view(row);
    if(!verify || !row || !stripe)return order;
    // A completed Checkout may still be waiting for its webhook. Never offer
    // another payment or expire the session just because D1 says pending.
    if(!row.provider_ref)return {...order,checkoutState:'preparing',checkoutUrl:null};
    let checkoutState;
    try {
      checkoutState=await stripe.pendingCheckout(row.provider_ref,row.id,false);
    }catch(error){
      if(error.code!=='order_pending')throw error;
      checkoutState='processing';
    }
    return {...order,checkoutState,checkoutUrl:checkoutState==='open'?order.checkoutUrl:null};
  }
  return {enabled,start,cancel,webhook,expire,settleLocal,portal,pending,
    async status(identity,id) {return view(await lookup(identity,id));},
    async latestPaid(identity) {return view(await db.one("SELECT * FROM orders WHERE account_id=? AND status='paid' AND amount>0 ORDER BY consent_at DESC LIMIT 1",owner(identity)));}};
}
