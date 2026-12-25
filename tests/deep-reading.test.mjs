import test from 'node:test';
import assert from 'node:assert/strict';
import {readingPlan,previewPlan,continuationPlan,parseReading,parsePreview} from '../cloudflare/deep-reading.mjs';
import {chineseTerms} from '../cloudflare/reading-zh.mjs';
import {readingSymbols} from '../cloudflare/reading-context.mjs';
import {readingText} from '../public/frontend/reading-text.js';
import {bySlug} from '../backend/dictionary.mjs';

test('Free and member openings use the dream language and preserve a concrete first beat, without a sales preview',()=>{
  for(const [dream,hook,summary,symbolHeading] of [
    ['我飞过了学校的围墙。','轻轻一跃，围墙就在脚下了。','这道墙也许没有想象中那么高。','飞过校墙的一刻'],
    ['I flew over the school wall.','One leap and the wall was beneath you.','The obstacle may feel smaller now.','The wall seen from above'],
  ]){
    const input={title:symbolHeading,hook,summary,symbolHeading,symbols:dream,previewQuestions:['Why?'],answers:['hidden'],
      chapters:[{heading:'A',reading:'B',connection:'C'}],emotion:'D',life:'E',takeaway:'F',perspectives:'G',questions:['H']};
    const full=parseReading(JSON.stringify(input),dream,[]);
    const preview=parsePreview(JSON.stringify(input));
    for(const plan of [readingPlan(dream),previewPlan(dream)]){
      assert.match(plan.prompt,/language of the dream/);
      assert.match(plan.prompt,/first ten seconds/);
      assert.match(plan.prompt,/easy to miss/);
      assert.match(plan.prompt,/"symbolHeading"/);
      assert.ok(!plan.prompt.includes(dream));
    }
    assert.equal(full.summary,hook+'\n\n'+summary);
    assert.equal(full.summary,preview.summary);
    assert.equal(full.symbolHeading,symbolHeading);
    assert.doesNotMatch(readingText(full),/Why\?|hidden/);
    assert.equal(full.previewQuestions,undefined);
    const continued=parseReading(JSON.stringify({...input,hook:'override',symbolHeading:'override'}),dream,[],preview);
    assert.equal(continued.summary,full.summary);
    assert.equal(continued.symbolHeading,symbolHeading);
    assert.match(readingText(continued),/Why\?\nhidden/);
    assert.throws(()=>parseReading(JSON.stringify({...input,answers:[{}]}),dream,[],preview),{reportField:'answers'});
  }
});

test('Preview metadata is bounded, deduplicated and optional for historical readings',()=>{
  const old={summary:'A',symbols:'B',title:'C'};
  const legacy=parsePreview(JSON.stringify(old));
  assert.deepEqual(legacy,{...old,stage:'opening'});
  assert.doesNotMatch(continuationPlan('dream',legacy).prompt,/"answers"/);
  const result=parsePreview(JSON.stringify({...old,symbolHeading:{secret:true},hook:42,
    previewQuestions:['One?',{},'One?','  Two？ ','no','x'.repeat(201)+'?','Three?','Four?','Five?']}));
  assert.deepEqual(result,{...legacy,previewQuestions:['One?','Two？','Three?','Four?']});
  assert.match(continuationPlan('dream',result).prompt,/exactly 4 plain strings/);
});

test('Chinese editorial references exist, prefer compounds and stay relevant',()=>{
  assert.deepEqual(Object.keys(chineseTerms).sort(),[...bySlug.keys()].sort());
  for(const [slug,terms] of Object.entries(chineseTerms)){
    assert.match(terms,/^[\p{Script=Han} ]+$/u);
    assert.equal(readingSymbols(terms.split(' ')[0])[0]?.slug,slug);
  }
  const dream='我在火车站见到了外公，之后跟着猫头鹰飞过海面。';
  const plan=readingPlan(dream);
  assert.deepEqual(plan.matches.map(x=>x.slug).sort(),['grandfather','ocean','owl','railway-station']);
  assert.ok(plan.prompt.includes(bySlug.get('grandfather').question));
  assert.ok(!plan.prompt.includes(dream));
  const paired=readingPlan('我把钥匙还给外公。');
  assert.ok(paired.prompt.includes(bySlug.get('grandfather').scenes[1].split('.')[0]));
  assert.ok(!plan.prompt.includes('If he gave you a key'));
  assert.ok(readingSymbols('我收到一把钥匙，走过一道长廊。').some(x=>x.slug==='key'));
  assert.ok(readingSymbols('I found an old key and walked down the hallway.').some(x=>x.slug==='key'));
});
test('depth budget varies with narrative detail and is bounded',()=>{
  const part='I saw a light. Then I walked upstairs, but the clock had stopped. ';
  const levels=[1,2,6,15].map(n=>readingPlan(part.repeat(n)).tokens);
  assert.deepEqual(levels,[1400,2400,3800,4800]);
  assert.equal(readingPlan('雪'.repeat(1800)).tokens,2400);
});
test('only approved report fields can be stored or shared, legacy sharing is stable',()=>{
  const dream='I walked through a door. PRIVATE';
  const matches=readingSymbols(dream);
  const sample={title:'The doorway',summary:'A thought',symbols:'A door',emotion:'Feelings',perspectives:'Two views',
    life:'An invitation',takeaway:'Consider',questions:['What changed?'],chapters:[{heading:'Leaving',reading:'Possibility',connection:'A detail',extra:'PRIVATE'}],
    related:[{slug:'bogus'}],details:'untrusted',secret:'PRIVATE'};
  const parse=change=>parseReading(JSON.stringify({...sample,...change}),dream,matches);
  const result=parse({});
  assert.equal(result.details,dream);
  assert.equal(result.related[0].slug,'door');
  assert.equal(result.secret,undefined);
  assert.equal(result.chapters[0].extra,undefined);
  const shared=readingText(result);
  assert.doesNotMatch(shared,/PRIVATE|untrusted/);
  for(const value of ['Leaving','Possibility','A detail','Two views','An invitation','Consider','What changed?'])assert.ok(shared.includes(value));
  assert.equal(readingText({summary:'summary',scenes:'scene',questions:'question'}),'summary\n\nscene\n\nquestion');
  const long=parse({chapters:Array(7).fill({...sample.chapters[0],reading:'x'.repeat(1500)})});
  assert.ok(readingText(long).length>8000);
  assert.equal(long.chapters[6].reading.length,1500);
  for(const change of [{chapters:[]},{chapters:[{}]},{chapters:Array(11).fill(sample.chapters[0])},{questions:[]},{life:' '},{takeaway:123},
    {life:{secret:'PRIVATE'}},{symbols:[{symbol:'key'}]},{chapters:Array(7).fill({...sample.chapters[0],reading:'x'.repeat(2500)})}])
    assert.throws(()=>parse(change),{code:'model_invalid'});
  const varied=parse({summary:['One','Two'],symbols:[{symbol:'Path',meaning:'A way',secret:'PRIVATE'}],
    perspectives:[{lens:'Memory',reading:'A thought'}],questions:'Which way?\nWhat changed?',chapters:sample.chapters[0]});
  assert.deepEqual(varied.questions,['Which way?','What changed?']);
  assert.equal(varied.summary,'One\n\nTwo');
  assert.equal(varied.symbols,'Path — A way');
  assert.equal(varied.perspectives,'Memory — A thought');
  assert.doesNotMatch(readingText(varied),/PRIVATE/);
  assert.equal(parseReading('```json\n'+JSON.stringify(sample)+'\n```',dream,matches).title,sample.title);
  assert.throws(()=>parseReading('{"partial":',dream,matches),{code:'model_invalid',reportField:'json'});
});
