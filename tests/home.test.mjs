import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {prepareHome} from '../scripts/home.mjs';
import {preparePublicScreen} from '../scripts/public-screens.mjs';
import {bySlug} from '../backend/dictionary.mjs';
import {readingConsent} from '../public/frontend/reading-consent.js';


function home(enabled=true){
  const $=load(readFileSync(new URL('../docs/design/screens/home.html',import.meta.url),'utf8'));
  $('a[href*=".html"]').each((_,el)=>$(el).attr('data-target',$(el).attr('href').split('.')[0]));
  const routes={home:{path:'/'},result:{url:'/dream-interpretation?view=result'}};
  preparePublicScreen($,'home',routes,{
    DREAM_AI_ENABLED:'1',DREAM_GOOGLE_ENABLED:'1',DREAM_ART_ENABLED:'1',DREAM_CHECKOUT_ENABLED:enabled?'1':'0'
  });
  prepareHome($,routes,{map:enabled,checkout:enabled});
  return $;
}

test('Home explains the free preview before the form and keeps affirmative consent',()=>{
  const $=home();
  assert.equal($('#interpret').prev().find('.notice').length,1);
  assert.match($('.notice').text(),/Google sign-in/);
  assert.match($('.dream-privacy').text(),/unless you share/);
  assert.equal($('#interpret input[type=checkbox]').length,0);
  assert.equal($('dialog#deepseek-consent').length,0);
  assert.equal($('#deepseek-consent').next('[type=submit][aria-describedby=deepseek-consent]').length,1);
  assert.match($('.ai-consent').text(),/18\+.*agree/);
  assert.match($('.ai-consent').text(),/DeepSeek in China/);
  assert.equal($('.ai-consent a').attr('href'),'/privacy-policy');
  assert.equal($('#interpret [type=submit]').text(),'Agree & preview');
  assert.equal($('.home-sample a').attr('href'),'/dream-interpretation?view=result&example=train');
});

test('Public lookup is separate from interpretation and leads to published articles',()=>{
  const $=home();
  assert.equal($('#interpret #symbol, #lookup #dream, #lookup input[name]').length,0);
  assert.equal($('#lookup #symbol').length,1);
  assert.equal($('#matches .symbol-links a').length,12);
  for(const a of $('.symbol-links a')) assert.ok(bySlug.has($(a).attr('href').split('/').at(-1)));
  assert.equal($('.home-content > section img.home-painting[loading=lazy]').length,3);
  assert.equal($('.home-map a[href="/dream-map"]').length,1);
  assert.equal($('.home-content details a[href="/subscription"]').length,1);
  const limited=home(false);
  assert.equal(limited('.home-map,.home-content a[href="/subscription"]').length,0);
});

test('Consent follows an explicit submission, isolates accounts and persists only for signed-in readers',t=>{
  const storage=()=>{
    const values=new Map();
    return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  };
  globalThis.localStorage=storage();
  globalThis.sessionStorage=storage();
  globalThis.document={createElement:()=>({})};
  const listeners=[];
  globalThis.window={addEventListener(type,fn){if(type==='storage')listeners.push(fn);}};
  t.after(()=>{delete globalThis.document;delete globalThis.sessionStorage;delete globalThis.localStorage;delete globalThis.window;});
  function mount(id,preview=true){
    let withdraw;
    const submit={lastChild:{},setAttribute(){},removeAttribute(){}};
    const notice={id:'deepseek-consent',querySelector:()=>({})};
    const controls={'#status':{},'[type=submit]':submit,'.dream-privacy':{append:b=>{withdraw=b;}}};
    const consent=readingConsent(notice,{querySelector:s=>controls[s],hasAttribute:()=>false},id?{id}:null,preview);
    consent.render();
    return {consent,notice,submit,withdraw};
  }
  const first=mount('a');
  assert.equal(first.submit.lastChild.textContent,'Agree & preview');
  assert.equal(first.notice.hidden,false);
  assert.equal(first.consent.confirm(null),false);
  assert.equal(first.consent.confirm(first.submit),true);
  globalThis.sessionStorage=storage();
  const back=mount('a');
  assert.equal(back.notice.hidden,true);
  assert.equal(back.submit.lastChild.textContent,'Preview dream');
  assert.equal(mount('b',false).submit.lastChild.textContent,'Agree & interpret');
  const otherTab=mount('a');
  const syncedTab=mount('a');
  back.withdraw.onclick();
  assert.equal(back.notice.hidden,false);
  assert.equal(otherTab.consent.confirm(otherTab.submit),false);
  assert.equal(otherTab.notice.hidden,false);
  for(const onStorage of listeners)onStorage({key:'dreamintegration.aiConsent.v2.a'});
  assert.equal(syncedTab.notice.hidden,false);
  assert.equal(syncedTab.submit.lastChild.textContent,'Agree & preview');
  assert.equal(mount('a').notice.hidden,false);
  const guest=mount();
  assert.equal(guest.consent.confirm(guest.submit),true);
  assert.equal(mount().notice.hidden,true);
  assert.equal(mount('a').notice.hidden,false);
  globalThis.sessionStorage=storage();
  assert.equal(mount().notice.hidden,false);
  const checking=mount('b');
  checking.consent.render('Check status');
  assert.equal(checking.notice.hidden,true);
  assert.equal(checking.submit.lastChild.textContent,'Check status');
  assert.equal(checking.consent.confirm(checking.submit),false);
});
