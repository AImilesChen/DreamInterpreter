import test from 'node:test';
import assert from 'node:assert/strict';
import {canMeasure, getAnalyticsChoice, saveAnalyticsChoice, startAnalytics} from '../public/frontend/analytics.js';

test('analytics never accepts private, searchable, malformed or noncanonical locations',()=>{
  const allow=path=>canMeasure('G-GJXQEL24W3','allow',new URL(path,'https://dreaminterpretation.online'),'lion');
  assert.equal(allow('/dream-dictionary/lion'),true);
  for(const path of ['/','/dream-dictionary','/dream-dictionary/lion?from=private','/dream-dictionary/lion#subject','/dream-dictionary/not-lion','/dream-art','/dream-map','/account','/subscription','/dream-interpretation','/contact','/privacy-policy','/dreams/example','/admin','https://www.dreaminterpretation.online/dream-dictionary/lion'])assert.equal(allow(path),false,path);
});

test('a previous opt-in does not accept new vendors, refusal and GPC are respected, each script loads once',t=>{
  const key='dreaminterpretation.analyticsPreference',store=new Map([[key,'allow']]),tags=[];
  const mock=(name,value)=>{
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name];});
  };
  mock('localStorage',{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)});
  mock('navigator',{globalPrivacyControl:false});
  mock('window',{addEventListener(){}});
  mock('location',new URL('https://dreaminterpretation.online/dream-dictionary/lion'));
  mock('document',{cookie:'',head:{append:script=>tags.push(script)},addEventListener(){},createElement:()=>({dataset:{},children:[],append(node){this.children.push(node)},setAttribute(){}})});
  const app={dataset:{ga:'G-GJXQEL24W3',dictionaryEntry:'lion'},querySelector:()=>null,append(){}};
  assert.equal(getAnalyticsChoice(),null);
  startAnalytics(app);
  assert.equal(tags.length,0);
  for(const [prefix,labels] of [['/zh',['管理','拒绝','接受']],['',['Manage','Reject','Accept']]]){
    location.pathname=prefix+'/dream-dictionary/lion';
    let panel;
    startAnalytics({...app,querySelector:selector=>selector==='.screen-content'?{append:node=>{panel=node}}:null});
    const [text,actions]=panel.children;
    const [manage]=actions.children;
    assert.equal(text.children[0].href,prefix+'/privacy-policy');
    assert.equal(manage.href,(prefix||'/')+'?view=cookies');
    assert.deepEqual(actions.children.map(control=>control.textContent),labels);
    assert.equal(getAnalyticsChoice(),null);
    assert.equal(tags.length,0);
  }
  store.set(key,'reject');
  assert.equal(getAnalyticsChoice(),'reject');
  startAnalytics(app);
  assert.equal(tags.length,0);
  assert.ok(saveAnalyticsChoice('allow'));
  navigator.globalPrivacyControl=true;
  assert.equal(getAnalyticsChoice(),'reject');
  startAnalytics(app);
  assert.equal(tags.length,0);
  navigator.globalPrivacyControl=false;
  startAnalytics({...app,querySelector:()=>true});
  assert.equal(tags.length,0);
  startAnalytics(app);startAnalytics(app);
  assert.deepEqual(tags.map(t=>t.src),['https://www.googletagmanager.com/gtag/js?id=G-GJXQEL24W3','https://www.clarity.ms/tag/zttxtk5y53','https://analytics.ahrefs.com/analytics.js']);
  assert.equal(tags[2].dataset.key,'h9bXy+x4YK5taQOQy3AR2A');
  assert.deepEqual([...window.clarity.q[0]],['consentv2',{ad_Storage:'denied',analytics_Storage:'granted'}]);
  assert.equal(window.dataLayer.filter(e=>e[1]==='page_view').length,1);
  assert.ok(saveAnalyticsChoice('reject'));
  assert.equal(getAnalyticsChoice(),'reject');
});
