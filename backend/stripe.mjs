import Stripe from 'stripe';
import {ApiError,assert,plans} from './policy.mjs';

const idOf=value=>typeof value==='string'?value:value?.id;
const validateUrl=(url,host)=>{
  assert(typeof url==='string' && new URL(url).origin==='https://'+host,502,'invalid_checkout','Stripe returned an unexpected checkout destination.');
  return url;
};

export function stripeAdapter(env,{live=false,worker=false,client}={}) {
  const prefix=live?'STRIPE_LIVE_':'STRIPE_TEST_';
  const get=name=>env[prefix+name];
  const apiKey=get('SECRET_KEY'),secret=get('WEBHOOK_SECRET'),portal=get('PORTAL_CONFIGURATION');
  const ids={monthly:get('MONTHLY_PRICE_ID'),annual:get('ANNUAL_PRICE_ID')};
  if(!apiKey || !secret || !ids.monthly || !ids.annual || (live && !portal)) return null;
  assert((live?/^(sk|rk)_live_/:/^(sk|rk)_test_/).test(apiKey) && secret.startsWith('whsec_') &&
    ids.monthly!==ids.annual && Object.values(ids).every(id=>id.startsWith('price_')),
    503,'stripe_configuration','Check your payment environment.');
  const origin=new URL(env.DREAM_INTEGRATION_ORIGIN || 'http://127.0.0.1:3016').origin;
  assert(live ? origin==='https://dreaminterpretation.online' : !['dreaminterpretation.online','www.dreaminterpretation.online'].includes(new URL(origin).hostname),
    503,'invalid_origin','Stripe environment mismatch.');
  const stripe=client??new Stripe(apiKey,{timeout:10000,maxNetworkRetries:1,...(worker?{httpClient:Stripe.createFetchHttpClient()}:{})});
  const matches=(price,plan)=>price?.id===ids[plan] && price.unit_amount===plans[plan].amount &&
    price.currency==='usd' && price.recurring?.interval===plans[plan].interval && price.recurring.interval_count===1 &&
    price.tax_behavior==='inclusive' && price.livemode===live;
  const invalid=()=>new ApiError(400,'invalid_signature','Webhook verification failed.');
  function checkEvent(event) {
    if(event.livemode!==live || typeof event.id!=='string')throw invalid();
    return event;
  }
  async function readSubscription(reference,plan) {
    const sub=await stripe.subscriptions.retrieve(reference,{expand:['latest_invoice.payments']});
    const item=sub.items.data[0];
    assert(sub.id===reference && sub.livemode===live && sub.items.data.length===1 && !sub.items.has_more &&
      item?.quantity===1 && matches(item.price,plan) && typeof sub.customer==='string',
      409,'subscription_mismatch','The subscription does not match the expected plan.');
    const invoice=sub.latest_invoice;
    const paid=invoice && typeof invoice==='object' && invoice.status==='paid' && invoice.livemode===live &&
      idOf(invoice.customer)===sub.customer && idOf(invoice.parent?.subscription_details?.subscription)===reference &&
      invoice.currency==='usd' && invoice.amount_paid===plans[plan].amount && invoice.total===plans[plan].amount &&
      !invoice.amount_paid_off_stripe && invoice.billing_reason?.startsWith('subscription');
    let refunded=false;
    if (paid) {
      const payment=invoice.payments?.data?.find(p=>p.status==='paid' && p.amount_paid===invoice.amount_paid);
      const pi=idOf(payment?.payment?.payment_intent);
      assert(pi,503,'invoice_pending','Stripe is confirming the payment.');
      const intent=await stripe.paymentIntents.retrieve(pi,{expand:['latest_charge']});
      const charge=intent.latest_charge;
      assert(intent.livemode===live && intent.status==='succeeded' && intent.currency==='usd' && intent.amount_received===invoice.amount_paid &&
        idOf(intent.customer)===sub.customer && charge?.paid && charge.livemode===live,409,'payment_mismatch','Unable to verify the subscription payment.');
      refunded=charge.refunded===true;
    }
    const canceled=['canceled','incomplete_expired'].includes(sub.status);
    return {status:canceled?'ended':refunded||sub.status!=='active'?'past_due':'active',
      renews:!sub.cancel_at_period_end && !sub.cancel_at && !canceled,refunded,
      paidPeriodEnd:paid&&!refunded?item.current_period_end*1000:null,anchor:sub.start_date*1000,
      customer:sub.customer,orderId:sub.metadata?.orderId};
  }
  return {
    provider:live?'stripe-live':'stripe-test',
    portalAvailable:Boolean(portal),
    verify(raw,signature) {
      try {return checkEvent(stripe.webhooks.constructEvent(raw,signature||'',secret));} catch {throw invalid();}
    },
    async verifyWorker(raw,signature) {
      try {return checkEvent(await stripe.webhooks.constructEventAsync(raw,signature||'',secret,undefined,Stripe.createSubtleCryptoProvider()));}
      catch {throw invalid();}
    },
    async createCheckout(order,email) {
      const price=await stripe.prices.retrieve(ids[order.plan]);
      assert(price.active && matches(price,order.plan),503,'invalid_stripe_price','The checkout price needs review.');
      const metadata={orderId:order.id,project:'dreaminterpretation.online'};
      const session=await stripe.checkout.sessions.create({
        mode:'subscription',customer_email:email,line_items:[{price:price.id,quantity:1}],
        branding_settings:{display_name:'Dream Interpreter',button_color:'#18365c'},
        custom_text:{submit:{message:'Dream Interpreter · dreaminterpretation.online · Support: support@dreaminterpretation.online'}},
        client_reference_id:order.id,metadata,subscription_data:{metadata},
        success_url:origin+'/subscription?view=pending-'+order.plan+'&order='+order.id,
        cancel_url:origin+'/subscription?view=left&order='+order.id,
        automatic_tax:{enabled:env.DREAM_STRIPE_TAX==='1'},
        billing_address_collection:'required',adaptive_pricing:{enabled:false},allowed_payment_method_types:['card'],
      },{idempotencyKey:order.id});
      assert(session.livemode===live && session.id,502,'invalid_checkout','Unexpected Stripe session.');
      return {id:session.id,url:validateUrl(session.url,'checkout.stripe.com')};
    },
    async verifiedCheckout(order) {
      const session=await stripe.checkout.sessions.retrieve(order.provider_ref,{expand:['line_items']});
      if(session.status!=='complete' || session.payment_status!=='paid')return null;
      const line=session.line_items?.data?.[0];
      assert(session.id===order.provider_ref && session.livemode===live && session.mode==='subscription' &&
        session.client_reference_id===order.id && session.metadata?.orderId===order.id && session.metadata.project==='dreaminterpretation.online' &&
        session.amount_total===order.amount && session.currency===order.currency && session.line_items?.data?.length===1 &&
        !session.line_items.has_more && line?.quantity===1 && matches(line.price,order.plan) && typeof session.subscription==='string',
        409,'order_mismatch','Stripe checkout does not match this order.');
      const sub=await readSubscription(session.subscription,order.plan);
      assert(sub.orderId===order.id && sub.customer===session.customer,409,'customer_mismatch','Unable to verify your Stripe customer.');
      assert(sub.status==='active' && sub.paidPeriodEnd,503,'stripe_payment_pending','The subscription payment has not been verified.');
      return {reference:session.subscription,customer:sub.customer,anchor:sub.anchor,end:sub.paidPeriodEnd,renews:sub.renews};
    },
    readSubscription,
    async refundSubscription(charge) {
      if(!charge.refunded || !charge.payment_intent) return null;
      const payments=await stripe.invoicePayments.list({payment:{type:'payment_intent',payment_intent:idOf(charge.payment_intent)},limit:1});
      if(!payments.data.length)return null;
      const invoice=await stripe.invoices.retrieve(idOf(payments.data[0].invoice));
      return idOf(invoice.parent?.subscription_details?.subscription);
    },
    async portal(customer) {
      assert(portal && customer,503,'portal_unavailable','Billing management is unavailable.');
      const session=await stripe.billingPortal.sessions.create({customer,configuration:portal,return_url:origin+'/account?view=billing'});
      return {url:validateUrl(session.url,'billing.stripe.com')};
    },
    async expireCheckout(id) {
      const session=await stripe.checkout.sessions.retrieve(id);
      if (session.status==='expired')return;
      assert(session.status==='open',409,'order_pending','Payment is being verified. Check your membership status.');
      await stripe.checkout.sessions.expire(id);
    },
    async cancelSubscription(id) {
      const result=await stripe.subscriptions.update(id,{cancel_at_period_end:true});
      assert(result.cancel_at_period_end,502,'cancellation_unconfirmed','Cancellation was not confirmed.');
    },
  };
}
