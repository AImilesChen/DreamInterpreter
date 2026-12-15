import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {connectD1} from '../cloudflare/d1.mjs';
import {createD1Service} from '../cloudflare/service.mjs';
import {createD1Billing} from '../cloudflare/billing.mjs';
import {openAiModel,resendMailer} from '../cloudflare/providers.mjs';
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
  assert.equal(resendMailer({},'https://preview.example.test'),null);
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
  const mailer=resendMailer({RESEND_API_KEY:'local-fixture',DREAM_EMAIL_FROM:'sender@example.test'},
    'https://preview.example.test',async(url,request)=>{
      assert.equal(url,'https://api.resend.com/emails');
      assert.match(JSON.parse(request.body).text,/view=sent#token=local-token/);
      return Response.json({id:'fixture'});
    });
  await mailer('reader@example.test','local-token');
});
