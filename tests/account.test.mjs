import test from 'node:test';
import assert from 'node:assert/strict';
import {accountPlan,focusState} from '../public/frontend/account-dashboard.js';

test('Account offers track the free reading and preview separately',()=>{
  const free={allowance:{limit:1,remaining:1}};
  assert.equal(accountPlan(free).name,'Free plan');
  assert.equal(focusState(free),'start');
  free.allowance.remaining=0;
  assert.equal(focusState(free),'used');
  assert.equal(focusState({...free,previewAvailable:true}),'preview');
  assert.equal(focusState({...free,previewPending:true}),'pending');
  assert.equal(focusState(free,{locked:true}),'locked');
  assert.equal(accountPlan({...free,membership:{status:'past_due'}}).overdue,true);
});

test('Account distinguishes monthly credits, renewal and expiring access',()=>{
  const state={membership:{plan:'annual',status:'active',renews:true,periodEnd:1830000000000},
    allowance:{unlimited:true,limit:null,remaining:null,resetsAt:null},imageAllowance:{limit:30,remaining:3,resetsAt:1820000000000}};
  assert.equal(accountPlan(state).name,'Annual plan');
  assert.equal(accountPlan(state).dates.length,2);
  assert.equal(focusState(state,{locked:true}),'resume');
  state.imageAllowance.remaining=0;
  assert.equal(focusState(state),'start');
  state.membership.plan='monthly';
  state.membership.periodEnd=state.imageAllowance.resetsAt;
  assert.equal(accountPlan(state).dates.length,1);
  assert.match(accountPlan(state).dates[0],/^Renews and image credits reset/);
  state.membership.renews=false;
  assert.equal(accountPlan(state).dates.length,1);
  assert.match(accountPlan(state).dates[0],/^Access until/);
  state.membership.status='ended';
  assert.deepEqual(accountPlan(state).dates,[]);
});
