import test from 'node:test';
import assert from 'node:assert/strict';
import {billingMode,trialNotice,rememberPlan,takePlan} from '../public/frontend/stripe-billing.js';
import {shareSection,showEntrySharing} from '../public/frontend/gallery.js';
import {readingOffer} from '../public/frontend/reading-offer.js';
import {readingSharing,sharingState} from '../public/frontend/reading-sharing.js';

test('Billing only offers payment for an open checkout with a link and no current subscription',()=>{
  const order={checkoutState:'open',checkoutUrl:'https://checkout.stripe.com/test'};
  assert.equal(billingMode(null,null),'free');
  assert.equal(billingMode({status:'ended'},null),'ended');
  assert.equal(billingMode({status:'ended'},order),'open');
  assert.equal(billingMode(null,order),'open');
  assert.equal(billingMode(null,{...order,checkoutUrl:null}),'processing');
  for(const checkoutState of ['expired','preparing','processing']){
    assert.equal(billingMode(null,{...order,checkoutState}),checkoutState);
  }
  assert.equal(billingMode(null,{...order,checkoutState:undefined}),'processing');
  const member={status:'active',renews:true};
  assert.equal(billingMode(member,order),'active');
  assert.equal(billingMode({...member,trialing:true},order),'trial');
  assert.equal(billingMode({...member,renews:false},order),'nonrenewing');
  assert.equal(billingMode({...member,status:'past_due'},order),'past_due');
});

const annual={trialDays:7,amount:3999},monthly={amount:499};
test('Guest pricing choices are one-use, time-limited and bound to the displayed offer',t=>{
  const storage=new Map();
  const before=globalThis.sessionStorage;
  globalThis.sessionStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)};
  t.after(()=>{if(before)globalThis.sessionStorage=before;else delete globalThis.sessionStorage;});
  const state={agreementVersion:'v1',plans:{annual,monthly}};
  assert.equal(takePlan(state,'monthly'),false);
  for(const plan of ['monthly','annual']){
    rememberPlan(state,plan);
    assert.equal(takePlan(state,plan),true);
    assert.equal(takePlan(state,plan),false);
  }
  for(const changed of [{plans:{annual:{amount:3999}}},{plans:{annual:{...annual,amount:4999}}},{agreementVersion:'v2'}]){
    rememberPlan(state,'annual');
    assert.equal(takePlan({...state,...changed},'annual'),false);
  }
  rememberPlan(state,'annual');
  assert.equal(takePlan(state,'monthly'),false);
  rememberPlan(state,'monthly');
  const [key]=storage.keys();
  const value=JSON.parse(storage.get(key));
  storage.set(key,JSON.stringify({...value,time:Date.now()-16*60*1000}));
  assert.equal(takePlan(state,'monthly'),false);
});

test('The annual offer shows one estimated trial end date and the renewal price without cancellation advice',()=>{
  const start=new Date(2026,11,25,12).getTime();
  for(const [zh,end] of [[true,'2027年1月1日'],[false,'Jan 1, 2027']]){
    const copy=trialNotice(annual,zh,start);
    assert.ok(copy.includes(end)&&copy.includes('US$39.99'));
    assert.match(copy,zh?/免费试用预计于.*结束.*每年自动续费/:/free trial is expected to end.*renews automatically.*per year/);
    assert.doesNotMatch(copy,/2026|建议|取消|recommend|cancel/i);
    assert.equal(trialNotice(monthly,zh,start),'');
    assert.equal(trialNotice({amount:3999},zh,start),'');
  }
  assert.match(trialNotice(annual,true,new Date(2028,1,22,12).getTime()),/2028年2月29日/);
});

test('Only published versions count as public, across both destinations',()=>{
  const map={status:'published',map:1},art={status:'published',gallery:1};
  assert.equal(sharingState([]),'private');
  assert.equal(sharingState([{status:'hidden',map:1}]),'hidden');
  assert.equal(sharingState([{status:'pending',gallery:1}]),'pending');
  assert.equal(sharingState([map,{status:'pending',gallery:1}]),'map');
  assert.equal(sharingState([art]),'gallery');
  assert.equal(sharingState([map,art]),'both');
});

test('Shared dreams highlight the source tab, falling back to the actual publication',()=>{
  assert.equal(shareSection({map:1,gallery:0},null),'map');
  assert.equal(shareSection({map:0,gallery:1},'map'),'art');
  assert.equal(shareSection({map:1,gallery:1},'map'),'map');
  assert.equal(shareSection({map:1,gallery:1},null),'art');
});

function fixture(t,zh){
  function node(tag){
    return {tag,children:[],attrs:{},listeners:{},
      setAttribute(k,v){this.attrs[k]=v;},
      append(...items){this.children.push(...items);},
      addEventListener(k,fn){this.listeners[k]=fn;},
      get firstChild(){return this.children[0]||{textContent:this.textContent};},
      all(){return [this,...this.children.flatMap(n=>n.all?.()||[])];},
    };
  }
  const calls=[];
  const mock=async(path,options)=>{
    calls.push([path,options.method]);
    return Response.json({items:[{status:'published',map:true}]});
  };
  for(const [k,v] of Object.entries({document:{createElement:node,documentElement:{lang:zh?'zh-Hans':'en'},querySelector:()=>null},
    sessionStorage:{getItem:()=>null,setItem(){}},fetch:mock})){
    const previous=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{value:v,configurable:true});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,k,previous);else delete globalThis[k];});
  }
  return calls;
}
test('A dismissed sharing request cannot flash a dialog or reopen after a slow response',async t=>{
  const calls=fixture(t,false);
  const events=new EventTarget();
  document.addEventListener=events.addEventListener.bind(events);
  const mounted=[];
  document.body={append:dialog=>mounted.push(dialog)};
  const updates=[];
  for(const type of ['keydown','pointerdown']){
    const control={isConnected:true,contains:()=>false};
    const pending=showEntrySharing('dream',control,undefined,'map',items=>updates.push(items));
    assert.deepEqual(mounted,[]);
    events.dispatchEvent(Object.assign(new Event(type),{key:'Escape'}));
    await pending;
    assert.deepEqual(mounted,[]);
    assert.deepEqual(updates,[]);
  }
  assert.deepEqual(calls,Array(2).fill(['/api/gallery/sharing?entry=dream','GET']));
});

for(const zh of [true,false]){
  test('Switching to monthly clears annual trial dates and ineligible accounts see no trial '+zh,t=>{
    fixture(t,zh);
    function offer(year){
      return readingOffer({state:{account:{id:'reader'},plans:{annual:year,monthly}}},'dream').all();
    }
    const nodes=offer(annual),terms=nodes.find(n=>n.className==='offer-terms');
    const expected=zh?/免费试用预计于.*结束/:/free trial is expected to end/;
    assert.match(terms.textContent,expected);
    assert.doesNotMatch(terms.textContent,/建议|取消|recommend|cancel/i);
    nodes.find(n=>n.value==='monthly').listeners.change();
    assert.doesNotMatch(terms.textContent,expected);
    assert.match(terms.textContent,/US\$4\.99/);
    nodes.find(n=>n.value==='annual').listeners.change();
    assert.match(terms.textContent,expected);
    assert.doesNotMatch(offer({amount:3999}).find(n=>n.className==='offer-terms').textContent,expected);
  });
  test('Opening a full report reads sharing state only, with pending, failure and retry states '+zh,async t=>{
    const calls=fixture(t,zh);
    const {panel,update}=readingSharing({savedId:'dream',status:'ready',result:{summary:'Full'}},()=>assert.fail('unexpected save'),'reader');
    const toggle=panel.all().find(n=>n.attrs.role==='switch');
    const status=panel.all().find(n=>n.attrs.role==='status');
    assert.equal(toggle.hidden,true);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(toggle.attrs['aria-checked'],'true');
    assert.equal(toggle.attrs['aria-label'],zh?'公开分享':'Public sharing');
    for(const destinations of [{map:true},{gallery:true},{map:true,gallery:true}]){
      update([{status:'published',...destinations}]);
      assert.equal(toggle.attrs['aria-checked'],'true');
      assert.equal(status.hidden,true);
      assert.equal(status.textContent,'');
    }
    update([{status:'pending',map:true}]);
    assert.equal(toggle.attrs['aria-checked'],'false');
    assert.match(status.textContent,zh?/审核/:/review/);
    update(null);
    assert.equal(toggle.hidden,true);
    await panel.all().find(n=>n.className==='text-action').listeners.click();
    assert.equal(toggle.attrs['aria-checked'],'true');
    assert.equal(toggle.hidden,false);
    update([]);
    assert.equal(toggle.attrs['aria-checked'],'false');
    assert.equal(status.hidden,true);
    assert.equal(status.textContent,'');
    sessionStorage.getItem=k=>k.endsWith('mapShareReading.first')?'yes':null;
    const full={id:'first',status:'ready',locked:false,result:{summary:'Free reading'}};
    for(const invalid of [{locked:true},{status:'processing'},{status:'failed'},{result:null}]){
      assert.equal(readingSharing({...full,...invalid,savedId:'dream'},null,'reader'),null);
    }
    const selected=readingSharing(full,null,'reader').panel.all();
    assert.equal(selected.find(n=>n.attrs.role==='status').hidden,true);
    assert.equal(selected.find(n=>n.attrs.role==='switch').attrs['aria-label'],zh?'公开分享':'Public sharing');
    assert.equal(selected.find(n=>n.tag==='label').htmlFor,selected.find(n=>n.attrs.role==='switch').id);
    assert.equal(selected.find(n=>n.attrs.role==='switch').attrs['aria-checked'],'false');
    const signIns=[],store={};
    const locationDescriptor=Object.getOwnPropertyDescriptor(globalThis,'location');
    Object.defineProperty(globalThis,'location',{configurable:true,value:{assign:target=>signIns.push(target)}});
    t.after(()=>{if(locationDescriptor)Object.defineProperty(globalThis,'location',locationDescriptor);else delete globalThis.location;});
    sessionStorage.setItem=(k,v)=>{store[k]=v;};
    sessionStorage.removeItem=k=>{delete store[k];};
    const guest=readingSharing(full,null,null,(route,{next})=>route+'?next='+next);
    const guestSwitch=guest.panel.all().find(n=>n.attrs.role==='switch');
    assert.equal(guestSwitch.attrs['aria-label'],zh?'公开分享':'Public sharing');
    assert.deepEqual(signIns,[]);
    await guestSwitch.listeners.click();
    assert.deepEqual(signIns,['signin?next=share']);
    assert.equal(store['dreamintegration.journalSave'],full.id);
    assert.equal(store['dreamintegration.result'],full.id);
    assert.deepEqual(calls,Array(2).fill(['/api/gallery/sharing?entry=dream','GET']));
  });
}
