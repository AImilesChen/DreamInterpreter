import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {forms,parseDate,displayDate,setupFormMessages} from '../public/frontend/local-forms.js';
import {locales,localeCodes} from '../public/frontend/locale.js';
import {translate} from '../public/frontend/zh.js';

test('The site language controls date entry even with a different browser locale',t=>{
  const expected={en:'02/29/2024',zh:'2024/02/29',es:'29/02/2024',de:'29.02.2024',
    pt:'29/02/2024',fr:'29/02/2024',ja:'2024/02/29'};
  const old=Object.getOwnPropertyDescriptor(globalThis,'document');
  t.after(()=>old?Object.defineProperty(globalThis,'document',old):delete globalThis.document);
  assert.deepEqual(Object.keys(forms).sort(),[...localeCodes].sort());
  for(const code of localeCodes){
    globalThis.document={documentElement:{lang:locales[code].lang}};
    assert.equal(displayDate('2024-02-29'),expected[code]);
    assert.equal(parseDate(expected[code]),'2024-02-29');
    for(const iso of ['2000-02-29','1900-03-01','2026-01-01','2026-12-31','2027-03-14','2027-11-07']){
      assert.equal(parseDate(displayDate(iso)),iso);
      assert.equal(parseDate(iso),iso);
    }
    for(const bad of ['1900-02-29','2025-02-29','2026-04-31','2026-02-00','2026-13-01','0000-03-20','99/99/2024','incomplete']){
      assert.equal(parseDate(bad),null);
      assert.equal(displayDate(bad),'');
    }
    assert.equal(parseDate(''),'');
    assert.deepEqual(Object.keys(forms[code]),Object.keys(forms.en));
    assert.equal(translate('Date',code),{en:'Date',zh:'日期',es:'Fecha',de:'Datum',pt:'Data',fr:'Date',ja:'日付'}[code]);
    if(code!=='en')for(const label of ['Previous month','Next month'])assert.notEqual(translate(label,code),label,code+' '+label);
  }
  assert.equal(parseDate('01/02/2026','en'),'2026-01-02');
  assert.equal(parseDate('01/02/2026','fr'),'2026-02-01');
  assert.equal(parseDate('２０２６／２／３','ja'),'2026-02-03');
});

test('The journal does not flash native browser date labels before scripts load',()=>{
  for(const id of ['new','edit-entry']){
    const $=load(design.screens[id].html);
    assert.equal($('main input[type=date]').length,0);
    assert.equal($('main form input').length,2);
  }
});

test('Form feedback is translated, resets after editing and keeps domain errors',()=>{
  const events={};
  setupFormMessages({addEventListener(key,fn){events[key]=fn;}});
  const target={type:'email',validity:{valueMissing:true},setCustomValidity(value){this.message=value;}};
  events.invalid({target});
  assert.equal(target.message,forms.en.required);
  events.input({target});
  assert.equal(target.message,'');
  target.validity={typeMismatch:true};
  events.invalid({target});
  assert.equal(target.message,forms.en.email);
  events.change({target});
  assert.equal(target.message,'');
  target.setCustomValidity('Domain error');
  target.validity={customError:true};
  events.invalid({target});
  assert.equal(target.message,'Domain error');
});
