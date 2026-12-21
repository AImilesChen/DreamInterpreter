import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import Stripe from 'stripe';
import {openDatabase} from '../backend/db.mjs';
import {createService} from '../backend/service.mjs';
import {createBilling} from '../backend/billing.mjs';
import {makeHandler} from '../backend/http.mjs';
import {stripeTestAdapter} from '../backend/stripe-test.mjs';
import {agreementVersion} from '../backend/policy.mjs';
import {sampleInterpretation} from '../backend/fixtures.mjs';

const origin = 'http://127.0.0.1:3016';
function setup(t, options = {}) {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  let time = Date.UTC(2026, 0, 31, 13);
  const config = {local: true, ...options, now: () => time};
  const service = createService(db, config);
  const billing = createBilling(db, config);
  const guest = () => service.identify();
  const authenticate = async (identity = guest(), email = 'reader@example.test') => {
    const link = await service.requestLogin(identity, email);
    const token = service.finishLogin(identity, link.localToken);
    return {identity: service.identify(identity.visitor, token), token, link};
  };
  return {db,service,billing,guest,authenticate,clock: value => {time = value;},
    handle: makeHandler({service,billing,origin,local:true})};
}
const dream = requestKey => ({requestKey: requestKey || randomUUID(), dream: 'I saw a rowboat at a station.'});
const checkout = plan => ({plan, requestKey: randomUUID(), consent: true, agreementVersion});

test('migration reopens the database with the same persistent account and journal', async t => {
  const folder = mkdtempSync(join(tmpdir(),'dream-integration-'));
  const file = join(folder,'test.sqlite');
  let db = openDatabase(file);
  t.after(() => {db.close(); rmSync(folder,{recursive:true,force:true});});
  let service = createService(db,{local:true});
  const guest = service.identify();
  const login = await service.requestLogin(guest,'persistent@example.test');
  const token = service.finishLogin(guest,login.localToken);
  const identity = service.identify(guest.visitor,token);
  const entry = service.writeEntry(identity,null,{description:'A sample persistent entry'});
  db.close();
  db = openDatabase(file);
  service = createService(db,{local:true});
  const restored = service.identify(guest.visitor,token);
  assert.equal(service.getEntry(restored,entry.id).description,'A sample persistent entry');
  assert.equal(db.get('SELECT count(*) AS n FROM migrations').n,1);
});
test('HTTP requires same origin for mutations and rejects access without the session', async t => {
  const {handle} = setup(t);
  const request = new Request(origin + '/api/journal', {method:'POST', headers: {'Content-Type':'application/json'}, body:'{}'});
  assert.equal((await handle(request, ['journal'])).status, 403);
  const journal = await handle(new Request(origin + '/api/journal'), ['journal']);
  assert.equal(journal.status, 401);
  assert.equal(journal.headers.get('cache-control'), 'private, no-store');
  const session = await handle(new Request(origin + '/api/session'), ['session']);
  assert.match(session.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
});
test('one-time link transfers private guest result to the verified account', async t => {
  const {service,guest,authenticate} = setup(t);
  const visitor = guest();
  const other = guest();
  const result = await service.interpret(visitor, dream());
  assert.equal(result.status, 'ready');
  assert.throws(() => service.getResult(other,result.id), {status:404});
  assert.throws(() => service.saveResult(visitor,result.id), {status:401});
  const {identity,token,link} = await authenticate(visitor);
  assert.throws(() => service.finishLogin(visitor,link.localToken), {code:'invalid_login'});
  assert.throws(() => service.getResult(visitor,result.id), {status:404});
  assert.equal(service.getResult(identity,result.id).id, result.id);
  const saved = service.saveResult(identity,result.id);
  assert.equal(service.saveResult(identity,result.id).id, saved.id);
  const foreign = (await authenticate(other,'other@example.test')).identity;
  assert.throws(() => service.getEntry(foreign,saved.id), {status:404});
  assert.throws(() => service.writeEntry(foreign,saved.id,{description:'sample'}), {status:404});
  assert.throws(() => service.deleteEntry(foreign,saved.id), {status:404});
  service.deleteEntry(identity,saved.id);
  assert.throws(() => service.getResult(identity,result.id), {status:404});
  assert.equal(service.status(identity).allowance.remaining,0);
  service.clearSession(token);
  assert.equal(service.identify(visitor.visitor,token).account,null);
});
test('reservation is atomic, duplicate request is readable, and provider failure releases capacity', async t => {
  let release;
  let calls = 0;
  const system = setup(t, {model: input => {
    calls++;
    if (calls === 1) return new Promise((_resolve,reject) => {release = reject;});
    return sampleInterpretation(input);
  }});
  const {service,guest} = system;
  const visitor = guest();
  const first = dream();
  const work = service.interpret(visitor,first);
  const duplicate = await service.interpret(visitor,first);
  assert.equal(duplicate.status,'processing');
  await assert.rejects(service.interpret(visitor,dream()), {code:'free_used'});
  await assert.rejects(service.interpret(visitor,{...first,dream:'Different dream'}), {code:'idempotency_conflict'});
  release(new Error('fixture provider error'));
  assert.equal((await work).status,'failed');
  assert.equal(service.status(visitor).allowance.remaining,1);
  const retry = await service.interpret(visitor,dream());
  assert.equal(retry.status,'ready');
  assert.equal(service.getRequestResult(visitor,first.requestKey).status,'failed');
  assert.equal(service.status(visitor).allowance.remaining,0);
});
test('annual plan has unlimited readings, with separate cancellation and refund request', async t => {
  const {service,billing,authenticate,clock} = setup(t);
  const {identity} = await authenticate();
  const request = checkout('annual');
  await assert.rejects(billing.start(identity,{...request,consent:false}), {code:'consent_required'});
  const pending = await billing.start(identity,request);
  assert.equal(pending.amount,3999);
  assert.equal((await billing.start(identity,request)).id,pending.id);
  assert.equal(service.membership(identity),null);
  const paid = billing.settleLocal(identity,pending.id,'paid');
  billing.settleLocal(identity,pending.id,'paid');
  assert.equal(paid.status,'paid');
  assert.equal(service.status(identity).allowance.unlimited,true);
  await service.interpret(identity,dream());
  assert.equal(service.status(identity).allowance.unlimited,true);
  clock(Date.UTC(2026,1,28,13));
  assert.equal(service.status(identity).allowance.unlimited,true);
  assert.equal((await billing.cancel(identity)).renews,false);
  const request1 = service.support(identity,{type:'refund',message:paid.id});
  assert.equal(service.support(identity,{type:'refund',message:paid.id}).id,request1.id);
  assert.equal(billing.status(identity,paid.id).status,'paid');
  const stranger = (await authenticate(undefined,'foreign@example.test')).identity;
  assert.throws(() => billing.status(stranger,paid.id), {status:404});
  assert.throws(() => service.staffReview(stranger,{scope:'lexicon',action:'review'}), {status:403});
});
test('monthly failure and abandoned local orders grant no membership', async t => {
  const {billing,service,authenticate} = setup(t);
  const {identity} = await authenticate();
  const order = await billing.start(identity,checkout('monthly'));
  assert.equal(order.amount,499);
  assert.equal(billing.settleLocal(identity,order.id,'failed').status,'failed');
  assert.equal(service.membership(identity),null);
  const second = await billing.start(identity,checkout('monthly'));
  assert.equal((await billing.expire(identity,second.id)).status,'canceled');
  assert.throws(() => billing.settleLocal(identity,second.id,'paid'), {code:'order_expired'});
});
test('Stripe SDK rejects unsigned and live webhook payloads before processing', () => {
  const client = stripeTestAdapter({STRIPE_TEST_SECRET_KEY:'sk_test_fixture',STRIPE_TEST_WEBHOOK_SECRET:'whsec_fixture',
    STRIPE_TEST_MONTHLY_PRICE_ID:'price_monthly_fixture',STRIPE_TEST_ANNUAL_PRICE_ID:'price_annual_fixture'});
  const wire = {id:'evt_fixture',livemode:false};
  const raw = JSON.stringify(wire);
  const sdk = new Stripe('sk_test_fixture');
  const sign = payload => sdk.webhooks.generateTestHeaderString({payload,secret:'whsec_fixture'});
  assert.equal(client.verify(raw,sign(raw)).id,'evt_fixture');
  assert.throws(() => client.verify(raw,'invalid'), {code:'invalid_signature'});
  const live = JSON.stringify({...wire,livemode:true});
  assert.throws(() => client.verify(live,sign(live)), {code:'invalid_signature'});
});
test('Stripe fixture event only activates a verified order once', async t => {
  let verified = false;
  const stripe = {
    createCheckout: async () => ({id:'cs_fixture',url:'https://checkout.stripe.com/fixture'}),
    verify: raw => JSON.parse(raw),
    verifiedCheckout: async () => verified ? {reference:'sub_fixture',customer:'cus_fixture',
      anchor:Date.UTC(2026,0,31,13),end:Date.UTC(2026,1,28,13)} : null,
  };
  const {billing,service,authenticate,db} = setup(t,{stripe});
  const {identity} = await authenticate();
  const order = await billing.start(identity,checkout('monthly'));
  assert.equal(order.provider,'stripe-test');
  const event = JSON.stringify({id:'evt_checkout',type:'checkout.session.completed',data:{object:{id:'cs_fixture'}}});
  await billing.webhook(event,'fixture');
  assert.equal(service.membership(identity),null);
  verified = true;
  await billing.webhook(event,'fixture');
  await billing.webhook(event,'fixture');
  assert.equal(service.membership(identity).plan,'monthly');
  assert.equal(db.get('SELECT count(*) AS n FROM provider_events').n,1);
  assert.throws(() => billing.settleLocal(identity,order.id,'paid'), {status:404});
});
