import Stripe from 'stripe';
import {ApiError, assert, plans} from './policy.mjs';

export function stripeTestAdapter(env = process.env, {worker = false} = {}) {
  if (!env.STRIPE_TEST_SECRET_KEY || !env.STRIPE_TEST_WEBHOOK_SECRET ||
      !env.STRIPE_TEST_MONTHLY_PRICE_ID || !env.STRIPE_TEST_ANNUAL_PRICE_ID) return null;
  assert(/^(sk|rk)_test_/.test(env.STRIPE_TEST_SECRET_KEY), 503, 'stripe_test_required', 'Stripe must use test credentials.');
  const secret = env.STRIPE_TEST_WEBHOOK_SECRET;
  const origin = new URL(env.DREAM_INTEGRATION_ORIGIN || 'http://127.0.0.1:3016').origin;
  const stripe = new Stripe(env.STRIPE_TEST_SECRET_KEY, {timeout: 10_000, maxNetworkRetries: 1,
    ...(worker ? {httpClient: Stripe.createFetchHttpClient()} : {})});
  const ids = {monthly: env.STRIPE_TEST_MONTHLY_PRICE_ID, annual: env.STRIPE_TEST_ANNUAL_PRICE_ID};
  const matches = (price, plan) => price.id === ids[plan] && price.unit_amount === plans[plan].amount &&
    price.currency === 'usd' && price.recurring?.interval === plans[plan].interval &&
    price.recurring?.interval_count === 1 && !price.livemode;

  async function readSubscription(reference, plan) {
    const sub = await stripe.subscriptions.retrieve(reference, {expand: ['latest_invoice']});
    const [item] = sub.items.data;
    assert(!sub.livemode && sub.items.data.length === 1 && item?.quantity === 1 && matches(item.price, plan),
      409, 'subscription_mismatch', 'The subscription does not match the expected plan.');
    const invoice = sub.latest_invoice;
    const paid = invoice && typeof invoice !== 'string' && invoice.status === 'paid' &&
      invoice.currency === 'usd' && invoice.amount_paid >= plans[plan].amount;
    return {status: sub.status === 'active' ? 'active' : sub.status === 'past_due' ? 'past_due' : 'ended',
      renews: !sub.cancel_at_period_end && !sub.cancel_at && sub.status !== 'canceled',
      paidPeriodEnd: paid ? item.current_period_end * 1000 : null,
      anchor: sub.start_date * 1000, customer: sub.customer};
  }

  return {
    async verifyWorker(raw, signature) {
      try {
        const event = await stripe.webhooks.constructEventAsync(raw, signature || '', secret,
          undefined, Stripe.createSubtleCryptoProvider());
        if (event.livemode) throw new Error('Only sandbox events are accepted.');
        return event;
      } catch {
        throw new ApiError(400, 'invalid_signature', 'Webhook verification failed.');
      }
    },
    async createCheckout(order, email) {
      const price = await stripe.prices.retrieve(ids[order.plan]);
      assert(price.active && matches(price, order.plan), 503, 'invalid_stripe_price', 'The checkout price needs review.');
      const success = origin + '/subscription?view=pending-' + order.plan + '&order=' + order.id;
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer_email: email,
        line_items: [{price: price.id, quantity: 1}],
        client_reference_id: order.id,
        metadata: {orderId: order.id},
        success_url: success,
        cancel_url: origin + '/subscription?view=left&order=' + order.id,
        adaptive_pricing: {enabled: false},
        payment_method_types: ['card'],
      }, {idempotencyKey: order.id});
      return {id: session.id, url: session.url};
    },
    verify(raw, signature) {
      try {
        const event = stripe.webhooks.constructEvent(raw, signature || '', secret);
        if (event.livemode) throw new Error('Only sandbox events are accepted.');
        return event;
      } catch {
        throw new ApiError(400, 'invalid_signature', 'Webhook verification failed.');
      }
    },
    async verifiedCheckout(order) {
      const session = await stripe.checkout.sessions.retrieve(order.provider_ref, {expand: ['line_items']});
      if (session.status !== 'complete' || session.payment_status !== 'paid') return null;
      const [line] = session.line_items?.data || [];
      assert(!session.livemode && session.mode === 'subscription' && session.client_reference_id === order.id &&
        session.amount_total === order.amount && session.currency === order.currency &&
        session.line_items?.data.length === 1 && line?.quantity === 1 && line.price && matches(line.price, order.plan) &&
        typeof session.subscription === 'string', 409, 'order_mismatch', 'The Stripe order does not match the saved agreement.');
      const sub = await readSubscription(session.subscription, order.plan);
      assert(sub.status === 'active' && sub.paidPeriodEnd, 409, 'stripe_payment_pending', 'The subscription payment has not been verified.');
      return {reference: session.subscription, customer: sub.customer, anchor: sub.anchor, end: sub.paidPeriodEnd};
    },
    readSubscription,
    expireCheckout: id => stripe.checkout.sessions.expire(id),
    async cancelSubscription(id) {
      const result = await stripe.subscriptions.update(id, {cancel_at_period_end: true});
      assert(result.cancel_at_period_end, 502, 'cancellation_unconfirmed', 'Cancellation was not confirmed.');
    },
  };
}
