import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {connectD1} from '../cloudflare/d1.mjs';
import {createD1Service} from '../cloudflare/service.mjs';
import {createD1Billing} from '../cloudflare/billing.mjs';
import {deepSeekModel,openAiModel,cloudflareMailer} from '../cloudflare/providers.mjs';
import {agreementVersion} from '../backend/policy.mjs';
import {sampleInterpretation} from '../backend/fixtures.mjs';

function setup(t,options={}) {
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  for (const file of ['0001_initial.sql','0002_session_claim.sql','0003_rate_limits.sql']) {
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
  return {db,service,billing,guest,login};
}
const dream = () => ({requestKey:crypto.randomUUID(),dream:'A fictional lake dream.'});

test('DeepSeek requires consent, preserves credit on errors and bounds daily calls across visitors',async t=>{
  const env={DREAM_AI_MODEL:'deepseek-flash',DREAM_AI_ENABLED:'1',DEEPSEEK_API_KEY:'fixture'};
  assert.equal(deepSeekModel({...env,DREAM_AI_ENABLED:'0'}),null);
  assert.equal(deepSeekModel({...env,DEEPSEEK_API_KEY:''}),null);
  let calls=0;
  const reading={summary:'A',symbols:'B',scenes:'C',emotion:'D',questions:'E',details:'fake',extra:true};
  const model=deepSeekModel(env,async (url,request)=>{
    calls++;
    const body=JSON.parse(request.body);
    assert.equal(url,'https://api.deepseek.com/chat/completions');
    assert.equal(request.redirect,'manual');
    assert.equal(request.headers.Authorization,'Bearer fixture');
    assert.equal(body.messages[1].content,dream().dream);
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
    assert.deepEqual(JSON.parse(stats.usage),{failure:i===0?'provider_http_503':'model_invalid'});
    assert.equal((await service.status(visitor)).allowance.remaining,1);
  }
  const input=submit();
  const result=await service.interpret(visitor,input);
  assert.equal(result.status,'ready');
  assert.equal(result.result.details,input.dream);
  assert.equal(result.result.extra,undefined);
  assert.equal((await service.interpret(visitor,input)).id,result.id);
  assert.equal(JSON.parse((await db.one('SELECT usage FROM interpretations WHERE id=?',result.id)).usage).inputTokens,50);
  assert.equal((await service.status(visitor)).allowance.remaining,0);
  await assert.rejects(service.getResult(other,result.id),{status:404});
  await assert.rejects(service.interpret(other,submit()),{code:'daily_limit'});
  assert.equal(calls,3);
  time=result.expiresAt;
  await assert.rejects(service.getResult(visitor,result.id),{status:404});
  await assert.rejects(service.interpret(visitor,submit()),{code:'free_used'});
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
  assert.equal((await service.status(identity)).allowance.remaining,30);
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
