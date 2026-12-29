import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {publishApprovedArt} from '../scripts/approved-art.mjs';
import {connectD1} from '../cloudflare/d1.mjs';
import {createD1Service} from '../cloudflare/service.mjs';
import {createD1Billing} from '../cloudflare/billing.mjs';
import {deepSeekModel,openAiModel,cloudflareMailer} from '../cloudflare/providers.mjs';
import {agreementVersion,trialAgreement} from '../backend/policy.mjs';
import {parsePreview} from '../cloudflare/deep-reading.mjs';
import {station,flight} from './recent-samples.mjs';
import {readingText,restoreReading} from '../public/frontend/reading-text.js';
import {sampleInterpretation} from '../backend/fixtures.mjs';
import {googleProvider} from '../cloudflare/google.mjs';
import {makeHandler} from '../backend/http.mjs';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {cloudflareArtist,falArtist,artModels} from '../cloudflare/fal.mjs';
import {stripeAdapter} from '../backend/stripe.mjs';
import Stripe from 'stripe';
import {openCheckout} from '../public/frontend/stripe-billing.js';

test('Switching a pending monthly checkout opens the annual trial directly and preserves the reading',async t=>{
  const sessions=new Map(),destinations=[],storage=new Map();
  const stripe=stripeAdapter({STRIPE_TEST_SECRET_KEY:'sk_test_mock',STRIPE_TEST_WEBHOOK_SECRET:'whsec_mock',
    STRIPE_TEST_MONTHLY_PRICE_ID:'price_m',STRIPE_TEST_ANNUAL_PRICE_ID:'price_a'}, {client:{
    prices:{retrieve:async id=>({id,active:true,livemode:false,currency:'usd',tax_behavior:'inclusive',
      unit_amount:id==='price_m'?499:3999,recurring:{interval:id==='price_m'?'month':'year',interval_count:1}})},
    checkout:{sessions:{
      create:async args=>{
        const id='cs_'+sessions.size;
        const session={...args,id,livemode:false,status:'open',url:'https://checkout.stripe.com/'+id};
        sessions.set(id,session);
        return session;
      },
      retrieve:async id=>sessions.get(id),
      expire:async id=>{
        const session=sessions.get(id);
        assert.equal(session.status,'open');
        session.status='expired';
        return session;
      },
    }},
  }});
  const {billing,guest,login,db}=setup(t,{stripe});
  const identity=(await login(await guest())).identity;
  const state={account:identity.account,plans:{monthly:{},annual:{trialDays:7}},agreementVersion};
  const pick=plan=>openCheckout(state,plan,()=>assert.fail('Unexpected internal redirect'),'reading-1');
  for(const [key,value] of Object.entries({
    sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},
    location:{assign:url=>destinations.push(url)},
    fetch:async (path,options)=>{
      assert.equal(path,'/api/billing/orders');
      const order=await billing.start(identity,JSON.parse(options.body));
      return Response.json(order);
    },
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
  }
  await pick('monthly');
  const original=await billing.pending(identity);
  await pick('annual');
  const trial=await billing.pending(identity);
  assert.equal((await billing.status(identity,original.id)).status,'canceled');
  assert.equal(sessions.get('cs_0').status,'expired');
  assert.equal(trial.amount,0);
  assert.equal(sessions.get('cs_1').subscription_data.trial_period_days,7);
  assert.equal(storage.get('dreamintegration.order-reading-'+trial.id),'reading-1');
  await pick('annual');
  assert.deepEqual(destinations,['cs_0','cs_1','cs_1'].map(id=>'https://checkout.stripe.com/'+id));
  await pick('monthly');
  assert.equal(sessions.get('cs_1').status,'expired');
  assert.equal(sessions.get('cs_2').subscription_data.trial_period_days,undefined);
  sessions.get('cs_2').status='expired';
  await pick('monthly');
  assert.equal(destinations.at(-1),'https://checkout.stripe.com/cs_3');
  assert.equal((await db.one("SELECT COUNT(*) AS n FROM orders WHERE status='pending'")).n,1);
});

test('Checkout switches never replace a completed, unrelated or unconfirmed Stripe session',async t=>{
  let creates=0,expirations=0;
  const stripe={provider:'stripe-test',createCheckout:async()=>({id:'cs_'+ ++creates,url:'https://checkout.stripe.com/test'})};
  const {billing,login,guest}=setup(t,{stripe});
  const identity=(await login(await guest())).identity;
  const body={plan:'monthly',requestKey:crypto.randomUUID(),consent:true,agreementVersion,expectedOwner:identity.account.id,replacePending:true};
  const order=await billing.start(identity,body);
  const session={id:'cs_1',client_reference_id:order.id,mode:'subscription',status:'complete',livemode:false,
    metadata:{orderId:order.id,project:'dreaminterpretation.online'}};
  const adapter=stripeAdapter({STRIPE_TEST_SECRET_KEY:'sk_test_mock',STRIPE_TEST_WEBHOOK_SECRET:'whsec_mock',
    STRIPE_TEST_MONTHLY_PRICE_ID:'price_m',STRIPE_TEST_ANNUAL_PRICE_ID:'price_a'},{client:{checkout:{sessions:{
      retrieve:async()=>session,expire:async()=>{expirations++;return session;},
    }}}});
  stripe.pendingCheckout=adapter.pendingCheckout;
  const annual={...body,plan:'annual',trialDays:7,requestKey:crypto.randomUUID()};
  await assert.rejects(billing.start(identity,{...annual,requestKey:body.requestKey}),{code:'order_conflict'});
  await assert.rejects(billing.start(identity,annual),{code:'order_pending'});
  session.status='open';
  const open=await billing.pending(identity,{verify:true});
  assert.equal(open.checkoutState,'open');
  assert.equal(open.checkoutUrl,'https://checkout.stripe.com/test');
  for(const [status,expected] of [['complete','processing'],['expired','expired']]){
    session.status=status;
    const checked=await billing.pending(identity,{verify:true});
    assert.equal(checked.checkoutState,expected);
    assert.equal(checked.checkoutUrl,null);
  }
  session.status='open';
  session.metadata.project='other.example';
  await assert.rejects(billing.pending(identity,{verify:true}),{code:'order_mismatch'});
  await assert.rejects(billing.start(identity,annual),{code:'order_mismatch'});
  assert.equal(expirations,0);
  session.metadata.project='dreaminterpretation.online';
  await assert.rejects(billing.start(identity,annual),{code:'order_pending'});
  assert.equal(expirations,1);
  assert.equal((await billing.pending(identity)).id,order.id);
  assert.equal(creates,1);
});

test('Stripe checkout uses only the selected inclusive price, with a pinned environment and verified signature',async()=>{
  const env={STRIPE_TEST_SECRET_KEY:'sk_test_mock',STRIPE_TEST_WEBHOOK_SECRET:'whsec_mock',
    STRIPE_TEST_MONTHLY_PRICE_ID:'price_m',STRIPE_TEST_ANNUAL_PRICE_ID:'price_y',STRIPE_TEST_PORTAL_CONFIGURATION:'bpc_test',
    DREAM_INTEGRATION_ORIGIN:'https://preview.example.test'};
  const price={active:true,id:'price_y',livemode:false,currency:'usd',unit_amount:3999,tax_behavior:'inclusive',recurring:{interval:'year',interval_count:1}};
  let request;
  const client={prices:{retrieve:async()=>price},checkout:{sessions:{create:async(data,options)=>{
    request={data,options};return {url:'https://checkout.stripe.com/test',id:'cs_test',livemode:false};
  }}}};
  const provider=stripeAdapter(env,{client});
  const order={id:crypto.randomUUID(),plan:'annual'};
  await provider.createCheckout(order,'sample@example.test');
  assert.equal(request.options.idempotencyKey,order.id);
  assert.deepEqual(request.data.line_items,[{price:'price_y',quantity:1}]);
  assert.deepEqual(request.data.allowed_payment_method_types,['card']);
  assert.equal(request.data.metadata.project,'dreaminterpretation.online');
  assert.equal(request.data.branding_settings.display_name,'Dream Interpreter');
  assert.equal(request.data.subscription_data.metadata.orderId,order.id);
  assert.equal(request.data.payment_method_types,undefined);
  assert.equal(request.data.adaptive_pricing.enabled,false);
  assert.equal(request.data.billing_address_collection,'auto');
  assert.equal(request.data.automatic_tax.enabled,false);
  const monthlyPrice={...price,id:'price_m',unit_amount:499,recurring:{interval:'month',interval_count:1}};
  const monthly=stripeAdapter({...env,DREAM_STRIPE_TAX:'1'},{client:{
    ...client,prices:{retrieve:async()=>monthlyPrice},
  }});
  await monthly.createCheckout({id:crypto.randomUUID(),plan:'monthly'},'sample@example.test');
  assert.equal(request.data.billing_address_collection,'auto');
  assert.equal(request.data.automatic_tax.enabled,true);
  assert.equal(request.data.subscription_data.trial_period_days,undefined);
  assert.deepEqual(request.data.line_items,[{price:'price_m',quantity:1}]);
  price.tax_behavior='exclusive';
  await assert.rejects(provider.createCheckout(order,'sample@example.test'),{code:'invalid_stripe_price'});
  price.tax_behavior='inclusive';price.livemode=true;
  await assert.rejects(provider.createCheckout(order,'sample@example.test'),{code:'invalid_stripe_price'});
  const sdk=new Stripe('sk_test_mock');
  client.webhooks=sdk.webhooks;
  for (const livemode of [false,true]){
    const raw=JSON.stringify({id:'evt_test',livemode});
    const signature=sdk.webhooks.generateTestHeaderString({payload:raw,secret:'whsec_mock'});
    if (livemode) await assert.rejects(provider.verifyWorker(raw,signature),{code:'invalid_signature'});
    else assert.equal((await provider.verifyWorker(raw,signature)).id,'evt_test');
    await assert.rejects(provider.verifyWorker(raw+' ',signature),{code:'invalid_signature'});
  }
  assert.equal(stripeAdapter(env,{live:true}),null);
  assert.throws(()=>stripeAdapter({...env,DREAM_INTEGRATION_ORIGIN:'https://dreaminterpretation.online'}),{code:'invalid_origin'});
});

test('Stripe D1 billing reconciles invoice first, duplicate events, renewal failure, recovery, cancellation and a full refund',async t=>{
  const start=Date.UTC(2026,0,15),end=Date.UTC(2026,1,15),next=Date.UTC(2026,2,15);
  let time=start,remote,portalCustomer,canceled=0;
  const stripe={provider:'stripe-test',verifyWorker:async raw=>JSON.parse(raw),
    createCheckout:async()=>({id:'cs_test_1',url:'https://checkout.stripe.com/test'}),
    verifiedCheckout:async()=>({reference:'sub_test',customer:'cus_owner',anchor:start,end,renews:true}),
    readSubscription:async()=>remote,
    cancelSubscription:async()=>{canceled++;},refundSubscription:async()=> 'sub_test',
    portal:async customer=>{portalCustomer=customer;return {url:'https://billing.stripe.com/test'};}};
  const {service,billing,login,guest,db}=setup(t,{stripe,artists:{},now:()=>time});
  const one=(await login(await guest())).identity;
  const two=(await login(await guest(),'second@example.test')).identity;
  const body={plan:'monthly',requestKey:crypto.randomUUID(),consent:true,agreementVersion};
  await assert.rejects(billing.start(one,{...body,expectedOwner:two.account.id}),{code:'account_changed'});
  const order=await billing.start(one,body);
  assert.equal((await billing.pending(one)).id,order.id);
  assert.equal(await billing.pending(two),null);
  await assert.rejects(billing.status(two,order.id),{status:404});
  await assert.rejects(billing.start(one,{...body,plan:'annual',trialDays:7}),{code:'order_conflict'});
  assert.equal((await service.status(one)).membership,null);
  assert.equal((await service.status(one)).imageAllowance.limit,1);
  const invoice={parent:{subscription_details:{subscription:'sub_test',metadata:{orderId:order.id}}}};
  const event=(id,type,object)=>billing.webhook(JSON.stringify({id,type,data:{object}}),'fixture');
  await event('paid','invoice.paid',invoice);
  await event('paid','invoice.paid',invoice);
  await event('complete','checkout.session.completed',{id:'cs_test_1'});
  assert.equal((await billing.status(one,order.id)).status,'paid');
  assert.equal((await service.status(one)).allowance.unlimited,true);
  assert.equal((await service.status(one)).imageAllowance.remaining,30);
  assert.equal((await service.status(two)).imageAllowance.limit,1);
  await billing.portal(one);
  assert.equal(portalCustomer,'cus_owner');
  await assert.rejects(billing.portal(two),{status:404});
  await assert.rejects(billing.cancel(two),{status:404});
  await assert.rejects(billing.start(one,{...body,requestKey:crypto.randomUUID()}),{code:'active_subscription'});
  time=end+1;
  remote={status:'past_due',customer:'cus_owner',renews:true,paidPeriodEnd:null};
  await event('failed','invoice.payment_failed',invoice);
  assert.equal((await service.status(one)).allowance.limit,1);
  assert.equal((await service.status(one)).imageAllowance.limit,1);
  await assert.rejects(billing.start(one,{...body,requestKey:crypto.randomUUID()}),{code:'active_subscription'});
  remote={...remote,status:'active',paidPeriodEnd:next};
  await event('recovered','invoice.paid',invoice);
  await event('stale','invoice.payment_failed',invoice);
  const active=await service.status(one);
  assert.equal(active.imageAllowance.remaining,30);
  assert.ok(active.imageAllowance.resetsAt);
  assert.equal(active.allowance.resetsAt,null);
  assert.equal(active.allowance.unlimited,true);assert.equal(active.membership.periodEnd,next);
  await billing.cancel(one,active.membership.billingVersion);
  await billing.cancel(one);
  assert.equal(canceled,1);
  assert.equal((await service.status(one)).membership.renews,false);
  assert.equal((await service.status(one)).allowance.unlimited,true);
  assert.equal((await service.status(one)).imageAllowance.limit,30);
  remote={...remote,status:'past_due',refunded:true,paidPeriodEnd:null,renews:false};
  await event('unrelated','charge.refunded',{refunded:true,customer:'cus_other_site'});
  await event('other-project','customer.subscription.updated',{id:'sub_test',metadata:{project:'other.example'}});
  assert.equal((await service.status(one)).allowance.unlimited,true);
  await event('refund','charge.refunded',{refunded:true,customer:'cus_owner'});
  assert.equal((await service.status(one)).allowance.limit,1);
  assert.equal((await service.status(one)).imageAllowance.limit,1);
  remote={...remote,status:'ended'};
  await event('deleted','customer.subscription.deleted',{id:'sub_test'});
  assert.equal((await service.status(one)).membership.status,'ended');
  assert.equal((await db.one('SELECT count(*) AS n FROM provider_events')).n,7);
});


const fakeJpeg=Buffer.from([255,216,255,...Array(1500).fill(17),255,217]).toString('base64');
const draw=(entry,tier='free')=>({entryId:entry.id,version:entry.updatedAt,consent:true,style:'moonlight',tier,requestKey:crypto.randomUUID()});

const mapQuery=(params='')=>new URLSearchParams(params);
test('Reviewed illustrations update only approved public snapshots atomically and cost no credits',async t=>{
  const {service:s,guest,login,db,sqlite}=setup(t,{artists:{free:async()=>fakeJpeg}});
  const account='reader@example.test',a=(await login(await guest(),account)).identity;
  const other=(await login(await guest(),'another@example.test')).identity;
  const g=s.gallery;
  const first=await s.writeEntry(a,null,{description:'Private lake.'});
  const second=await s.writeEntry(a,null,{description:'Private sky.'});
  const untouched=await s.writeEntry(a,null,{description:'Private stone.'});
  const old=await s.art.start(a,draw(first));
  const one=await g.submit(a,{...storyPost(first),artwork:true,artId:old.id,gallery:true});
  const two=await g.submit(a,{...storyPost(second),title:'Sky'});
  const three=await g.submit(a,{...storyPost(untouched),title:'Stone'});
  const before=await g.detail(other,two.id);
  const hash=image=>createHash('sha256').update(Buffer.from(image,'base64')).digest('hex');
  const manifest=await Promise.all([one,two].map(async (post,i)=>{
    const {id,title,publishedAt}=await g.detail(other,post.id);
    const image=Buffer.from([255,216,255,...Array(1500).fill(i+21),255,217]).toString('base64');
    return {id,title,publishedAt,art:crypto.randomUUID(),image,hash:hash(image),oldHash:i?null:hash(fakeJpeg)};
  }));
  const usage=()=>s.art.balance(a).then(q=>q.remaining);
  await assert.rejects(publishApprovedArt(db,'another@example.test',manifest));
  await assert.rejects(publishApprovedArt(db,account,[manifest[0],{...manifest[1],title:'Different'}]));
  await assert.rejects(publishApprovedArt(db,account,[manifest[0],{...manifest[1],art:manifest[0].art}]));
  assert.equal((await g.image(other,one.id)).toString('base64'),fakeJpeg);
  assert.equal((await s.art.list(a,first.id)).items.length,1);
  const remaining=await usage();
  assert.equal(await publishApprovedArt(db,account,manifest),2);
  assert.equal(await publishApprovedArt(db,account,manifest),0);
  assert.equal(await usage(),remaining);
  assert.equal((await s.art.image(a,old.id)).toString('base64'),fakeJpeg);
  assert.equal((await g.browse(mapQuery())).items.length,2);
  assert.equal((await s.map.summary(mapQuery())).total,3);
  for(const row of manifest)assert.equal((await g.image(other,row.id)).toString('base64'),row.image);
  assert.deepEqual(await g.detail(other,two.id),{...before,hasArt:1,gallery:1});
  assert.equal((await g.detail(other,three.id)).hasArt,0);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM dream_art WHERE quota_key='editorial'").get().n,2);
  await g.withdraw(a,two.id,'gallery');
  await assert.rejects(publishApprovedArt(db,account,manifest));
  assert.equal((await g.detail(other,two.id)).gallery,0);
  // Even a first-time reader with no previous image keeps their free slot.
  const e=await s.writeEntry(other,null,{description:'A hill.'});
  const p=await g.submit(other,storyPost(e));
  const {id,title,publishedAt}=await g.detail(a,p.id);
  const replacement={...manifest[1],art:crypto.randomUUID(),id,title,publishedAt};
  assert.equal(await publishApprovedArt(db,'another@example.test',[replacement]),1);
  assert.equal((await s.art.balance(other)).remaining,1);
  assert.equal((await s.art.start(other,draw(e))).status,'ready');
});

const storyPost=e=>({entryId:e.id,version:e.updatedAt,map:true,consent:true,title:'Silver lake',country:'CA',
  shareText:true,story:'A small boat.',symbols:['water'],themes:['Discovery']});

for(const [locale,text] of [['zh','梦见月光下的小船。'],['en','A boat in the moonlight.']]){
  test('Map owner reuses a private report and opts in to publishing the report and art '+locale,async t=>{
    let calls=0;
    const {service:s,guest,login}=setup(t,{artists:{free:async()=>fakeJpeg},
      model:async dream=>{calls++;return sampleInterpretation(dream);}});
    const a=(await login(await guest())).identity,b=(await login(await guest(),'other@example.test')).identity;
    const anon=await guest(),g=s.gallery;
    const result=await s.interpret(a,{...dream(),dream:text,consent:true});
    const e=await s.saveResult(a,result.id);
    const art=await s.art.start(a,draw(e));
    const body={...storyPost(e),story:text,title:locale==='zh'?'月光':'Moonlight'};
    const {id}=await g.submit(a,body);
    await g.like(b,id,true);
    const owner=await g.detail(a,id);
    assert.equal(owner.owner.entryId,e.id);
    assert.equal(owner.owner.reading.id,result.id);
    assert.equal(owner.owner.reading.locked,0);
    const expected=readingText((await s.getResult(a,result.id)).result).trim();
    for(const reader of [b,anon]){
      const p=await g.detail(reader,id);
      assert.equal(p.owner,undefined);
      assert.equal(p.reading,null);
      assert.equal(p.hasArt,0);
      assert.equal(JSON.stringify(p).includes(result.id),false);
    }
    const revision=async()=> (await g.settings(a,e.id)).items[0].revision;
    const opt={...body,revision:await revision(),shareReading:true,reading:expected,artId:art.id,artwork:true,gallery:true};
    await assert.rejects(g.extend(b,id,opt),{status:404});
    await assert.rejects(g.extend(a,id,{...opt,consent:false}),{code:'consent_required'});
    await assert.rejects(g.extend(a,id,{...opt,artwork:false}),{code:'consent_required'});
    await assert.rejects(g.extend(a,id,{...opt,reading:expected+' private note'}),{code:'entry_changed'});
    await assert.rejects(g.extend(a,id,{...opt,version:e.updatedAt-1}),{code:'cannot_share'});
    assert.equal((await g.detail(anon,id)).reading,null);
    assert.deepEqual(await g.extend(a,id,opt),{id,status:'published'});
    const visible=await g.detail(anon,id);
    assert.equal(visible.reading,expected);
    assert.equal(visible.hasArt,1);
    assert.equal(visible.likes,1);
    assert.equal((await g.browse(mapQuery())).items[0].id,id);
    assert.equal((await s.map.summary(mapQuery())).total,1);
    await assert.rejects(g.extend(a,id,opt),{code:'cannot_share'});
    await g.extend(a,id,{...body,revision:await revision()});
    assert.equal((await g.detail(anon,id)).reading,null);
    assert.equal((await g.browse(mapQuery())).items.length,0);
    await assert.rejects(g.image(anon,id),{status:404});
    const edit={...body,story:'A violent storm.',revision:await revision()};
    assert.equal((await g.extend(a,id,edit)).status,'pending');
    await assert.rejects(g.detail(anon,id),{status:404});
    await assert.rejects(g.extend(a,id,{...body,revision:await revision()}),{code:'cannot_share'});
    assert.equal(calls,1);
  });
}

test('Only an identical public snapshot receives section lengths, never private fields',async t=>{
  const report={version:3,title:'Lake',summary:'A pause.\n\nIn the rain.',symbols:'Rain',symbolHeading:'Listen',
    situations:[{heading:'Silence',reading:'A moment.',connection:'A choice.',extra:'PRIVATE'}],
    needs:'Rest',clues:[{heading:'Water',reading:'Ripples.'}],overlooked:'Light',takeaway:'Wait',
    questions:['What changed?'],visual:{scene:'PRIVATE'},related:[{title:'PRIVATE'}]};
  const {db,service:s,guest,login}=setup(t,{artists:{},model:async()=>({result:report,model:'fixture'})});
  const a=(await login(await guest())).identity,anon=await guest();
  const result=await s.interpret(a,{...dream(),consent:true});
  const e=await s.saveResult(a,result.id);
  const text=readingText(report),post=await s.gallery.submit(a,{...storyPost(e),shareReading:true,reading:text});
  for(const viewer of [anon,a]){
    const p=await s.gallery.detail(viewer,post.id);
    assert.equal(readingText(restoreReading(p.reading,p.readingLayout)),text);
    assert.doesNotMatch(JSON.stringify(p),/PRIVATE|account_id|entry_id|output/);
    assert.equal(p.readingLayout.summary,report.summary.length);
    if(viewer===anon)assert.equal(p.owner,undefined);
  }
  await db.exec('UPDATE interpretations SET output=? WHERE id=?',JSON.stringify({...report,takeaway:'PRIVATE'}),result.id);
  const unchanged=await s.gallery.detail(anon,post.id);
  assert.equal(unchanged.reading,text);
  assert.equal(unchanged.readingLayout,null);
  await db.exec('UPDATE interpretations SET output=NULL WHERE id=?',result.id);
  assert.equal((await s.gallery.detail(anon,post.id)).reading,text);
});

const proseLength=parts=>Array.from(parts.join('').replace(/\s/gu,'')).length;
for(const [language,report,text] of [['zh',station,'我梦见在车站等末班车。'],['en',flight,'I dreamed I flew over a wall.']]){
  test('Only half the actual prose leaves the server until unlock: '+language,async t=>{
    const calls=[];
    const model=deepSeekModel({DREAM_AI_MODEL:'deepseek-flash',DREAM_AI_ENABLED:'1',DEEPSEEK_API_KEY:'fixture'},async(_,request)=>{
      calls.push(JSON.parse(request.body));
      return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(report)}}]});
    });
    const time=Date.now();
    const {db,service,guest,login}=setup(t,{production:true,stripe:{},model,now:()=>time});
    const owner=(await login(await guest())).identity;
    await service.interpret(owner,{...dream(),consent:true,dream:text});
    const input={...dream(),consent:true,dream:text,preview:true};
    const next=await service.interpret(owner,input);
    const full=JSON.parse((await db.one('SELECT output FROM interpretations WHERE id=?',next.id)).output);
    const parts=[full.summary,full.symbols,...full.situations.flatMap(s=>[s.reading,s.connection]),
      full.needs,...full.clues.map(c=>c.reading),full.overlooked,full.takeaway];
    const shown=[next.result.summary,next.result.symbols,...next.result.previewBlocks.flatMap(b=>b.paragraphs)];
    const fraction=proseLength(shown)/proseLength(parts);
    assert.ok(fraction>=.475 && fraction<=.5,String(fraction));
    assert.ok(parts.join('').startsWith(shown.join('')));
    assert.equal(full.takeaway,report.takeaway);
    assert.equal(calls[0].messages[0].content,calls[1].messages[0].content);
    for(const row of [next,await service.getResult(owner,next.id),await service.getRequestResult(owner,input.requestKey),
        await service.interpret(owner,input)]){
      assert.equal(row.locked,true);
      assert.deepEqual(row.result,next.result);
      assert.ok(!JSON.stringify(row).includes(report.takeaway));
      assert.equal(row.result.details,undefined);
    }
    assert.equal((await service.getResult(owner,next.id)).needsCompletion,false);
    await service.expandPreview(owner,next.id,{consent:true,consentAccount:owner.account.id});
    await assert.rejects(service.unlock(owner,next.id),{status:402});
    await db.exec("INSERT INTO subscriptions VALUES (?,?,?,NULL,'monthly','active',1,?,?,?)",owner.account.id,'stripe-live','sub-demo',time,time+86400000*30,time);
    assert.deepEqual((await service.unlock(owner,next.id)).result,full);
    assert.equal(calls.length,2);
  });
}

test('Extending a saved short preview is owner-only, consented, retryable and idempotent',async t=>{
  const time=Date.now(),pending=Promise.withResolvers(),finish=Promise.withResolvers();
  let calls=0;
  const model=deepSeekModel({DREAM_AI_MODEL:'deepseek-flash',DREAM_AI_ENABLED:'1',DEEPSEEK_API_KEY:'fixture'},async()=>{
    calls++;
    if(calls===3)throw Error('fixture failure');
    if(calls===4){pending.resolve();await finish.promise;}
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(station)}}]});
  });
  const {db,service,guest,login}=setup(t,{production:true,stripe:{},model,now:()=>time});
  const owner=(await login(await guest())).identity,other=(await login(await guest(),'other@example.test')).identity;
  const consent={consent:true,consentAccount:owner.account.id};
  await service.interpret(owner,{...dream(),...consent});
  const input={...dream(),dream:'我梦见一辆末班车。',preview:true,...consent,keepReading:true};
  const {id}=await service.interpret(owner,input);
  const previous=parsePreview(JSON.stringify({...station,hook:'一个只有旧记录才有的开头。'}));
  await db.exec('UPDATE interpretations SET output=? WHERE id=?',JSON.stringify(previous),id);
  const original=await service.getResult(owner,id);
  assert.equal(original.needsCompletion,true);
  await assert.rejects(service.expandPreview(other,id,consent),{status:404});
  await assert.rejects(service.expandPreview(owner,id,{}),{code:'consent_required'});
  await assert.rejects(service.expandPreview(owner,id,{...consent,consentAccount:other.account.id}),{code:'consent_required'});
  assert.equal(calls,2);
  const automatic={...consent,automatic:true};
  await assert.rejects(service.expandPreview(owner,id,automatic),{code:'expansion_failed'});
  assert.deepEqual(await service.getResult(owner,id),{...original,expansionState:'retry'});
  await assert.rejects(service.expandPreview(owner,id,automatic),{code:'expansion_unavailable'});
  await db.exec("DELETE FROM interpretations WHERE account_id=? AND status='failed' AND client_key LIKE ?",owner.account.id,'finish:'+id+':%');
  assert.equal((await service.getResult(owner,id)).expansionState,'retry');
  await assert.rejects(service.expandPreview(owner,id,automatic),{code:'expansion_unavailable'});
  assert.equal(calls,3);
  const request=service.expandPreview(owner,id,consent);
  await pending.promise;
  assert.equal((await service.getResult(owner,id)).expansionState,'pending');
  await assert.rejects(service.expandPreview(owner,id,automatic),{code:'expansion_unavailable'});
  await assert.rejects(service.expandPreview(owner,id,consent),{code:'expansion_unavailable'});
  await assert.rejects(service.deleteReading(owner,id),{code:'busy'});
  finish.resolve();
  assert.deepEqual(await request,{expanded:true});
  const fresh=await service.getResult(owner,id);
  assert.equal(fresh.locked,true);
  assert.equal(fresh.needsCompletion,false);
  assert.equal(fresh.expiresAt,original.expiresAt);
  assert.equal(fresh.result.summary,original.result.summary);
  assert.equal(fresh.result.symbols,original.result.symbols);
  assert.ok(fresh.result.previewBlocks.length);
  assert.equal(fresh.result.takeaway,undefined);
  assert.equal((await service.status(owner)).previewId,id);
  await service.expandPreview(owner,id,consent);
  await assert.rejects(service.unlock(owner,id),{status:402});
  await db.exec("INSERT INTO subscriptions VALUES (?,?,?,NULL,'monthly','active',1,?,?,?)",owner.account.id,'stripe-live','sub-demo',time,time+86400000*30,time);
  const unlocked=await service.unlock(owner,id);
  assert.equal(unlocked.result.takeaway,station.takeaway);
  assert.equal(unlocked.result.summary,original.result.summary);
  assert.equal(calls,4);
});

test('Half previews expose only opening fields and reconnect to the right public map post on return',async t=>{
  const scene={heading:'A free moment',reading:'You stop to listen.',connection:'The next time a deadline shifts, notice your reaction.'};
  const model=async(text,{preview})=>preview?{model:'sample',result:{stage:'opening',version:3,title:'Morning',summary:'A new start.',symbols:'A pause.',
    previewSituations:[scene],needsLead:'You might need room to choose.',needs:'Private continuation',clues:['Private clues']}}:sampleInterpretation(text);
  const {service,login,guest}=setup(t,{production:true,artists:{},model,stripe:{}});
  const visitor=await guest();
  const first=await service.interpret(visitor,{...dream(),consent:true});
  const owner=(await login(visitor)).identity;
  const entry=await service.saveResult(owner,first.id);
  const post=await service.gallery.submit(owner,storyPost(entry));
  const next=await service.interpret(owner,{...dream(),consent:true,preview:true,dream:'A quiet morning.'});
  const view=await service.getResult(owner,next.id);
  assert.equal(view.locked,true);
  assert.deepEqual(view.result,{summary:'A new start.',symbols:'A pause.',previewSituations:[scene],needsLead:'You might need room to choose.'});
  assert.equal(view.mapEntryId,undefined);
  const copy=await service.writeEntry(owner,null,{requestKey:next.id,expectedOwner:owner.account.id,title:view.title,description:view.originalDream});
  assert.equal((await service.map.summary(mapQuery())).total,1);
  const second=await service.gallery.submit(owner,{...storyPost(copy),title:'Morning',story:view.originalDream});
  const summary=await service.map.summary(mapQuery());
  assert.equal(summary.total,2);
  assert.equal(summary.countries.length,1);
  assert.equal(summary.countries[0].count,2);
  assert.equal(summary.recentCount,2);
  assert.equal((await service.map.dreams(mapQuery('country=CA'))).items.length,2);
  const back=(await login(await guest())).identity;
  const a=await service.getResult(back,first.id),b=await service.getResult(back,next.id);
  assert.equal((await service.gallery.settings(back,a.savedId)).items[0].id,post.id);
  assert.equal((await service.gallery.settings(back,b.mapEntryId)).items[0].id,second.id);
  assert.equal((await service.map.preview(second.id)).title,'Morning');
  assert.equal(b.savedId,null);
  assert.equal(b.locked,true);
  assert.equal((await service.gallery.detail(back,second.id)).owner.reading.id,next.id);
  assert.equal((await service.gallery.settings(back,b.mapEntryId)).source.locked,1);
  const {revision}= (await service.gallery.settings(back,b.mapEntryId)).items[0];
  await assert.rejects(service.gallery.extend(back,second.id,{...storyPost(copy),revision,
    shareReading:true,reading:readingText(view.result)}),{code:'entry_changed'});
  assert.equal((await service.gallery.detail(await guest(),second.id)).reading,null);
});

test('Dream Map publishes a country-level snapshot, protects the journal and retains its first date',async t=>{
  let clock=Date.now();
  const {service:s,login,guest}=setup(t,{artists:{},now:()=>clock});
  const a=(await login(await guest())).identity,b=(await login(await guest(),'other@example.test')).identity;
  const g=s.gallery,m=s.map,e=await s.writeEntry(a,null,{description:'Unpublished memory.'}),p=storyPost(e);
  const anon=await guest();
  await assert.rejects(g.submit(anon,p),{status:401});
  await assert.rejects(g.submit(b,p),{status:404});
  await assert.rejects(g.settings(b,e.id),{status:404});
  for(const patch of [{country:''},{country:'ZZ'},{consent:false},{gallery:true},{shareText:false},{story:'Contact me at 12345678'},{map:false,gallery:false}]){
    await assert.rejects(g.submit(a,{...p,...patch}),{status:400});
  }
  await assert.rejects(g.submit(a,{...p,shareReading:true,reading:'Not a saved reading'}),{status:409});
  for(const patch of [{title:'reader@example.test'},{story:'Please call +1 (416) 555-0100'},{story:'请联系我：a＠example．com'}]){
    await assert.rejects(g.submit(a,{...p,...patch}),{status:400,code:'personal_details'});
  }
  p.story='At the end of the street, I found a book with my name on the cover.';
  p.requestKey=crypto.randomUUID();
  const {id}=await g.submit(a,{...p,reading:'Hidden',latitude:32,reflection:'Never public'});
  assert.equal((await g.submit(a,p)).id,id);
  const first=clock;
  const row=await m.preview(id);
  assert.deepEqual(Object.keys(row).sort(),['country','hasArt','id','likes','publishedAt','title']);
  assert.equal(row.hasArt,0);
  assert.equal((await m.summary(mapQuery())).countries[0].id,id);
  const feed=await m.dreams(mapQuery('country=CA'));
  assert.equal(feed.items[0].storyExcerpt,p.story);
  assert.equal(feed.items[0].readingExcerpt,null);
  assert.doesNotMatch(JSON.stringify(feed),/Unpublished|Never public|latitude|Hidden/);
  assert.equal((await m.dreams(mapQuery('country=US'))).items.length,0);
  assert.equal((await g.browse(mapQuery())).items.length,0);
  const detail=await g.detail(anon,id);
  assert.equal(detail.story,p.story);
  assert.doesNotMatch(JSON.stringify(detail),/Unpublished|Never public|latitude|Hidden/);
  await assert.rejects(g.image(anon,id),{status:404});
  await assert.rejects(g.extend(a,id,{destination:'gallery',consent:true}),{status:400});
  await assert.rejects(g.withdraw(b,id,'map'),{status:404});
  await g.withdraw(a,id,'map');
  assert.equal((await m.dreams(mapQuery())).items.length,0);
  assert.equal((await m.summary(mapQuery())).recentCount,0);
  await assert.rejects(m.preview(id),{status:404});
  await assert.rejects(g.detail(anon,id),{status:404});
  clock+=90000000;
  const again=await g.submit(a,p);
  assert.equal((await m.preview(again.id)).publishedAt,first);
  assert.equal((await m.summary(mapQuery())).recentCount,1);
  clock=first+48*3600000;
  const older=await m.summary(mapQuery());
  assert.equal(older.recentCount,0);
  assert.equal(older.countries[0].recentCount,0);
  assert.equal(older.total,1);
  await s.deleteEntry(a,e.id);
  assert.equal((await m.summary(mapQuery())).total,0);
});

test('Gallery and Map have separate grants, shared reactions and independent withdrawal',async t=>{
  const {service:s,login,guest}=setup(t,{artists:{free:async()=>fakeJpeg}});
  const a=(await login(await guest())).identity,b=(await login(await guest(),'other@example.test')).identity;
  const g=s.gallery,m=s.map,e=await s.writeEntry(a,null,{description:'A quiet boat.'});
  const art=await s.art.start(a,draw(e));
  const {id}=await g.submit(a,{...storyPost(e),artwork:true,artId:art.id,map:false,gallery:true});
  assert.equal((await m.summary(mapQuery())).total,0);
  const opt={consent:true,destination:'map',country:'CA'};
  await assert.rejects(g.extend(b,id,opt),{status:404});
  await assert.rejects(g.extend(a,id,{...opt,consent:false}),{status:400});
  await g.extend(a,id,opt);
  assert.equal((await g.browse(mapQuery())).items[0].country,null);
  assert.equal((await g.browse(mapQuery('country=CA'))).items.length,0);
  assert.equal((await m.preview(id)).country,'CA');
  await g.like(b,id,true);
  assert.equal((await m.preview(id)).likes,1);
  await g.withdraw(a,id,'map');
  assert.equal((await g.detail(a,id)).country,null);
  await assert.rejects(m.preview(id),{status:404});
  await g.extend(a,id,opt);
  await g.withdraw(a,id,'gallery');
  assert.equal((await g.browse(mapQuery())).items.length,0);
  assert.equal((await g.image(a,id)).toString('base64'),fakeJpeg);
  await g.extend(a,id,{consent:true,destination:'gallery'});
  assert.equal((await g.browse(mapQuery())).items[0].id,id);
  await g.withdraw(a,id);
  await assert.rejects(g.image(a,id),{status:404});
  assert.equal((await m.summary(mapQuery())).total,0);
});

test('Two distinct reports remove a shared post everywhere and review respects subsequent withdrawal',async t=>{
  const reviewerEmail='mod@example.test';
  const {service:s,login,guest}=setup(t,{artists:{free:async()=>fakeJpeg},reviewerEmail});
  const [a,b,c,mod]=await Promise.all(['a@example.test','b@example.test','c@example.test',reviewerEmail].map(async email=>(await login(await guest(),email)).identity));
  const g=s.gallery,m=s.map,e=await s.writeEntry(a,null,{description:'A quiet boat.'});
  const art=await s.art.start(a,draw(e));
  const {id}=await g.submit(a,{...storyPost(e),artwork:true,artId:art.id,gallery:true});
  const report={reason:'Personal information'};
  await assert.rejects(g.report(a,id,report),{status:404});
  await g.report(b,id,report);await g.report(b,id,report);
  assert.equal((await m.summary(mapQuery())).total,1);
  await g.report(c,id,report);
  assert.equal((await m.summary(mapQuery())).total,0);
  assert.equal((await g.browse(mapQuery())).items.length,0);
  await assert.rejects(g.image(a,id),{status:404});
  await g.withdraw(a,id,'map');
  const alerts=(await g.queue(mod,mapQuery('queue=reports'))).items[0].reports;
  await g.decide(mod,id,'dismiss',alerts.map(r=>r.id));
  assert.equal((await g.detail(a,id)).map,0);
  assert.equal((await g.browse(mapQuery())).items.length,1);
  await assert.rejects(m.preview(id),{status:404});
});

test('Map counts reflect visible dreams only and anonymous listing never needs a session',async t=>{
  const {service:s,guest,login,db}=setup(t,{artists:{}});
  const a=(await login(await guest())).identity;
  const q=mapQuery('country=CA');
  for(let n=0;n<13;n++){
    const e=await s.writeEntry(a,null,{description:'A hidden memory.'});
    await s.gallery.submit(a,{...storyPost(e),story:'A quiet garden. '.repeat(12),themes:n<2?['Freedom']:['Discovery']});
    if(n===8)assert.equal((await s.map.dreams(q)).symbols,undefined);
  }
  const r=await s.map.dreams(q);
  assert.equal(r.more,true);assert.equal(r.items.length,12);
  assert.ok(r.items.every(item=>item.storyExcerpt.length===160&&item.readingExcerpt===null));
  assert.doesNotMatch(JSON.stringify(r),/hidden memory/);
  assert.equal((await s.map.dreams(mapQuery('country=CA&offset=12'))).items.length,1);
  assert.deepEqual(r.themes.map(t=>t.label),['Discovery']);
  assert.equal(r.symbols[0].n,13);
  const origin='https://example.test',handler=makeHandler({service:s,origin});
  const res=await handler(new Request(origin+'/api/map/summary?load=1'),['map','summary']);
  assert.equal(res.headers.get('set-cookie'),null);
  const summary=await res.json();
  assert.equal(summary.total,13);assert.equal(summary.countries[0].id,null);
  assert.equal(summary.recentCount,13);
  assert.equal((await db.one('SELECT sum(loads) AS n FROM map_usage_daily')).n,1);
});

test('The Dream Map migration preserves legacy gallery links, likes and reports without map consent',async t=>{
  const {service:s,login,guest,sqlite}=setup(t,{artists:{free:async()=>fakeJpeg},legacy:true});
  const a=(await login(await guest())).identity,b=(await login(await guest(),'other@example.test')).identity;
  const e=await s.writeEntry(a,null,{description:'Private boat.'}),art=await s.art.start(a,draw(e)),id=crypto.randomUUID();
  sqlite.prepare("INSERT INTO gallery_posts VALUES (?,?,?,?,'Old dream','CA',null,null,'[]','gallery-preview-v1',null,1,'published',2,2)").run(id,art.id,e.id,a.account.id);
  sqlite.prepare('INSERT INTO gallery_likes VALUES (?,?)').run(id,b.account.id);
  sqlite.prepare("INSERT INTO gallery_reports VALUES (?,?,?,'Something else','',3,null)").run(crypto.randomUUID(),id,b.account.id);
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0008_dream_map.sql',import.meta.url),'utf8'));
  assert.equal((await s.gallery.detail(b,id)).liked,true);
  assert.equal((await s.gallery.browse(mapQuery('country=CA'))).items[0].id,id);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM shared_reports').get().n,1);
  assert.equal((await s.map.summary(mapQuery())).total,0);
  await s.gallery.withdraw(a,id);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM gallery_posts').get().n,0);
});

test('Gallery publishes only authorized fields and hides after two independent reports',async t=>{
  const reviewerEmail='mod@example.test';
  const {service,login,guest,db}=setup(t,{artists:{free:async()=>fakeJpeg},reviewerEmail});
  const a=(await login(await guest())).identity,one=(await login(await guest(),'one@example.test')).identity;
  const two=(await login(await guest(),'two@example.test')).identity,mod=(await login(await guest(),reviewerEmail)).identity;
  const entry=await service.writeEntry(a,null,{description:'Private personal note.'});
  const art=await service.art.start(a,draw(entry));
  const g=service.gallery,visitor=await guest(),q=value=>new URLSearchParams(value);
  const body={artId:art.id,version:entry.updatedAt,consent:true,artwork:true,title:'Moonrise',country:'US',story:'Hidden text',reading:'hidden reading',symbols:['water','grandfather']};
  assert.equal((await g.browse(q())).items.length,0);
  await assert.rejects(g.submit(one,body),{status:404});
  await assert.rejects(g.submit(a,{...body,consent:false}),{status:400});
  await assert.rejects(g.submit(a,{...body,symbols:['water','dog','cat','lion']}),{status:400});
  await assert.rejects(g.submit(a,{...body,symbols:['made-up']}),{status:400});
  const post=await g.submit(a,body);
  assert.equal(post.status,'published');
  const id=post.id;
  const item=await g.detail(visitor,id);
  for(const field of ['story','reading','country','account_id','email','art_id'])assert.equal(item[field]??null,null);
  assert.deepEqual(item.symbols,['water','grandfather']);
  assert.equal((await g.browse(q('symbol=grandfather'))).items[0].id,id);
  assert.equal((await g.browse(q('symbol=lion'))).items.length,0);
  await assert.rejects(g.browse(q('symbol=made-up')),{status:400});
  assert.equal((await g.browse(q('q=moon&sort=popular'))).items.length,1);
  assert.equal((await g.browse(q('country=US'))).items.length,0);
  assert.ok((await g.browse(q('date=2020-01-01'))).nearby);
  assert.equal((await g.browse(q('sort=random'))).items[0].id,id);
  assert.equal((await g.image(visitor,id)).toString('base64'),fakeJpeg);
  assert.equal(await g.publicArtId(id),art.id);
  await assert.rejects(g.image(null,id,false,'replaced'),{status:404});
  assert.equal((await g.mine(one,q())).items.length,0);
  assert.equal((await g.mine(a,q())).items[0].post,id);
  await assert.rejects(g.withdraw(one,id),{status:404});
  await assert.rejects(g.like(visitor,id,true),{status:401});
  for(let n=0;n<2;n++)assert.equal((await g.like(one,id,true)).likes,1);
  assert.equal((await g.like(one,id,false)).likes,0);
  await assert.rejects(g.queue(one,q()),{status:403});
  const report={reason:'Personal information',details:'Check title'};
  await g.report(one,id,report);await g.report(one,id,report);
  assert.equal((await g.detail(visitor,id)).title,'Moonrise');
  await g.report(two,id,report);
  assert.equal((await g.browse(q())).items.length,0);
  assert.equal((await g.browse(q('symbol=grandfather'))).items.length,0);
  await assert.rejects(g.image(visitor,id),{status:404});
  await assert.rejects(g.publicArtId(id),{status:404});
  await assert.rejects(g.detail(one,id),{status:404});
  await assert.rejects(g.image(a,id,true),{status:403});
  assert.ok(await g.image(mod,id,true));
  const alerts=(await g.queue(mod,q('queue=reports'))).items[0].reports;
  assert.deepEqual({...await g.counts(mod)},{pending:0,reports:1});
  assert.equal(alerts.length,2);
  await assert.rejects(g.decide(one,id,'dismiss',alerts.map(r=>r.id)),{status:403});
  await g.decide(mod,id,'dismiss',alerts.map(r=>r.id));
  assert.ok(await g.detail(visitor,id));
  await g.withdraw(a,id);
  await assert.rejects(g.image(visitor,id),{status:404});
  assert.equal((await db.one('SELECT count(*) n FROM shared_reports')).n,0);
  const flag=await g.submit(a,{...body,title:'Private address me@example.test',shareText:true,shareCountry:true});
  assert.equal(flag.status,'pending');
  assert.deepEqual({...await g.counts(mod)},{pending:1,reports:0});
  assert.equal((await g.queue(mod,q())).items[0].story,body.story);
  await g.decide(mod,flag.id,'approve');
  assert.equal((await g.detail(visitor,flag.id)).country,'US');
  await service.deleteEntry(a,entry.id);
  await assert.rejects(g.detail(visitor,flag.id),{status:404});
  assert.equal((await db.one('SELECT count(*) n FROM shared_posts')).n,0);
});

test('Image generation preserves safe scenes and never forwards flagged source material',async t=>{
  const {artSafety}=await import('../cloudflare/art-safety.mjs');
  const {readingContext}=await import('../cloudflare/reading-context.mjs');
  assert.equal(artSafety('A blood moon above a violent storm.'),null);
  assert.match(readingContext('A snake in a lake'),/Snake:.*Water:/);
  assert.match(readingContext('A golden door.'),/Door:/);
  assert.equal(readingContext('A golden shimmer.'),'');
  let sent;
  const {service,login,guest}=setup(t,{artists:{free:async text=>{sent=text;return fakeJpeg;}}});
  const i=(await login(await guest())).identity;
  const entry=await service.writeEntry(i,null,{description:'A bloody wound by a river at night.'});
  await service.art.start(i,{...draw(entry),style:'auto'});
  assert.match(sent,/river.*night/);
  assert.doesNotMatch(sent,/wound|bloody/);
  assert.equal((await service.getEntry(i,entry.id)).description,entry.description);
  assert.equal((await service.status(i)).allowance.remaining,1);
});

test('Art requests remain private and independent of readings across save, download and deletion',async t=>{
  let calls=0;
  const {service,login,guest,db}=setup(t,{artists:{free:async()=>{calls++;return fakeJpeg;}}});
  const {identity:person,token}=await login(await guest());
  const other=(await login(await guest(),'another@example.test')).identity;
  const entry=await service.writeEntry(person,null,{description:'A paper boat floated by.'});
  const request=draw(entry);
  const art=service.art;
  await assert.rejects(art.start(await guest(),request),{status:401});
  await assert.rejects(art.start(other,request),{status:404});
  await assert.rejects(art.start(person,{...request,consent:false}),{status:400});
  await assert.rejects(art.start(person,{...request,tier:'member'}),{code:'plan_changed'});
  await assert.rejects(art.start(person,{...request,version:0}),{code:'entry_changed'});
  await assert.rejects(art.start(person,{...request,style:'toString'}),{code:'invalid_style'});
  assert.equal(calls,0);
  const first=await art.start(person,request);
  assert.equal(first.model,artModels.free);
  assert.equal(first.status,'ready');
  assert.equal((await art.start(person,request)).id,first.id);
  assert.equal(calls,1);
  assert.equal((await service.status(person)).allowance.remaining,1);
  assert.equal((await art.list(person,entry.id)).allowance.remaining,0);
  await assert.rejects(art.start(person,draw(entry)),{code:'art_used'});
  for(const fn of ['image','read','cancel']) await assert.rejects(art[fn](other,first.id),{status:404});
  await assert.rejects(art.list(other,entry.id),{status:404});
  const origin='https://example.test',handler=makeHandler({service,origin,production:true});
  const route='art/'+first.id+'/image';
  const response=await handler(new Request(origin+'/api/'+route+'?download=1',{headers:{cookie:'dream_visitor='+person.visitor+'; dream_session='+token}}),route.split('/'));
  assert.equal(response.status,200);
  assert.match(response.headers.get('Content-Disposition'),/attachment/);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  assert.equal(Buffer.from(await response.arrayBuffer()).toString('base64'),fakeJpeg);
  await service.deleteEntry(person,entry.id);
  await assert.rejects(art.image(person,first.id),{status:404});
  const row=await db.one('SELECT image_data,entry_id,stored_bytes FROM dream_art WHERE id=?',first.id);
  assert.equal(row.image_data,null);assert.equal(row.entry_id,null);assert.equal(row.stored_bytes,0);
  const second=await service.writeEntry(person,null,{description:'A new dream.'});
  await assert.rejects(art.start(person,draw(second)),{code:'art_used'});
});

test('A seven-day annual trial and the first paid month share one 30-image balance',async t=>{
  let time=Date.UTC(2026,0,24,9),calls=0;
  const firstCharge=Date.UTC(2026,0,31,9),reset=Date.UTC(2026,1,28,9);
  let orderId;
  const stripe={provider:'stripe-test',verifyWorker:async raw=>JSON.parse(raw),
    createCheckout:async order=>{
      assert.equal(order.agreement_version,trialAgreement);
      orderId=order.id;
      return {id:'cs_trial',url:'https://checkout.stripe.com/test'};
    },
    verifiedCheckout:async()=>({customer:'cus_trial',reference:'sub_trial',anchor:firstCharge,end:firstCharge,trialing:true}),
    readSubscription:async()=>({orderId,customer:'cus_trial',status:'active',renews:true,paidPeriodEnd:Date.UTC(2027,0,31,9)})};
  const {service,billing,login,guest,db}=setup(t,{now:()=>time,stripe,
    artists:{member:async()=>{calls++;return fakeJpeg;},free:async()=>assert.fail()}});
  const {identity}=await login(await guest());
  const entry=await service.writeEntry(identity,null,{description:'An empty beach at sunset.'});
  const initial=await service.status(identity);
  assert.equal(initial.plans.annual.trialDays,7);
  assert.equal(initial.plans.monthly.trialDays,undefined);
  const payload={plan:'annual',trialDays:7,requestKey:crypto.randomUUID(),consent:true,agreementVersion};
  await assert.rejects(billing.start(identity,{...payload,plan:'monthly'}),{code:'trial_changed'});
  const order=await billing.start(identity,payload);
  assert.equal(order.amount,0);
  assert.equal((await billing.start(identity,payload)).id,order.id);
  assert.equal((await service.status(identity)).membership,null);
  const event=JSON.stringify({id:'trial_start',type:'checkout.session.completed',data:{object:{id:'cs_trial'}}});
  await billing.webhook(event,'fixture');
  await billing.webhook(event,'fixture');
  assert.equal((await billing.status(identity,order.id)).status,'trialing');
  assert.equal(await billing.latestPaid(identity),null);
  const trial=await service.status(identity);
  assert.equal(trial.membership.trialing,true);
  assert.equal(trial.allowance.unlimited,true);
  assert.equal(trial.plans.annual.trialDays,undefined);
  const balance=async()=> (await service.status(identity)).imageAllowance;
  const generate=async()=>{
    assert.equal((await service.art.start(identity,draw(entry,'member'))).status,'ready');
    time+=65_000;
  };
  assert.equal((await balance()).remaining,30);
  for(let i=0;i<8;i++)await generate();
  assert.equal((await balance()).remaining,22);
  assert.equal((await balance()).resetsAt,reset);
  time=firstCharge;
  const invoice=JSON.stringify({id:'evt_trial_paid',type:'invoice.paid',
    data:{object:{parent:{subscription_details:{subscription:'sub_trial'}}}}});
  await billing.webhook(invoice,'fixture');
  await billing.webhook(invoice,'fixture');
  assert.equal((await balance()).remaining,22);
  assert.equal((await service.status(identity)).membership.trialing,false);
  assert.equal((await billing.latestPaid(identity)).amount,3999);
  for(let i=0;i<22;i++)await generate();
  time=reset-1;
  await assert.rejects(service.art.start(identity,draw(entry,'member')),{code:'art_used'});
  assert.equal(calls,30);
  time=reset;
  assert.equal((await balance()).remaining,30);
  assert.equal((await balance()).resetsAt,Date.UTC(2026,2,31,9));
  await db.exec("UPDATE subscriptions SET status='ended'");
  await assert.rejects(billing.start(identity,{...payload,requestKey:crypto.randomUUID()}),{code:'trial_changed'});
});

for (const plan of ['monthly','annual']) test(plan+' members get unlimited readings and 30 Pro images with anchored resets',async t=>{
  let time=Date.UTC(2026,0,31),calls=0;
  const {service,login,billing,guest,db}=setup(t,{now:()=>time,artists:{member:async()=>{calls++;return fakeJpeg;},free:async()=>assert.fail()}});
  const {identity}=await login(await guest());
  const entry=await service.writeEntry(identity,null,{description:'In a forest.'});
  const order=await billing.start(identity,{plan,requestKey:crypto.randomUUID(),consent:true,agreementVersion});
  await billing.settleLocal(identity,order.id,'paid');
  const art=service.art;
  await assert.rejects(art.start(identity,draw(entry)),{code:'plan_changed'});
  assert.equal((await art.list(identity,entry.id)).allowance.remaining,30);
  for(let i=0;i<30;i++) {
    const job=await art.start(identity,draw(entry,'member'));
    assert.equal((await service.interpret(identity,dream())).status,'ready');
    assert.equal(job.model,'fal-ai/flux-2-pro');
    assert.equal(job.status,'ready');
    time+=65_000;
  }
  assert.equal((await service.status(identity)).allowance.unlimited,true);
  assert.equal((await art.list(identity,entry.id)).allowance.remaining,0);
  const reading=await service.interpret(identity,dream());
  assert.equal(reading.status,'ready','the 31st reading works after all image credits are used');
  assert.equal((await service.status(identity)).allowance.remaining,null);
  // Next UTC day isolates the member quota from the site-wide daily cap.
  time=Date.UTC(2026,1,1);
  await assert.rejects(art.start(identity,draw(entry,'member')),{code:'art_used'});
  assert.equal(calls,30);
  if (plan==='monthly') {
    // Model a paid renewal, preserving the original January 31 anchor.
    await db.exec('UPDATE subscriptions SET period_end=? WHERE account_id=?',Date.UTC(2026,2,31),identity.account.id);
  }
  time=Date.UTC(2026,1,28);
  assert.equal((await art.list(identity,entry.id)).allowance.remaining,30);
  assert.equal((await art.start(identity,draw(entry,'member'))).status,'ready');
  assert.equal((await art.list(identity,entry.id)).allowance.remaining,29);
  time=Date.UTC(2027,2,1);
  assert.equal((await art.list(identity,entry.id)).allowance.remaining,0);
});

test('Free provider failure never calls fal and global cap counts attempts',async t=>{
  let paid=0,free=0;
  const {service,login,guest}=setup(t,{artDailyLimit:2,artists:{free:async()=>{free++;throw Error('private');},member:async()=>{paid++;return fakeJpeg;}}});
  const {identity}=await login(await guest());
  const entry=await service.writeEntry(identity,null,{description:'At a lake.'});
  const art=service.art;
  for(let i=0;i<2;i++){
    const job=await art.start(identity,draw(entry));
    assert.equal(job.failure,'provider');
    assert.equal((await art.list(identity,entry.id)).allowance.remaining,1);
  }
  await assert.rejects(art.start(identity,draw(entry)),{code:'daily_limit'});
  assert.equal(paid,0);assert.equal(free,2);
});

test('Art reservations prevent duplicates, release on cancellation and reject late outputs after deletion',async t=>{
  let release,task;
  const {service,login,guest}=setup(t,{artists:{free:()=>new Promise(r=>{release=r;})},waitUntil:p=>{task=p;}});
  const {identity}=await login(await guest());
  const entry=await service.writeEntry(identity,null,{description:'A boat.'});
  const art=service.art,request=draw(entry);
  const job=await art.start(identity,request);
  assert.equal(job.status,'processing');
  assert.equal((await art.start(identity,request)).id,job.id);
  await assert.rejects(art.start(identity,draw(entry)),{code:'art_busy'});
  assert.equal((await art.cancel(identity,job.id)).status,'cancelled');
  release(fakeJpeg);await task;
  assert.equal((await art.list(identity,entry.id)).allowance.remaining,1);
  const again=await art.start(identity,draw(entry));
  await service.deleteEntry(identity,entry.id);
  release(fakeJpeg);await task;
  await assert.rejects(art.image(identity,again.id),{status:404});
});

test('Artists validate inline JPEG, private request headers and provider selection',async()=>{
  const free=cloudflareArtist({AI:{run:async(name,input)=>{
    assert.equal(name,'@cf/black-forest-labs/flux-1-schnell');assert.equal(input.steps,4);
    assert.ok(!input.prompt.includes('user@example.test'));
    return {image:fakeJpeg};
  }}});
  assert.equal(await free('A lake user@example.test','moonlight'),fakeJpeg);
  const pro=falArtist({FAL_KEY:'test'},async(url,init)=>{
    assert.equal(url,'https://fal.run/fal-ai/flux-2-pro');
    const body=JSON.parse(init.body);
    assert.equal(body.sync_mode,true);assert.equal(body.enable_safety_checker,true);
    assert.equal(init.headers['X-Fal-Store-IO'],'0');assert.equal(init.headers.Authorization,'Key test');
    return Response.json({images:[{url:'data:image/jpeg;base64,'+fakeJpeg}]});
  });
  assert.equal(await pro('A boat','watercolor'),fakeJpeg);
  const rejected=falArtist({FAL_KEY:'test'},async()=>Response.json({images:[{url:'https://example.test/'}]}));
  await assert.rejects(rejected('A boat','surreal'),{code:'invalid_image'});
});

test('Guest art is private, tied to one reading and moves on explicit save without another generation',async t=>{
  let calls=0;
  const {service,login,guest,db}=setup(t,{artists:{free:async()=>{calls++;return fakeJpeg;},member:async()=>assert.fail()}});
  const visitor=await guest(),other=await guest();
  const result=await service.interpret(visitor,dream());
  const request={readingId:result.id,style:'auto',requestKey:crypto.randomUUID(),consent:true,tier:'free'};
  await assert.rejects(service.art.start(other,request),{status:404});
  await assert.rejects(service.art.start(visitor,{...request,tier:'member'}),{status:400});
  await assert.rejects(service.art.start(visitor,{...request,consent:false}),{status:400});
  const job=await service.art.start(visitor,request);
  assert.equal(job.status,'ready');
  assert.equal((await service.art.start(visitor,{...request,requestKey:crypto.randomUUID()})).id,job.id);
  assert.equal(calls,1);
  assert.equal((await service.status(visitor)).imageAllowance.remaining,0);
  assert.equal((await service.getResult(visitor,result.id)).temporaryArt.id,job.id);
  await assert.rejects(service.art.temporary(other,result.id,job.id),{status:404});
  assert.equal((await service.art.temporary(visitor,result.id,job.id)).toString('base64'),fakeJpeg);
  await assert.rejects(service.saveResult(visitor,result.id),{status:401});
  const {identity}=await login(visitor);
  assert.equal((await service.entries(identity)).length,0);
  await assert.rejects(service.art.temporary(visitor,result.id,job.id),{status:404});
  assert.equal((await service.status(identity)).imageAllowance.remaining,0);
  const saved=await service.saveResult(identity,result.id);
  assert.equal((await service.saveResult(identity,result.id)).id,saved.id);
  assert.equal((await service.art.list(identity,saved.id)).items[0].id,job.id);
  assert.equal((await service.art.image(identity,job.id)).toString('base64'),fakeJpeg);
  assert.equal((await db.one('SELECT count(*) n FROM art_usage_all')).n,1);
  assert.equal((await db.one('SELECT count(*) n FROM guest_art')).n,0);
  await service.deleteEntry(identity,saved.id);
  assert.equal((await service.status(identity)).imageAllowance.remaining,0);
});

test('Temporary art expires, and guest attempts share the daily signed-in budget',async t=>{
  let time=Date.now();
  const {service,login,guest}=setup(t,{now:()=>time,artDailyLimit:1,artists:{free:async()=>fakeJpeg}});
  const visitor=await guest(),person=(await login(await guest())).identity;
  const reading=await service.interpret(visitor,dream());
  const job=await service.art.start(visitor,{readingId:reading.id,style:'auto',requestKey:crypto.randomUUID(),consent:true,tier:'free'});
  const entry=await service.writeEntry(person,null,{description:'A calm lake'});
  await assert.rejects(service.art.start(person,draw(entry)),{code:'daily_limit'});
  time=reading.expiresAt;
  await assert.rejects(service.art.temporary(visitor,reading.id,job.id),{status:404});
});

test('A second reading requires login, returns only a preview and unlocks once after verified payment',async t=>{
  const start=Date.now();
  const stripe={provider:'stripe-live',verifyWorker:async raw=>JSON.parse(raw),
    createCheckout:async()=>({id:'cs_test_preview',url:'https://checkout.stripe.com/test'}),
    verifiedCheckout:async()=>({reference:'sub_preview',customer:'cus_owner',anchor:start,end:start+86400000,renews:true})};
  const {service,login,billing,guest}=setup(t,{production:true,stripe,artists:{free:async()=>fakeJpeg}});
  const v=await guest(),second={...dream(),dream:'A train crossing the sea.',preview:true,consent:true};
  await service.interpret(v,{...dream(),consent:true});
  await assert.rejects(service.interpret(v,second),{status:401});
  const owner=(await login(v)).identity;
  assert.equal((await service.status(owner)).previewAvailable,true);
  const view=await service.interpret(owner,second);
  assert.equal(view.locked,true);
  for(const row of [view,await service.getResult(owner,view.id),await service.getRequestResult(owner,second.requestKey),await service.interpret(owner,second)]){
    assert.deepEqual(Object.keys(row.result),['summary','symbols','previewBlocks']);
    assert.equal(row.result.previewBlocks.length,0);
    assert.equal(row.result.emotion,undefined);
  }
  assert.equal((await service.status(owner)).previewAvailable,false);
  await assert.rejects(service.interpret(owner,{...second,requestKey:crypto.randomUUID()}),{code:'free_used'});
  await assert.rejects(service.saveResult(owner,view.id),{status:402});
  await assert.rejects(service.unlock(v,view.id),{status:401});
  await assert.rejects(service.unlock(owner,view.id),{status:402});
  const body={plan:'annual',trialDays:7,requestKey:crypto.randomUUID(),consent:true,agreementVersion};
  await assert.rejects(billing.start(v,body),{status:401});
  const order=await billing.start(owner,body);
  await assert.rejects(service.unlock(owner,view.id),{status:402});
  const invoice={parent:{subscription_details:{subscription:'sub_preview',metadata:{orderId:order.id}}}};
  await billing.webhook(JSON.stringify({id:'paid',type:'invoice.paid',data:{object:invoice}}),'fixture');
  assert.equal((await service.unlock(owner,view.id)).result.details,second.dream);
  assert.equal((await service.unlock(owner,view.id)).locked,false);
  assert.equal((await service.status(owner)).allowance.unlimited,true);
  assert.equal((await service.saveResult(owner,view.id)).description,second.dream);
});

test('Production guests see the full reading, and Google login preserves it without resetting the preview',async t=>{
  let readings=0,images=0;
  const google={finish:async()=>({subject:'demo-1',email:'dream@example.test'})};
  const {service,guest}=setup(t,{google,production:true,stripe:{},artists:{free:async()=>{images++;return fakeJpeg;}},
    model:async d=>{readings++;return sampleInterpretation(d);}});
  const v=await guest(),input={...dream(),consent:true};
  const first=await service.interpret(v,input);
  for(const item of [first,await service.getResult(v,first.id),await service.getRequestResult(v,input.requestKey),await service.interpret(v,input)]){
    assert.equal(item.signInRequired,false);
    assert.equal(item.locked,false);
    assert.equal(item.result.details,input.dream);
    assert.ok(item.result.questions);
  }
  await assert.rejects(service.art.start(v,{readingId:first.id,style:'auto',consent:true,tier:'free',requestKey:crypto.randomUUID()}),{status:401});
  assert.equal(images,0);
  const login=async v=>service.identify(v.visitor,await service.finishGoogle(v));
  const identity=await login(v);
  const full=await service.getResult(identity,first.id);
  assert.equal(full.result.details,input.dream);
  assert.equal(full.signInRequired,false);
  assert.equal(readings,1);
  assert.equal((await service.status(identity)).previewAvailable,true);
  const entry=await service.saveResult(identity,first.id);
  assert.equal((await service.art.start(identity,draw(entry))).status,'ready');
  assert.equal(images,1);
  const preview=await service.interpret(identity,{...dream(),consent:true,preview:true});
  const other=await guest(),next=await service.interpret(other,{...dream(),consent:true});
  const returning=await login(other);
  const claimed=await service.getResult(returning,next.id);
  assert.equal(claimed.locked,false);
  assert.deepEqual(claimed.result,next.result);
  assert.equal((await service.status(returning)).previewId,preview.id);
  assert.equal((await service.status(returning)).previewAvailable,false);
  await assert.rejects(service.interpret(returning,{...dream(),consent:true}),{code:'free_used'});
  await assert.rejects(service.getResult(other,next.id),{status:404});
  assert.equal((await service.status(returning)).imageAllowance.remaining,0);
});

test('Reflections stay with the owner, separate from shared art, and are removed with the dream',async t=>{
  const {service,login,guest,db}=setup(t,{artists:{free:async()=>fakeJpeg}});
  const person=(await login(await guest())).identity,other=(await login(await guest(),'else@example.test')).identity;
  const entry=await service.writeEntry(person,null,{description:'A lake'});
  const request={id:crypto.randomUUID(),text:'A private thought.'};
  const call=(who,method='GET',data)=>service.reflections(who,entry.id,method,data);
  await assert.rejects(call(await guest()),{status:401});
  await assert.rejects(call(other,'POST',request),{status:404});
  await assert.rejects(call(person,'POST',{...request,text:' '}),{status:400});
  const note=(await call(person,'POST',request)).items[0];
  assert.equal((await call(person,'POST',request)).items.length,1);
  assert.equal((await call(person,'PATCH',{...note,text:'Private change'})).items[0].text,'Private change');
  await assert.rejects(call(person,'DELETE',note),{status:409});
  await assert.rejects(call(other),{status:404});
  const artwork=await service.art.start(person,draw(entry));
  const shared=await service.gallery.submit(person,{artId:artwork.id,version:entry.updatedAt,artwork:true,consent:true,title:'Clear lake',symbols:[]});
  assert.equal(JSON.stringify(await service.gallery.detail(other,shared.id)).includes('Private change'),false);
  const recent=(await call(person)).items[0];
  assert.equal((await call(person,'DELETE',recent)).items.length,0);
  await call(person,'POST',request);
  await service.deleteEntry(person,entry.id);
  assert.equal((await db.one('SELECT count(*) n FROM journal_reflections')).n,0);
});

function setup(t,options={}) {
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  for (const file of ['0001_initial.sql','0002_session_claim.sql','0003_rate_limits.sql','0004_private_art.sql','0005_gallery.sql','0006_guest_art.sql','0007_private_reflections.sql','0008_dream_map.sql','0009_journal.sql']) {
    if(options.legacy&&file.startsWith('0008'))continue;
    sqlite.exec(readFileSync(new URL('../cloudflare/migrations/'+file,import.meta.url),'utf8'));
  }
  const binding={
    prepare(sql) {
      const statement=sqlite.prepare(sql);
      return {bind(...args) {
        return {
          first:async()=>statement.get(...args)||null,
          all:async()=>({results:statement.all(...args)}),
          run:async()=>({meta:statement.run(...args)}),
        };
      }};
    },
    async batch(commands) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const values=await Promise.all(commands.map(command=>command.run()));
        sqlite.exec('COMMIT');
        return values;
      } catch(error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const db=connectD1(binding);
  const service=createD1Service(db,{local:true,...options});
  const billing=createD1Billing(db,{local:true,...options});
  const guest=()=>service.identify();
  async function login(visitor,email='reader@example.test') {
    const test=await service.requestLogin(visitor,email);
    const token=await service.finishLogin(visitor,test.localToken);
    return {identity:await service.identify(visitor.visitor,token),test,token};
  }
  return {db,service,billing,guest,login,sqlite};
}
const dream = () => ({requestKey:crypto.randomUUID(),dream:'A fictional lake dream.'});

test('Google code flow binds the initiating browser, signs out, and preserves one free use',async t=>{
  const origin='https://dreaminterpretation.online';
  const env={DREAM_GOOGLE_ENABLED:'1',GOOGLE_CLIENT_ID:'test-id',GOOGLE_CLIENT_SECRET:'test-secret'};
  assert.equal(googleProvider({...env,GOOGLE_CLIENT_SECRET:''},origin),null);
  assert.equal(googleProvider(env,'https://preview.example.com'),null);
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const jwk={...publicKey.export({format:'jwk'}),kid:'one',use:'sig',alg:'RS256'};
  const json=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  let now=Date.now(), params, calls=0, override={}, tamper=false;
  const google=googleProvider(env,origin,async (url,init)=>{
    assert.equal(init.redirect,'manual');
    if (url==='https://www.googleapis.com/oauth2/v3/certs') return Response.json({keys:[jwk]});
    assert.equal(url,'https://oauth2.googleapis.com/token');
    calls++;
    assert.equal(init.body.get('client_secret'),env.GOOGLE_CLIENT_SECRET);
    assert.equal(init.body.get('redirect_uri'),origin+'/api/auth/google/callback');
    assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'),params.get('code_challenge'));
    const claims={iss:'https://accounts.google.com',aud:'test-id',sub:'original',nonce:params.get('nonce'),
      iat:Math.floor(now/1000),exp:Math.floor(now/1000)+3600,email:'reader@example.test',email_verified:true,...override};
    const data=json({kid:'one',alg:'RS256'})+'.'+json(claims);
    const signature=sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url');
    return Response.json({id_token:data+'.'+(tamper?'AAAA':signature)});
  },()=>now);
  const {service,db,guest}=setup(t,{google,production:true,local:false,model:sampleInterpretation,now:()=>now});
  const handle=makeHandler({service,google,production:true,origin,secure:true});
  const call=(path,cookie,post=false,locale)=>handle(new Request(origin+'/api/'+path,{method:post?'POST':'GET',
    headers:{cookie,origin,'Content-Type':'application/json',...(locale?{'X-Dream-Locale':locale}:{})},body:post?JSON.stringify(post===true?{}:post):undefined}),path.split('?')[0].split('/'));
  const person=await guest();
  const guestReading=await service.interpret(person,{...dream(),consent:true});
  const guestCookie='dream_visitor='+person.visitor;
  let cookies,callback;
  async function start(visitor=guestCookie,locale,next) {
    const response=await call('auth/google/start',visitor,{next},locale);
    const {url}=await response.json();
    params=new URL(url).searchParams;
    assert.equal(new URL(url).origin,'https://accounts.google.com');
    assert.equal(params.get('scope'),'openid email');
    assert.equal(params.get('code_challenge_method'),'S256');
    assert.ok(!url.includes(env.GOOGLE_CLIENT_SECRET));
    const cookie=response.headers.get('set-cookie');
    assert.match(cookie,/HttpOnly; SameSite=Lax; Max-Age=1800; Secure/);
    cookies=visitor+'; '+response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
    callback='auth/google/callback?state='+params.get('state')+'&code=mock';
  }
  async function finish(expected='failed',path=callback,browser=cookies,prefix='',redirect) {
    const response=await call(path,browser);
    assert.equal(response.status,303);
    assert.equal(response.headers.get('location'),redirect||prefix+'/account?google='+expected);
    const session=response.headers.getSetCookie().find(v=>v.startsWith('dream_session='));
    assert.equal(Boolean(session),expected==='success');
    return session?.split(';')[0];
  }
  await start();
  await finish('restart',callback,guestCookie);
  await finish('failed',callback+'&state=duplicate');
  await finish('failed',callback,cookies.replace(person.visitor,(await guest()).visitor));
  await finish('cancelled',callback.replace('code=mock','error=access_denied'));
  await start(guestCookie,'zh');
  await finish('cancelled',callback.replace('code=mock','error=access_denied'),cookies,'/zh');
  await start(guestCookie,'es');
  await finish('cancelled',callback.replace('code=mock','error=access_denied'),cookies,'/es');
  await start(guestCookie,'es','interpret');
  await finish('cancelled',callback.replace('code=mock','error=access_denied'),cookies,'','/es#interpret');
  await start(guestCookie,'en','interpret');
  await finish('cancelled',callback.replace('code=mock','error=access_denied'),cookies,'','/#interpret');
  await start();
  now+=1801000;
  await finish('expired');
  assert.equal(calls,0);
  for (override of [{aud:'wrong'},{iss:'bad'},{exp:1},{email_verified:false},{nonce:'wrong'}]) {
    await start();
    await finish();
  }
  override={};tamper=true;
  await start();await finish();
  tamper=false;
  assert.equal((await db.one('SELECT count(*) AS n FROM accounts')).n,0);
  await start(guestCookie,'zh','interpret');
  now+=25*60*1000;
  const session=await finish('success',callback,cookies,'','/zh#resume-reading');
  await finish('failed',callback,cookies,'/zh');
  const signed=guestCookie+'; '+session;
  const state=await (await call('session',signed)).json();
  assert.equal(state.account.email,'reader@example.test');
  assert.equal(state.allowance.remaining,0);
  assert.equal((await call('journal',guestCookie)).status,401);
  assert.deepEqual((await (await call('journal',signed)).json()).entries,[]);
  const saved=await call('interpretations/'+guestReading.id+'/save',signed,true);
  assert.equal(saved.status,200);
  assert.equal((await saved.json()).history[0].id,guestReading.id);
  assert.equal((await call('billing/orders',signed,true)).status,404);
  await call('auth/signout',signed,true);
  assert.equal((await (await call('session',signed)).json()).account,null);
  assert.equal((await call('journal',signed)).status,401);
  const next='dream_visitor='+(await guest()).visitor;
  override={sub:'another'};
  await start(next);await finish();
  override={email:'updated@example.test'};
  await start(next);
  const again=await finish('success');
  const other=await (await call('session',next+'; '+again)).json();
  assert.equal(other.account.id,state.account.id);
  assert.equal(other.allowance.remaining,0);
  assert.equal((await (await call('journal',next+'; '+again)).json()).entries.length,1);
});

test('Private journal keeps reading snapshots, separates owners and preserves quota after deletion',async t=>{
  let time=Date.UTC(2026,11,15);
  const {guest,login,service,billing,db}=setup(t,{now:()=>time});
  const owner=(await login(await guest())).identity;
  const other=(await login(await guest(),'other@example.test')).identity;
  const create={requestKey:crypto.randomUUID(),title:'A lake',date:'2026-12-10',description:'An orange kite'};
  const first=await service.writeEntry(owner,null,create);
  await assert.rejects(service.writeEntry(other,null,{...create,expectedOwner:owner.account.id}),{code:'account_changed'});
  assert.equal((await service.writeEntry(owner,null,create)).id,first.id);
  await assert.rejects(service.writeEntry(owner,null,{...create,title:'Different'}),{status:409});
  await assert.rejects(service.writeEntry(owner,null,{...create,date:'2026-02-30'}),{status:400});
  const older=await service.writeEntry(owner,null,{title:'B',date:'2026-09-02',description:'On a mountain'});
  assert.deepEqual((await service.entries(owner)).map(e=>e.id),[first.id,older.id]);
  assert.deepEqual(await service.entries(other),[]);
  assert.equal((await service.status(owner)).allowance.remaining,1);
  const before=await service.interpret(owner,{requestKey:crypto.randomUUID(),dream:first.description,entryId:first.id});
  assert.equal(before.savedId,first.id);
  await assert.rejects(service.interpret(owner,{...dream(),entryId:first.id}),{code:'free_used'});
  await assert.rejects(service.interpret(other,{...dream(),entryId:first.id}),{status:404});
  await assert.rejects(service.writeEntry(other,first.id,create),{status:404});
  await assert.rejects(service.saveResult(other,before.id),{status:404});
  await assert.rejects(service.getResult(other,before.id),{status:404});
  await assert.rejects(service.deleteEntry(other,first.id),{status:404});
  const edited=await service.writeEntry(owner,first.id,{...first,description:'A silver kite'});
  await assert.rejects(service.writeEntry(owner,first.id,first),{status:409});
  assert.equal((await service.getResult(owner,before.id)).result.details,first.description);
  assert.equal((await service.getResult(owner,before.id)).originalDream,first.description);
  const order=await billing.start(owner,{plan:'monthly',requestKey:crypto.randomUUID(),consent:true,agreementVersion});
  await billing.settleLocal(owner,order.id,'paid');
  time+=1000;
  const after=await service.interpret(owner,{requestKey:crypto.randomUUID(),dream:edited.description,entryId:first.id});
  time+=2*86400000;
  assert.deepEqual((await service.getEntry(owner,first.id)).history.map(h=>h.id),[after.id,before.id]);
  assert.equal((await service.getResult(owner,after.id)).result.details,edited.description);
  assert.equal((await service.entries(owner))[0].interpretations,2);
  assert.equal((await service.status(owner)).allowance.unlimited,true);
  await service.deleteEntry(owner,first.id);
  assert.equal((await service.status(owner)).allowance.unlimited,true);
  for(const id of [before.id,after.id]){
    await assert.rejects(service.getResult(owner,id),{status:404});
    const row=await db.one('SELECT dream,output FROM interpretations WHERE id=?',id);
    assert.equal(row.dream,'');
    assert.equal(row.output,null);
  }
  assert.equal((await service.getEntry(owner,older.id)).description,older.description);
});

test('Deleting a dream while generation is pending prevents a late result from restoring its contents',async t=>{
  let complete;
  const {guest,login,service}=setup(t,{model:text=>new Promise(resolve=>{complete=()=>resolve(sampleInterpretation(text));})});
  const owner=(await login(await guest())).identity;
  const entry=await service.writeEntry(owner,null,{description:'A paper sailboat'});
  const pending=service.interpret(owner,{requestKey:crypto.randomUUID(),dream:entry.description,entryId:entry.id});
  for(let i=0;i<20&&!complete;i++) await new Promise(resolve=>setImmediate(resolve));
  await service.deleteEntry(owner,entry.id);
  complete();
  const reading=await pending;
  assert.equal(reading.status,'failed');
  assert.equal(reading.result,null);
  assert.equal((await service.status(owner)).allowance.remaining,1);
});

test('A full structured guest reading survives sign-in and saving without another model call',async t=>{
  const google={finish:async()=>({subject:'reader-2',email:'demo@example.test'})};
  const content={title:'The path',summary:'Choosing',symbols:'A path',chapters:[{heading:'At the lake',reading:'An opening',connection:'A decision'}],
    emotion:'A change',perspectives:'Two readings',life:'An invitation',takeaway:'Pause',questions:['Where did the path lead?']};
  let calls=0;
  const model=deepSeekModel({DREAM_AI_MODEL:'deepseek-flash',DREAM_AI_ENABLED:'1',DEEPSEEK_API_KEY:'fixture'},async()=>{
    calls++;
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(content)}}]});
  });
  const {guest,service}=setup(t,{google,model,production:true,stripe:{}});
  const v=await guest(), input={...dream(),consent:true};
  const first=await service.interpret(v,input);
  assert.deepEqual(first.result.chapters,content.chapters);
  const owner=await service.identify(v.visitor,await service.finishGoogle(v));
  const entry=await service.saveResult(owner,first.id);
  const saved=await service.getResult(owner,first.id);
  assert.equal(saved.savedId,entry.id);
  assert.equal(saved.result.version,2);
  assert.deepEqual(saved.result.chapters,content.chapters);
  assert.equal(saved.result.related[0].slug,'lake');
  assert.equal(calls,1);
  const next=await service.interpret(owner,{...dream(),preview:true,consent:true});
  assert.equal(next.locked,true);
  assert.equal(next.result.summary,content.summary);
  assert.equal(next.result.symbols,content.symbols);
  assert.ok(next.result.previewBlocks.length);
  assert.equal(next.result.takeaway,undefined);
});

test('Stale editor consent cannot be used after sign-in, sign-out or switching accounts',async t=>{
  let calls=0;
  const google={finish:async()=>({subject:'reader-4',email:'switch@example.test'})};
  const {guest,service}=setup(t,{google,production:true,model:async()=>{calls++;return sampleInterpretation('A lake.');}});
  const visitor=await guest();
  const owner=await service.identify(visitor.visitor,await service.finishGoogle(visitor));
  for(const [current,stale] of [[owner,null],[owner,crypto.randomUUID()],[visitor,owner.account.id]]) {
    await assert.rejects(service.interpret(current,{...dream(),consent:true,consentAccount:stale}),{code:'consent_account_changed'});
  }
  assert.equal(calls,0);
  assert.equal((await service.status(owner)).allowance.remaining,1);
  assert.equal((await service.interpret(owner,{...dream(),consent:true,consentAccount:owner.account.id})).status,'ready');
  assert.equal(calls,1);
});

test('A failed second preview stays available until the opening succeeds on manual retry',async t=>{
  const google={finish:async()=>({subject:'reader-3',email:'demo@example.test'})};
  let calls=0;
  const model=deepSeekModel({DREAM_AI_MODEL:'deepseek-flash',DREAM_AI_ENABLED:'1',DEEPSEEK_API_KEY:'fixture'},async()=>{
    calls++;
    const report={title:'The bell',summary:'A choice',symbols:['A stream','A bell'],emotion:'Change',perspectives:['Memory','Time'],
      life:'An everyday example',takeaway:'Pause',questions:'Who rang it?',chapters:[{heading:'Crossing',reading:'A thought',connection:'A detail'}]};
    if(calls===2)delete report.symbols;
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(report)}}]});
  });
  const {guest,service,db}=setup(t,{google,model,production:true,stripe:{}});
  const v=await guest();
  const owner=await service.identify(v.visitor,await service.finishGoogle(v));
  await service.interpret(owner,{...dream(),consent:true});
  const input={...dream(),dream:'A wolf crossed a stream. Then a bell rang in the fog. '.repeat(20).slice(0,898),preview:true,consent:true};
  const failed=await service.interpret(owner,input);
  assert.equal(failed.reason,'report_incomplete');
  assert.equal(failed.locked,true);
  assert.equal(failed.result,null);
  assert.equal((await service.status(owner)).previewAvailable,true);
  assert.deepEqual(JSON.parse((await db.one('SELECT usage FROM interpretations WHERE id=?',failed.id)).usage),
    {failure:'model_invalid',field:'symbols'});
  assert.equal((await service.getRequestResult(owner,input.requestKey)).reason,'report_incomplete');
  assert.equal((await service.interpret(owner,input)).status,'failed');
  assert.equal(calls,2);
  const next=await service.interpret(owner,{...input,requestKey:crypto.randomUUID()});
  assert.equal(next.status,'ready');
  assert.equal(next.result.summary,'A choice');
  assert.equal(next.result.symbols,'A stream\n\nA bell');
  assert.ok(next.result.previewBlocks.length);
  assert.equal(next.result.takeaway,undefined);
  assert.equal((await service.status(owner)).previewAvailable,false);
  assert.equal(calls,3);
});

test('DeepSeek requires consent, preserves credit on errors and bounds daily calls across visitors',async t=>{
  const env={DREAM_AI_MODEL:'deepseek-flash',DREAM_AI_ENABLED:'1',DEEPSEEK_API_KEY:'fixture'};
  assert.equal(deepSeekModel({...env,DREAM_AI_ENABLED:'0'}),null);
  assert.equal(deepSeekModel({...env,DEEPSEEK_API_KEY:''}),null);
  let calls=0;
  const reading={title:'A quiet lake',summary:'A',symbols:'B',chapters:[{heading:'Lake',reading:'C',connection:'An alternative'}],
    emotion:'D',perspectives:'E',life:'F',takeaway:'G',questions:['Why?'],details:'fake',extra:true};
  const model=deepSeekModel(env,async (url,request)=>{
    calls++;
    const body=JSON.parse(request.body);
    assert.equal(url,'https://api.deepseek.com/chat/completions');
    assert.equal(request.redirect,'manual');
    assert.equal(request.headers.Authorization,'Bearer fixture');
    assert.equal(body.messages[1].content,dream().dream);
    assert.match(body.messages[0].content,/turning point/);
    assert.match(body.messages[0].content,/one possible everyday situation/);
    assert.match(body.messages[0].content,/one small optional action/);
    assert.equal(body.max_tokens,1400);
    assert.equal(body.response_format.type,'json_object');
    assert.equal(body.thinking.type,'disabled');
    if (calls===1) return new Response('private provider failure',{status:503});
    return Response.json({choices:[{finish_reason:'stop',message:{content:calls===2?'{}':JSON.stringify(reading)}}],
      usage:{prompt_tokens:50,completion_tokens:30,prompt_cache_hit_tokens:10}});
  });
  let time=Date.UTC(2026,11,15);
  const {guest,service,db}=setup(t,{local:false,production:true,model,dailyLimit:3,now:()=>time});
  const visitor=await guest(), other=await guest();
  const submit=()=>({...dream(),consent:true});
  await assert.rejects(service.interpret(visitor,dream()),{code:'consent_required'});
  assert.equal(calls,0);
  for (let i=0;i<2;i++) {
    const failed=await service.interpret(visitor,submit());
    assert.equal(failed.status,'failed');
    assert.equal(failed.usage,undefined);
    const stats=await db.one('SELECT usage FROM interpretations WHERE id=?',failed.id);
    assert.deepEqual(JSON.parse(stats.usage),i===0?{failure:'provider_http_503'}:{failure:'model_invalid',field:'chapters'});
    assert.equal(failed.reason,i===0?'temporarily_unavailable':'report_incomplete');
    assert.equal((await service.status(visitor)).allowance.remaining,1);
  }
  const input=submit();
  const result=await service.interpret(visitor,input);
  assert.equal(result.status,'ready');
  assert.equal(result.signInRequired,false);
  assert.deepEqual(result.result.questions,reading.questions);
  assert.equal(result.result.extra,undefined);
  assert.equal((await service.interpret(visitor,input)).id,result.id);
  assert.equal(JSON.parse((await db.one('SELECT usage FROM interpretations WHERE id=?',result.id)).usage).inputTokens,50);
  assert.equal((await service.status(visitor)).allowance.remaining,0);
  await assert.rejects(service.getResult(other,result.id),{status:404});
  await assert.rejects(service.interpret(other,submit()),{code:'daily_limit'});
  assert.equal(calls,3);
  time=result.expiresAt;
  await assert.rejects(service.getResult(visitor,result.id),{status:404});
  await assert.rejects(service.interpret(visitor,submit()),{code:'sign_in_required'});
  assert.equal((await service.interpret(other,submit())).status,'ready');
});

test('production content release accepts support but never falls back to demo providers',async t=>{
  const {guest,service,db}=setup(t,{local:false,production:true});
  const visitor=await guest();
  const state=await service.status(visitor);
  assert.equal(state.mode,'production');
  assert.deepEqual(state.services,{ai:false,email:false,stripe:false});
  await assert.rejects(service.interpret(visitor,dream()),{code:'ai_unavailable'});
  await assert.rejects(service.requestLogin(visitor,'reader@example.test'),{code:'email_unavailable'});
  const receipt=await service.support(visitor,{type:'Privacy request',message:'Synthetic request',email:'reader@example.test'});
  assert.equal((await db.one('SELECT count(*) AS n FROM support_requests WHERE id=?',receipt.id)).n,1);
  assert.equal((await db.one('SELECT count(*) AS n FROM interpretations')).n,0);
});

test('D1 migration contract preserves ownership, single-use login and free quota after deletion', async t=>{
  const {guest,service,login}=setup(t);
  const original=await guest();
  const other=await guest();
  const input=dream();
  const result=await service.interpret(original,input);
  assert.equal((await service.interpret(original,input)).id,result.id);
  await assert.rejects(service.getResult(other,result.id),{status:404});
  const {identity,test,token}=await login(original);
  await assert.rejects(service.finishLogin(original,test.localToken),{code:'invalid_login'});
  await assert.rejects(service.getResult(original,result.id),{status:404});
  const entry=await service.saveResult(identity,result.id);
  assert.equal((await service.saveResult(identity,result.id)).id,entry.id);
  const foreign=(await login(other,'other@example.test')).identity;
  await assert.rejects(service.getEntry(foreign,entry.id),{status:404});
  await assert.rejects(service.deleteEntry(foreign,entry.id),{status:404});
  await service.deleteEntry(identity,entry.id);
  await assert.rejects(service.getResult(identity,result.id),{status:404});
  assert.equal((await service.status(identity)).allowance.remaining,0);
  await service.clearSession(token);
  assert.equal((await service.identify(original.visitor,token)).account,null);
});

test('D1 reservation holds one slot until failure, then a new key can retry',async t=>{
  let fail;
  let called=0;
  const {guest,service}=setup(t,{model:text=>{
    if (called++===0) return new Promise((_resolve,reject)=>{fail=reject;});
    return sampleInterpretation(text);
  }});
  const identity=await guest();
  const input=dream();
  const pending=service.interpret(identity,input);
  for(let i=0;i<20&&!fail;i++) await new Promise(resolve=>setImmediate(resolve));
  assert.ok(fail);
  assert.equal((await service.interpret(identity,input)).status,'processing');
  await assert.rejects(service.interpret(identity,dream()),{code:'free_used'});
  fail(Error('fixture provider fail'));
  assert.equal((await pending).status,'failed');
  assert.equal((await service.interpret(identity,input)).status,'failed');
  assert.equal((await service.interpret(identity,dream())).status,'ready');
});

test('D1 billing atomically validates consent, confirms once, and keeps refund separate',async t=>{
  const {guest,login,service,billing,db}=setup(t);
  const {identity}=await login(await guest());
  const body={plan:'annual',requestKey:crypto.randomUUID(),consent:true,agreementVersion};
  await assert.rejects(billing.start(identity,{...body,consent:false}),{code:'consent_required'});
  const pending=await billing.start(identity,body);
  assert.equal(pending.amount,3999);
  assert.equal((await billing.start(identity,body)).id,pending.id);
  assert.equal((await service.status(identity)).membership,null);
  await billing.settleLocal(identity,pending.id,'paid');
  await billing.settleLocal(identity,pending.id,'paid');
  assert.equal((await service.status(identity)).allowance.unlimited,true);
  assert.equal((await db.one('SELECT count(*) AS n FROM provider_events')).n,1);
  await billing.cancel(identity);
  assert.equal((await service.status(identity)).membership.renews,false);
  const refund=await service.support(identity,{type:'refund',message:pending.id});
  assert.equal((await service.support(identity,{type:'refund',message:pending.id})).id,refund.id);
  assert.equal((await billing.status(identity,pending.id)).status,'paid');
});

test('provider adapters use defined server credentials and avoid persistent model storage',async()=>{
  assert.equal(openAiModel({}),null);
  assert.equal(cloudflareMailer({},'https://preview.example.test'),null);
  const dreamText='A fictional test dream.';
  const sample=sampleInterpretation(dreamText).result;
  let modelCalled=false;
  const model=openAiModel({OPENAI_API_KEY:'local-fixture',DREAM_AI_MODEL:'fixture'},async (url,request)=>{
    modelCalled=true;
    assert.equal(url,'https://api.openai.com/v1/responses');
    const payload=JSON.parse(request.body);
    assert.equal(payload.store,false);
    assert.equal(payload.input,dreamText);
    return Response.json({status:'completed',model:'fixture',output:[
      {type:'message',content:[{type:'output_text',text:JSON.stringify(sample)}]},
    ]});
  });
  assert.equal((await model(dreamText)).result.details,dreamText);
  assert.equal(modelCalled,true);
  const env = {DREAM_EMAIL_FROM:'support@dreaminterpretation.online', DREAM_EMAIL_ENABLED:'1',
    AUTH_EMAIL:{send:async message=>{
      assert.equal(message.from.email,'support@dreaminterpretation.online');
      assert.equal(message.to,'reader@example.test');
      assert.match(message.text,/view=sent#token=local-token/);
    }}};
  const origin='https://preview.example.test';
  assert.equal(cloudflareMailer({...env,DREAM_EMAIL_ENABLED:'0'},origin),null);
  assert.equal(cloudflareMailer({...env,DREAM_EMAIL_FROM:'other@example.test'},origin),null);
  await cloudflareMailer(env,origin)('reader@example.test','local-token');
});

test('undelivered Cloudflare email cannot be redeemed and never exposes provider details',async t=>{
  let token;
  const {service,guest}=setup(t,{local:false,sendLogin:async (_,value)=>{token=value; throw Error('provider details');}});
  const user=await guest();
  await assert.rejects(service.requestLogin(user,'reader@example.test'),{status:502,code:'email_delivery_failed'});
  await assert.rejects(service.finishLogin(user,token),{code:'invalid_login'});
});

test('staff queue has 500 unpublished unique topics, scoped decisions and aggregate counts',async t=>{
  const {service,guest,login}=setup(t);
  const workspace=service.workspace;
  const visitor=await guest();
  await assert.rejects(workspace.queue(visitor),{status:401});
  const reader=(await login(visitor)).identity;
  await assert.rejects(workspace.summary(reader),{status:403});
  await assert.rejects(workspace.review(reader,{slug:'lion',decision:'hold'}),{status:403});
  const staff=(await login(await guest(),'staff@example.test')).identity;
  const {items}=await workspace.queue(staff);
  assert.equal(items.length,500);
  assert.equal(new Set(items.map(item=>item.slug)).size,500);
  assert.ok(items.every(item=>/^[a-z-]+$/.test(item.slug)&&item.status==='pending'));
  assert.equal((await workspace.summary(staff)).accounts,2);
  await assert.rejects(workspace.review(staff,{slug:'lion',decision:'publish'}),{status:400});
  await workspace.review(staff,{slug:'lion',decision:'shortlist'});
  await workspace.review(staff,{slug:'lion',decision:'hold'});
  assert.equal((await workspace.queue(staff)).items.find(x=>x.slug==='lion').status,'hold');
});

test('Production guest HTTP grants one private full reading and gates the second even after deletion',async t=>{
  let calls=0;
  const {service,guest}=setup(t,{production:true,stripe:{},model:async(dream,options)=>{
    calls++;
    assert.equal(options.preview,false);
    return sampleInterpretation(dream);
  }});
  const origin='https://example.test',handle=makeHandler({service,origin,production:true});
  const v=await guest(),cookie='dream_visitor='+v.visitor;
  const input={...dream(),consent:true,consentAccount:null,preview:false};
  const post=(body,c=cookie)=>handle(new Request(origin+'/api/interpretations',{method:'POST',
    headers:{origin,cookie:c,'Content-Type':'application/json'},body:JSON.stringify(body)}),['interpretations']);
  assert.equal((await post(input,'')).status,400);
  assert.equal((await post({...input,consent:false})).status,400);
  assert.equal((await post({...input,preview:true})).status,401);
  assert.equal(calls,0);
  const response=await post(input);
  assert.equal(response.status,200);
  const reading=await response.json();
  assert.equal(reading.locked,false);
  assert.equal(reading.result.details,input.dream);
  assert.ok(reading.result.questions);
  assert.equal((await (await post(input)).json()).id,reading.id);
  assert.equal((await post({...input,requestKey:crypto.randomUUID()})).status,401);
  assert.equal((await service.getResult(v,reading.id)).originalDream,input.dream);
  await assert.rejects(service.deleteReading(await guest(),reading.id),{status:404});
  assert.equal((await handle(new Request(origin+'/api/interpretations/recent',{headers:{cookie}}),['interpretations','recent'])).status,401);
  await service.deleteReading(v,reading.id);
  await assert.rejects(service.getResult(v,reading.id),{status:404});
  assert.equal((await post({...input,requestKey:crypto.randomUUID()})).status,401);
  assert.equal(calls,1);
});

test('Guest network limits count new model calls only, leaving signed-in accounts and retries independent',async t=>{
  let calls=0,time=Date.now();
  const {service,guest,login}=setup(t,{production:true,rateKey:'fixture',now:()=>time,
    model:async text=>{calls++;return sampleInterpretation(text);}});
  const submit=()=>({...dream(),consent:true});
  const v=await guest(),input=submit();
  for(let i=0;i<4;i++)await service.interpret(v,input);
  for(let i=0;i<2;i++)await service.interpret(await guest(),submit());
  const limited=await guest();
  await assert.rejects(service.interpret(limited,submit()),{code:'sign_in_required'});
  assert.equal(calls,3);
  assert.equal((await service.interpret(v,input)).result.details,input.dream);
  await service.interpret((await login(limited)).identity,submit());
  time+=3600000;
  await service.interpret(await guest(),submit());
  assert.equal(calls,5);
});

for(const recent of [false,true])test('Staged reading preserves the opening, blocks concurrent completions and spends one credit only on success (v'+(recent?3:2)+')',async t=>{
  const requests=[],time=Date.now();
  let legacy;
  const busy=Promise.withResolvers(),resume=Promise.withResolvers();
  const model=deepSeekModel({DREAM_AI_MODEL:'deepseek-flash',DREAM_AI_ENABLED:'1',DEEPSEEK_API_KEY:'fixture'},async(_,request)=>{
    requests.push(JSON.parse(request.body));
    const opening=recent?{title:'The silver wolf',hook:'You chose to follow.',meaning:'Uncertainty may feel welcome.',evidence:'You approached the wolf.',
      symbolHeading:'Taking a chance',recent:'A new route may seem inviting.',previewQuestions:['Why a silver lake?']}:{title:'The silver wolf',hook:'You followed a wolf.',summary:'Following the wolf',symbolHeading:'The guide',symbols:'A guide',previewQuestions:['Why a silver lake?']};
    const rest=recent?{answers:['The silver light echoes the wolf.'],situations:[{heading:'Choice',reading:'Making time',connection:'An invitation'}],
      needs:'Freedom',clues:[{heading:'The wolf',reading:'A guide'}],overlooked:'Relief',takeaway:'Pause',questions:['What changed?']}:{answers:['The silver light echoes the wolf.'],emotion:'Relief',perspectives:'Curiosity',life:'A new friendship',takeaway:'Pause',questions:['What changed?'],
      chapters:[{heading:'The lake',reading:'The wolf waited.',connection:'A moment of trust.'}]};
    legacy=parsePreview(JSON.stringify(opening));
    if(requests.length===4){busy.resolve();await resume.promise;}
    const report=[null,{...opening,...rest},{...opening,...rest},{...rest,answers:[]},rest][requests.length];
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(report)}}]});
  });
  const {db,guest,login,service}=setup(t,{production:true,stripe:{},model,now:()=>time});
  const owner=(await login(await guest())).identity,other=(await login(await guest(),'another@example.test')).identity;
  const input={...dream(),dream:'A wolf led me to a silver lake.',preview:true,consent:true};
  await service.interpret(owner,{...dream(),consent:true});
  const {id}=await service.interpret(owner,input);
  // Restore a pre-upgrade row. New generations always store a complete report.
  await db.exec('UPDATE interpretations SET output=? WHERE id=?',JSON.stringify(legacy),id);
  assert.deepEqual(Object.keys(JSON.parse((await db.one('SELECT output FROM interpretations WHERE id=?',id)).output)).sort(),['previewQuestions','stage','summary','symbolHeading','symbols','title',...(recent?['version']:[])]);
  const view=await service.getResult(owner,id);
  assert.equal(view.needsCompletion,true);
  assert.equal(view.originalDream,input.dream);
  assert.equal(view.title,'The silver wolf');
  assert.deepEqual(view.result,recent?{summary:'You chose to follow.\n\nUncertainty may feel welcome.\n\nYou approached the wolf.',symbolHeading:'Taking a chance',symbols:'A new route may seem inviting.',previewQuestions:['Why a silver lake?']}:{summary:'You followed a wolf.\n\nFollowing the wolf',symbolHeading:'The guide',symbols:'A guide',previewQuestions:['Why a silver lake?']});
  assert.equal((await service.interpret(owner,input)).id,id);
  const again=(await login(await guest())).identity;
  assert.equal((await service.status(again)).previewId,id);
  await assert.rejects(service.interpret(again,{...input,requestKey:crypto.randomUUID()}),{code:'free_used'});
  await assert.rejects(service.interpret(again,{...dream(),consent:true}),{code:'free_used'});
  assert.equal((await service.recentReadings(again)).length,2);
  assert.deepEqual(await service.recentReadings(other),[]);
  await assert.rejects(service.getResult(other,id),{status:404});
  await assert.rejects(service.deleteReading(other,id),{status:404});
  await assert.rejects(service.unlock(owner,id),{status:402});
  await db.exec("INSERT INTO subscriptions VALUES (?,?,?,NULL,'monthly','active',1,?,?,?)",owner.account.id,'stripe-live','sub-demo',time,time+86400000*30,time);
  const consent={consent:true,consentAccount:owner.account.id};
  await assert.rejects(service.interpret(again,{...input,requestKey:crypto.randomUUID()}),{code:'preview_changed'});
  assert.equal((await service.status(owner)).allowance.unlimited,true);
  await assert.rejects(service.unlock(owner,id),{code:'consent_required'});
  assert.equal(requests.length,2);
  await assert.rejects(service.unlock(owner,id,consent),{code:'completion_failed'});
  assert.equal((await service.status(owner)).allowance.unlimited,true);
  assert.deepEqual((await service.getResult(owner,id)).result,view.result);
  const pending=service.unlock(owner,id,consent);
  await busy.promise;
  await assert.rejects(service.unlock(again,id,consent),{code:'unlock_unavailable'});
  await assert.rejects(service.deleteReading(owner,id),{code:'busy'});
  resume.resolve();
  const finished=await pending;
  assert.equal(finished.result.title,view.title);
  assert.equal(finished.result.summary,view.result.summary);
  assert.equal(finished.result.symbolHeading,view.result.symbolHeading);
  assert.deepEqual(finished.result.followUps,[{question:'Why a silver lake?',answer:'The silver light echoes the wolf.'}]);
  assert.deepEqual(JSON.parse(requests[3].messages[1].content).opening.previewQuestions,view.result.previewQuestions);
  assert.equal(finished.result.previewQuestions,undefined);
  assert.equal(finished.result.version,recent?3:2);
  assert.equal((recent?finished.result.situations:finished.result.chapters).length,1);
  assert.equal(finished.result.details,input.dream);
  assert.equal(JSON.parse(requests[3].messages[1].content).opening.title,view.title);
  assert.equal((await service.unlock(owner,id,consent)).locked,false);
  assert.equal((await service.status(owner)).allowance.unlimited,true);
  assert.equal((await service.recentReadings(owner)).length,2);
  await service.deleteReading(owner,id);
  assert.equal((await service.status(owner)).allowance.unlimited,true);
  await db.exec("UPDATE subscriptions SET status='ended'");
  assert.equal((await service.status(owner)).previewAvailable,false);
  assert.equal(requests.length,4);
});

test('A new session can reread a retained full report and locked preview without inference or new credits',async t=>{
  let time=Date.now(),calls=0;
  const model=async(text,{preview})=>{
    calls++;
    const output=sampleInterpretation(text);
    output.result.title=preview?'Second dream':'First dream';
    if(preview)output.result.stage='opening';
    return output;
  };
  const {service,guest,login,db}=setup(t,{production:true,stripe:{},now:()=>time,model});
  const owner=(await login(await guest())).identity;
  const choice={consent:true,consentAccount:owner.account.id,keepReading:true};
  const first=await service.interpret(owner,{...dream(),...choice});
  time+=5000;
  const payload={...dream(),dream:'A fictional lighthouse.',preview:true,...choice};
  const preview=await service.interpret(owner,payload);
  assert.equal(first.savedId,first.id);
  assert.equal(first.expiresAt,null);
  assert.equal(preview.savedId,null);
  assert.equal(preview.expiresAt,null);
  assert.equal((await service.interpret(owner,payload)).id,preview.id);
  assert.equal((await service.journalTools.preferences(owner)).autoSave,false);
  time+=100*86400000;
  const back=(await login(await guest())).identity;
  const other=(await login(await guest(),'other@example.test')).identity;
  const offline=createD1Service(db,{production:true,now:()=>time});
  assert.equal((await offline.status(back)).previewId,preview.id);
  assert.equal((await offline.getResult(back,preview.id)).originalDream,payload.dream);
  for(let i=0;i<3;i++){
    assert.equal((await service.status(back)).previewId,preview.id);
    assert.deepEqual((await service.recentReadings(back)).map(r=>r.id),[preview.id,first.id]);
    const full=await service.getResult(back,first.id);
    assert.equal(full.originalDream,dream().dream);
    assert.deepEqual(full.result,first.result);
    const saved=await service.getResult(back,preview.id);
    assert.equal(saved.originalDream,payload.dream);
    assert.equal(saved.locked,true);
    assert.deepEqual(Object.keys(saved.result),['summary','symbols']);
    assert.deepEqual(saved.result,preview.result);
  }
  await assert.rejects(service.getResult(other,preview.id),{status:404});
  await assert.rejects(service.keepPreview(other,preview.id),{status:404});
  await assert.rejects(service.saveResult(back,preview.id),{status:402});
  await assert.rejects(service.unlock(back,preview.id,choice),{status:402});
  await service.deleteReading(back,preview.id);
  await assert.rejects(service.keepPreview(back,preview.id),{status:404});
  assert.equal((await service.status(back)).previewId,null);
  assert.deepEqual((await service.recentReadings(back)).map(r=>r.id),[first.id]);
  await service.deleteEntry(back,first.id);
  assert.deepEqual(await service.recentReadings(back),[]);
  assert.equal((await service.status(back)).previewAvailable,false);
  for(const preview of [false,true])await assert.rejects(service.interpret(back,{...dream(),...choice,preview}),{code:'free_used'});
  assert.equal(calls,2);
});

test('A still-valid temporary preview can be retained, then completed once after subscribing',async t=>{
  let time=Date.now(),calls=0;
  const model=async(text,{preview,opening})=>{
    calls++;
    const fixture=sampleInterpretation(text);
    if(preview)fixture.result.stage='opening';
    if(opening)Object.assign(fixture.result,{version:2,chapters:[{heading:'The lake'}]});
    return fixture;
  };
  const {db,guest,login,service}=setup(t,{production:true,stripe:{},now:()=>time,model});
  const {identity,token}=await login(await guest());
  const owner=identity.account.id,choice={consent:true,consentAccount:owner,keepReading:false};
  const first=await service.interpret(identity,{...dream(),...choice});
  const {id,expiresAt}=await service.interpret(identity,{...dream(),...choice,preview:true});
  assert.equal(expiresAt,time+86400000);
  const origin='https://example.test',handle=makeHandler({service,origin,production:true});
  const keep=()=>handle(new Request(origin+'/api/interpretations/'+id+'/keep-preview',{method:'POST',body:'{}',
    headers:{origin,'content-type':'application/json',cookie:'dream_visitor='+identity.visitor+'; dream_session='+token}}),['interpretations',id,'keep-preview']);
  assert.equal((await keep()).status,200);
  assert.equal((await keep()).status,200);
  time=expiresAt+1000;
  await assert.rejects(service.getResult(identity,first.id),{status:404});
  assert.equal((await service.getResult(identity,id)).expiresAt,null);
  assert.equal(calls,2);
  await db.exec("INSERT INTO subscriptions VALUES (?,'local','sub_demo',NULL,'annual','active',1,?,?,?)",owner,time,time+90*86400000,time);
  const opened=await service.unlock(identity,id,choice);
  assert.equal(opened.savedId,id);
  assert.equal(opened.locked,false);
  assert.equal((await service.unlock(identity,id,choice)).savedId,id);
  assert.equal((await service.status(identity)).previewId,null);
  assert.equal(calls,3);
});

test('Deleted or expired dreams leave no readable content or additional free previews',async t=>{
  let time=Date.now();
  const {db,guest,login,service}=setup(t,{production:true,stripe:{},now:()=>time});
  const owner=(await login(await guest())).identity;
  const first=await service.interpret(owner,{...dream(),consent:true});
  const second=await service.interpret(owner,{...dream(),preview:true,consent:true});
  await service.deleteReading(owner,second.id);
  const row=await db.one('SELECT dream,output FROM interpretations WHERE id=?',second.id);
  assert.equal(row.dream,'');assert.equal(row.output,null);
  await assert.rejects(service.getResult(owner,second.id),{status:404});
  assert.equal((await service.status(owner)).previewId,null);
  assert.equal((await service.recentReadings(owner)).length,1);
  time+=86400001;
  await assert.rejects(service.getResult(owner,first.id),{status:404});
  assert.deepEqual(await service.recentReadings(owner),[]);
  assert.equal((await service.status(owner)).previewAvailable,false);
  await assert.rejects(service.interpret(owner,{...dream(),preview:true,consent:true}),{code:'free_used'});
});

test('Signed-in history and deletion APIs respect retention, journal ownership and preview expiry',async t=>{
  let time=Date.now();
  const {guest,login,service}=setup(t,{production:true,stripe:{},now:()=>time});
  const {identity,token}=await login(await guest());
  const first=await service.interpret(identity,{...dream(),consent:true});
  await service.saveResult(identity,first.id);
  const second=await service.interpret(identity,{...dream(),preview:true,consent:true});
  const origin='https://example.test',handle=makeHandler({service,origin,production:true});
  const call=(id,method='GET')=>handle(new Request(origin+'/api/interpretations/'+id,{method,
    headers:{origin,cookie:'dream_visitor='+identity.visitor+'; dream_session='+token}}),['interpretations',id]);
  const response=await call('recent');
  assert.match(response.headers.get('cache-control'),/no-store/);
  const {items}=await response.json();
  assert.equal(items.length,2);
  assert.ok(items.every(row=>!('originalDream' in row)&&!('result' in row)));
  assert.equal((await call(first.id,'DELETE')).status,409);
  time=second.expiresAt;
  await assert.rejects(service.keepPreview(identity,second.id),{status:404});
  assert.equal((await call(second.id)).status,404);
  assert.equal((await service.status(identity)).previewAvailable,false);
  assert.equal((await service.status(identity)).previewId,null);
  assert.deepEqual((await (await call('recent')).json()).items.map(r=>r.id),[first.id]);
  assert.equal((await (await call(first.id)).json()).originalDream,dream().dream);
  await assert.rejects(service.interpret(identity,{...dream(),preview:true,consent:true}),{code:'free_used'});
});

test('Account cards require an owner and return only short original excerpts and private art references',async t=>{
  let time=Date.now();
  const {service,guest,login}=setup(t,{production:true,stripe:{},now:()=>time,artists:{free:async()=>fakeJpeg}});
  const origin='https://example.test',handle=makeHandler({service,origin,production:true});
  const read=(cookie='')=>handle(new Request(origin+'/api/account/readings',{headers:{cookie}}),['account','readings']);
  assert.equal((await read()).status,401);
  const {identity:owner,token}=await login(await guest());
  const other=(await login(await guest(),'else@example.test')).identity;
  const first=await service.interpret(owner,{...dream(),dream:'The stars were reflected in a lake. '.repeat(7)+'Private ending.',consent:true});
  const entry=await service.saveResult(owner,first.id);
  const job=await service.art.start(owner,draw(entry));
  const preview=await service.interpret(owner,{...dream(),preview:true,consent:true});
  const response=await read('dream_visitor='+owner.visitor+'; dream_session='+token);
  assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/no-store/);
  const page=await response.json();
  assert.equal(page.owner,owner.account.id);
  assert.deepEqual(page.items.map(i=>i.id),[preview.id,first.id]);
  assert.equal(page.items[0].locked,true);
  assert.equal(page.items[0].artId,null);
  assert.equal(page.items[1].artId,job.id);
  assert.match(page.items[1].excerpt,/^The stars.*…$/);
  assert.doesNotMatch(JSON.stringify(page),/Private ending|image_data|originalDream|questions|result/);
  assert.deepEqual((await service.accountReadings(other)).items,[]);
  assert.deepEqual((await service.accountReadings(other,first.id)).items,[]);
  await assert.rejects(service.art.image(other,job.id),{status:404});
  time+=86400001;
  assert.deepEqual((await service.accountReadings(owner)).items.map(i=>i.id),[first.id]);
  await service.deleteEntry(owner,entry.id);
  assert.deepEqual((await service.accountReadings(owner)).items,[]);
});

test('Account pagination keeps equal-time readings distinct and validates the cursor',async t=>{
  const now=Date.now();
  const {service,db,guest,login}=setup(t,{now:()=>now});
  const owner=(await login(await guest())).identity;
  await db.exec("INSERT INTO subscriptions VALUES (?,?,?,NULL,'monthly','active',1,?,?,?)",owner.account.id,'test','sub-account',now,now+86400000*30,now);
  const ids=[];
  for(let n=0;n<8;n++){
    const user=n>=5?(await login(await guest())).identity:owner;
    ids.push((await service.interpret(user,dream())).id);
  }
  const first=await service.accountReadings(owner);
  assert.equal(first.items.length,6);
  const second=await service.accountReadings(owner,first.next);
  assert.equal(second.items.length,2);
  assert.equal(second.next,null);
  assert.deepEqual([...first.items,...second.items].map(i=>i.id).sort(),ids.sort());
  await assert.rejects(service.accountReadings(owner,'bad'),{status:400});
});
test('Journal auto-save is opt-in, private, idempotent and skips locked previews and drafts',async t=>{
  let time=Date.UTC(2026,11,18);
  const {service,login,guest,db}=setup(t,{production:true,stripe:{},now:()=>time});
  const owner=(await login(await guest())).identity,other=(await login(await guest(),'other@example.test')).identity;
  const expectedOwner=owner.account.id,tools=service.journalTools;
  assert.equal((await tools.preferences(owner)).autoSave,false);
  await assert.rejects(tools.preferences(other,{expectedOwner,autoSave:true}),{status:409});
  await assert.rejects(tools.preferences(owner,{expectedOwner,autoSave:'yes'}),{status:400});
  await tools.preferences(owner,{expectedOwner,autoSave:true});
  assert.equal((await tools.preferences(other)).autoSave,false);
  const body={...dream(),consent:true};
  const full=await service.interpret(owner,body);
  assert.equal(full.savedId,full.id);
  assert.equal((await service.interpret(owner,body)).savedId,full.id);
  assert.equal((await service.saveResult(owner,full.id)).id,full.id);
  assert.equal((await service.getResult(owner,full.id)).expiresAt,null);
  const preview=await service.interpret(owner,{...dream(),consent:true,preview:true});
  assert.equal(preview.savedId,null);
  assert.equal((await service.entries(owner)).length,1);
  await db.exec("INSERT INTO subscriptions VALUES (?,'local','sub_demo',NULL,'annual','active',1,?,?,?)",expectedOwner,time,time+90*86400000,time);
  const opened=await service.unlock(owner,preview.id);
  assert.equal(opened.savedId,preview.id);
  assert.equal((await service.entries(owner)).length,2);
  time+=1000;
  const current=await service.interpret(owner,{...dream(),consent:true,entryId:full.id});
  assert.equal(current.savedId,full.id);
  assert.equal((await service.getEntry(owner,full.id)).history.length,2);
  await tools.preferences(owner,{expectedOwner,autoSave:false});
  const temporary=await service.interpret(owner,{...dream(),consent:true});
  assert.equal(temporary.savedId,null);
  assert.equal((await service.entries(owner)).length,2);
  assert.equal((await service.entries(other)).length,0);
});

test('Journal calendar, mood, favorites, thumbnails and monthly review respect ownership and membership',async t=>{
  let time=Date.UTC(2026,0,31,23);
  const {service:s,login,guest,billing}=setup(t,{now:()=>time,artists:{member:async()=>fakeJpeg}});
  const a=(await login(await guest())).identity,b=(await login(await guest(),'second@example.test')).identity;
  const tools=s.journalTools,expectedOwner=a.account.id;
  const first=await s.writeEntry(a,null,{title:'First',description:'A train, a train. The moon.',mood:'Calm'});
  const second=await s.writeEntry(a,null,{description:'A train crossed under the moon.',date:'2026-01-21',mood:'Curious'});
  await s.writeEntry(b,null,{description:'A train and the moon.',date:'2026-01-01'});
  await assert.rejects(s.writeEntry(a,null,{description:'A lake',mood:'not-a-tag'}),{status:400});
  await assert.rejects(tools.review(a,'2026-01'),{status:403});
  await assert.rejects(tools.review(a,'2026-13'),{status:400});
  await assert.rejects(tools.favorite(b,first.id,{expectedOwner:b.account.id,favorite:true}),{status:404});
  await tools.favorite(a,first.id,{expectedOwner,favorite:true});
  const order=await billing.start(a,{plan:'monthly',requestKey:crypto.randomUUID(),consent:true,agreementVersion});
  await billing.settleLocal(a,order.id,'paid');
  const art=await s.art.start(a,draw(second,'member'));
  time+=86400000;
  const edited=await s.writeEntry(a,first.id,{...first,title:'Winter'});
  assert.equal(edited.favorite,true);
  assert.equal(edited.recordedAt,first.recordedAt);
  const all=await s.entries(a);
  assert.equal(all.find(e=>e.id===second.id).artId,art.id);
  const jan=await tools.review(a,'2026-01');
  assert.equal(jan.total,2);
  assert.equal(jan.nights,2);
  assert.equal(jan.symbols.find(s=>s.slug==='train').ids.length,2);
  assert.deepEqual(jan.patterns[0].ids,[second.id,first.id]);
  assert.equal(jan.moods.length,2);
  assert.equal((await tools.review(a,'2026-02')).total,0);
  const feb=await s.writeEntry(a,null,{description:'The moon above a train in winter.',mood:'Joyful'});
  const report=await tools.review(a,'2026-02');
  assert.equal(report.total,1);
  assert.equal(report.recurring.length,1);
  assert.deepEqual(report.recurring[0].ids,[second.id,first.id,feb.id]);
  assert.deepEqual(report.recurring[0].names,['Moon','Train']);
  const extra=await s.writeEntry(a,null,{date:'2026-02-03',description:'A train under the moon again.'});
  const more=await tools.review(a,'2026-02');
  assert.equal(more.recurring.length,1);
  assert.deepEqual(more.recurring[0].ids,[second.id,first.id,feb.id,extra.id]);
  await s.deleteEntry(a,extra.id);
  await s.deleteEntry(a,feb.id);
  await s.deleteEntry(a,first.id);
  assert.equal((await tools.review(a,'2026-01')).patterns.length,0);
  time+=45*86400000;
  await assert.rejects(tools.review(a,'2026-01'),{status:403});
  assert.equal((await s.entries(a)).length,1);
});
test('A six-column journal write from the previous Worker survives migration and later edits',async t=>{
  const {db,service,login,guest}=setup(t);
  const a=(await login(await guest())).identity,expectedOwner=a.account.id;
  const id=crypto.randomUUID(),time=Date.UTC(2026,1,8);
  await db.exec('INSERT INTO journal VALUES (?,?,?,?,?,?)',id,expectedOwner,'Old','','A blue lake',time);
  const old=await service.getEntry(a,id);
  assert.equal(old.recordedAt,time);
  assert.equal(old.favorite,false);
  await service.journalTools.favorite(a,id,{expectedOwner,favorite:true});
  const changed=await service.writeEntry(a,id,{...old,mood:'Calm',description:'A still blue lake'});
  assert.equal(changed.recordedAt,time);
  assert.equal(changed.favorite,true);
  await assert.rejects(service.writeEntry(a,id,{...old,mood:'Sad'}),{status:409});
  assert.equal((await service.entries(a))[0].mood,'Calm');
  await service.deleteEntry(a,id);
  assert.equal((await db.one('SELECT count(*) n FROM journal_attributes WHERE entry_id=?',id)).n,0);
});
test('Zero-total Stripe Checkout grants only the verified annual trial and requires a matching offer',async()=>{
  const start=1770000000,end=start+7*86400;
  const env={STRIPE_TEST_SECRET_KEY:'sk_test_mock',STRIPE_TEST_WEBHOOK_SECRET:'whsec_fixture',
    STRIPE_TEST_MONTHLY_PRICE_ID:'price_month',STRIPE_TEST_ANNUAL_PRICE_ID:'price_year'};
  const price={id:'price_year',active:true,unit_amount:3999,currency:'usd',livemode:false,
    tax_behavior:'inclusive',recurring:{interval:'year',interval_count:1}};
  const order={id:'order_trial',plan:'annual',amount:0,currency:'usd',provider_ref:'cs_fixture',agreement_version:trialAgreement};
  let args;
  const checkout={id:'cs_fixture',status:'complete',mode:'subscription',payment_status:'paid',amount_total:0,
    currency:'usd',livemode:false,customer:'cus_fixture',client_reference_id:order.id,subscription:'sub_fixture',
    line_items:{data:[{quantity:1,price}]}};
  const sub={id:'sub_fixture',customer:'cus_fixture',livemode:false,status:'trialing',trial_start:start,trial_end:end,
    start_date:start,items:{data:[{quantity:1,price,current_period_end:end}]},
    latest_invoice:{customer:'cus_fixture',parent:{subscription_details:{subscription:'sub_fixture'}},
      currency:'usd',livemode:false,status:'paid',billing_reason:'subscription_create',amount_paid:0,total:0}};
  const client={prices:{retrieve:async()=>price},subscriptions:{retrieve:async()=>sub},
    checkout:{sessions:{create:async data=>{args=data;return {...checkout,url:'https://checkout.stripe.com/fixture'};},
      retrieve:async()=>checkout}}};
  const adapter=stripeAdapter(env,{client});
  await adapter.createCheckout(order,'test@example.test');
  assert.equal(args.subscription_data.trial_period_days,7);
  assert.equal(args.payment_method_collection,'always');
  assert.equal(args.billing_address_collection,'auto');
  checkout.metadata=args.metadata;
  sub.metadata=args.subscription_data.metadata;
  for(const payment of ['paid','no_payment_required']){
    checkout.payment_status=payment;
    const verified=await adapter.verifiedCheckout(order);
    assert.equal(verified.trialing,true);
    assert.equal(verified.anchor,end*1000);
    assert.equal(verified.end,end*1000);
  }
  assert.equal(await adapter.verifiedCheckout({...order,agreement_version:agreementVersion,amount:3999}),null);
  sub.trial_end++;
  await assert.rejects(adapter.verifiedCheckout(order),{code:'offer_mismatch'});
  sub.trial_end=end;
  sub.status='active';
  await assert.rejects(adapter.verifiedCheckout(order),{code:'stripe_payment_pending'});
  sub.status='trialing';
  sub.cancel_at_period_end=true;
  assert.equal((await adapter.verifiedCheckout(order)).renews,false);
});

test('Canceling an annual trial keeps access only to the deadline and failed payment cannot extend it',async t=>{
  let time=Date.UTC(2026,5,1),canceled=false;
  const deadline=time+7*86400000;
  const stripe={provider:'stripe-live',verifyWorker:async raw=>JSON.parse(raw),
    createCheckout:async order=>({id:order.amount?'cs_new':'cs_cancel',url:'https://checkout.stripe.com/fixture'}),
    verifiedCheckout:async()=>({customer:'cus_cancel',reference:'sub_cancel',anchor:deadline,end:deadline,trialing:true}),
    cancelSubscription:async()=>{canceled=true;},
    readSubscription:async()=>({customer:'cus_cancel',status:'past_due',renews:false,paidPeriodEnd:null})};
  const {service,billing,login,guest}=setup(t,{production:true,now:()=>time,stripe,artists:{}});
  const {identity}=await login(await guest());
  const payload={plan:'annual',trialDays:7,consent:true,agreementVersion,requestKey:crypto.randomUUID()};
  const order=await billing.start(identity,payload);
  const event=(id,type,object)=>billing.webhook(JSON.stringify({id,type,data:{object}}),'fixture');
  await event('zero','invoice.paid',{parent:{subscription_details:{subscription:'sub_cancel',metadata:{orderId:order.id}}}});
  await billing.cancel(identity);
  assert.equal(canceled,true);
  const trial=await service.status(identity);
  assert.equal(trial.membership.renews,false);
  assert.equal(trial.allowance.unlimited,true);
  time=deadline;
  assert.equal((await service.status(identity)).allowance.limit,1);
  await event('failed','invoice.payment_failed',{parent:{subscription_details:{subscription:'sub_cancel'}}});
  assert.equal((await service.status(identity)).imageAllowance.tier,'free');
  assert.equal(await billing.latestPaid(identity),null);
  await assert.rejects(billing.start(identity,{...payload,requestKey:crypto.randomUUID()}),{code:'trial_changed'});
  const repeat=await billing.start(identity,{...payload,trialDays:0,requestKey:crypto.randomUUID()});
  assert.equal(repeat.amount,3999);
});

for(const kind of ['guest','saved','edited']){
  test('Only the matching private source can supply a scene to art generation, '+kind,async t=>{
    const text='我梦见在车站等末班车。',scene='A lone traveler waits on a deserted station platform for the last train.';
    let calls=0;
    const model=deepSeekModel({DREAM_AI_MODEL:'deepseek-flash',DREAM_AI_ENABLED:'1',DEEPSEEK_API_KEY:'fixture'},async()=>{
      calls++;
      const content=JSON.stringify({...station,visual:{quote:'车站等末班车',scene}});
      return Response.json({choices:[{finish_reason:'stop',message:{content}}]});
    });
    const sent=[];
    const {service,guest,login}=setup(t,{model,artists:{free:async(...args)=>{sent.push(args);return fakeJpeg;}}});
    const visitor=await guest(),owner=kind==='guest'?visitor:(await login(visitor)).identity;
    const result=await service.interpret(owner,{...dream(),consent:true,dream:text});
    assert.equal(result.status,'ready');
    for(const response of [result,await service.getResult(owner,result.id)]){
      assert.ok(!JSON.stringify(response).includes(scene));
      assert.ok(!Object.hasOwn(response.result,'_art'));
    }
    if(kind==='guest'){
      await service.art.start(owner,{readingId:result.id,style:'auto',requestKey:crypto.randomUUID(),consent:true,tier:'free'});
    }else{
      let entry=await service.saveResult(owner,result.id);
      if(kind==='edited')entry=await service.writeEntry(owner,entry.id,{updatedAt:entry.updatedAt,description:'我在水下看鱼。'});
      await service.art.start(owner,draw(entry));
    }
    assert.equal(calls,1);
    assert.equal(sent.length,1);
    assert.equal(sent[0][2],kind==='edited'?null:scene);
  });
}
