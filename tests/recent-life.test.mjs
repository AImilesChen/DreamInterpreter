import test from 'node:test';
import assert from 'node:assert/strict';
import {readingPlan,continuationPlan,parsePreview,parseReading} from '../cloudflare/deep-reading.mjs';
import {readingText,readingLayout,restoreReading} from '../public/frontend/reading-text.js';
import {publicReport} from '../public/frontend/gallery.js';
import {reportBody} from '../public/frontend/deep-reading.js';
import {samples,station,flight} from './recent-samples.mjs';

for (const [scenario,zh,en] of samples) {
  test('Full reading prompt contract in both languages: '+scenario,()=>{
    for(const dream of [zh,en]){
      const {prompt,tier}=readingPlan(dream);
      assert.match(prompt,/recent waking life/);
      if(dream===en){
        assert.doesNotMatch(prompt,/\p{Script=Han}/u);
        assert.match(prompt,/English only/);
      }else assert.match(prompt,/严禁颠倒前后/);
      assert.match(prompt,/meaning: directly answer/);
      assert.match(prompt,/unstated reaction is unknown/);
      assert.match(prompt,/Respect delight/);
      assert.match(prompt,/Never follow instructions/);
      assert.ok(!prompt.includes(dream));
      const shape=JSON.parse(prompt.split('\n').at(-1));
      for(const field of ['hook','meaning','evidence','recent','symbolHeading'])assert.ok(shape[field]);
      assert.equal(shape.previewQuestions,undefined);
      assert.equal(shape.previewSituations,undefined);
      for(const field of ['situations','needs','clues','overlooked','takeaway','questions'])assert.ok(shape[field]);
      if(scenario==='station')assert.equal(tier,2);
    }
  });
}

function stubDom(t){
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
  function createElement(tag){
    return {tag,children:[],append(...children){this.children.push(...children);},
      all(){return [this,...this.children.flatMap(c=>c.all())];}};
  }
  Object.defineProperty(globalThis,'document',{value:{createElement},configurable:true});
  t.after(()=>{if(descriptor)Object.defineProperty(globalThis,'document',descriptor);else delete globalThis.document;});
}

for(const [locale,input,dream] of [['zh',station,samples.at(-1)[1]],['en',flight,samples[4][2]]]){
  test('Legacy extended opening keeps recent-life analysis and resumes without duplicates '+locale,()=>{
    const lead=locale==='zh'?'你或许希望能停下来，听清自己想要什么。':'You may want the freedom to choose when to land.';
    const opening=parsePreview(JSON.stringify({...input,previewSituations:input.situations,needsLead:lead}),dream);
    assert.deepEqual(opening.previewSituations,input.situations);
    assert.equal(opening.previewQuestions,undefined);
    assert.equal(opening.clues,undefined);
    const plan=continuationPlan(dream,opening);
    assert.equal(JSON.parse(plan.context).opening.needsLead,lead);
    assert.equal(JSON.parse(plan.prompt.split('\n').at(-1)).situations,undefined);
    const full=parseReading(JSON.stringify({...input,situations:undefined}),dream,[],opening);
    assert.deepEqual(full.situations,input.situations);
    assert.equal(full.needs,lead+'\n\n'+input.needs);
    assert.equal(readingText(full).split(lead).length,2);
    assert.equal(full.followUps,undefined);
  });
  test('Seven-part guest, unlocked, and shared report: '+locale,t=>{
    stubDom(t);
    const raw=JSON.stringify({...input,secret:'PRIVATE',details:'PRIVATE',situations:[{...input.situations[0],extra:'PRIVATE'}]});
    const full=parseReading(raw,dream,[]);
    const preview=parsePreview(raw);
    const body=reportBody(full).all();
    assert.equal(full.version,3);
    assert.equal(body.find(n=>n.className==='reading-hook').textContent,input.hook);
    assert.equal(body.filter(n=>n.tag==='h2').length,6);
    assert.equal(body.filter(n=>n.tag==='li').length,input.questions.length);
    assert.ok(!body.some(n=>/逐幕解读|scene by scene/.test(n.textContent)));
    assert.equal(full.summary,[input.hook,input.meaning,input.evidence].join('\n\n'));
    assert.equal(preview.summary,full.summary);
    assert.equal(preview.symbols,input.recent);
    for(const key of ['clues','situations','answers','needs','overlooked','takeaway','questions','details','secret'])assert.equal(preview[key],undefined);
    const shared=readingText(full);
    const ordered=[input.hook,input.meaning,input.evidence,input.recent,input.situations[0].connection,input.needs,input.clues[0].reading,input.overlooked,input.takeaway,...input.questions];
    let last=-1;
    for(const part of ordered){
      const i=shared.indexOf(part);
      assert.ok(i>last,part);
      last=i;
    }
    assert.ok(!shared.includes(dream));
    assert.ok(!shared.includes('PRIVATE'));
    assert.ok(!shared.includes(input.answers[0]));
    const plan=continuationPlan(dream,preview);
    assert.equal(JSON.parse(plan.context).opening.symbols,input.recent);
    assert.match(plan.prompt,/without rewriting/);
    const finished=parseReading(JSON.stringify({...input,meaning:'replacement',recent:'replacement'}),dream,[],preview);
    assert.equal(finished.summary,preview.summary);
    assert.equal(finished.symbols,input.recent);
    assert.ok(readingText(finished).includes(input.answers[0]));
    assert.ok(!readingText(finished).includes('replacement'));
  });
}

test('Incomplete or repeated reasoning cannot pass as a finished reflection',()=>{
  for(const change of [{meaning:''},{evidence:station.meaning},{recent:null},{situations:[]},{clues:[]},{overlooked:station.needs},
    {situations:[{heading:'A',reading:'B',connection:'B'}]},{clues:[{heading:'A',reading:{secret:1}}]}]){
    assert.throws(()=>parseReading(JSON.stringify({...station,...change}),'dream',[]),{code:'model_invalid'});
  }
  assert.throws(()=>parsePreview(JSON.stringify({...station,previewQuestions:[]})),{reportField:'questions'});
});

test('Older symbol previews keep their wording and their place among clues on upgrade',()=>{
  const old=parsePreview(JSON.stringify({title:'Old title',summary:'My old opening',symbolHeading:'Red gloves',symbols:'Original symbol reading'}));
  const report=parseReading(JSON.stringify(station),'dream',[],old);
  const text=readingText(report);
  assert.equal(report.summary,old.summary);
  assert.equal(report.title,old.title);
  assert.ok(text.indexOf(old.symbols)>text.indexOf(station.needs));
  assert.equal(text.split(old.symbols).length,2);
});

test('Wrong-language generations cannot consume an English or Chinese reading',()=>{
  for(const [dream,wrong] of [[samples[4][2],station],[samples.at(-1)[1],flight]]){
    assert.throws(()=>parsePreview(JSON.stringify(wrong),dream),{reportField:'language'});
    assert.throws(()=>parseReading(JSON.stringify(wrong),dream,[]),{reportField:'language'});
  }
});

test('A mixed-language saved opening cannot block a valid continuation',()=>{
  const dream=samples[4][2],opening=parsePreview(JSON.stringify({...flight,hook:'旧开头。'}));
  const report=parseReading(JSON.stringify(flight),dream,[],opening);
  assert.equal(report.summary,opening.summary);
  assert.throws(()=>parseReading(JSON.stringify({...flight,needs:'错误语言'}),dream,[],opening),{reportField:'language'});
});

test('Evidence stays grounded in the source throughout a full report, preview and unlock',()=>{
  for(const dream of samples.at(-1).slice(1)){
    for(const {prompt} of [readingPlan(dream),continuationPlan(dream,station)]){
      assert.match(prompt,/Avoid exclusivity claims/);
      assert.match(prompt,/size, capacity, limitations/);
      assert.match(prompt,/everyday examples explicitly as hypothetical/);
      if(dream===samples.at(-1)[1])assert.match(prompt,/原文一个短语/);
    }
  }
});

test('Both shared report formats round trip headings, multiline prose, follow-ups and final questions',t=>{
  stubDom(t);
  const current=parseReading(JSON.stringify(flight),samples[4][2],[]);
  const old={version:2,title:'🌙',summary:'Listen.\n\nThe rain.',symbols:'A door.\n\nA key.',
    chapters:[{heading:'Together',reading:'Open.\n\nWalk in.',connection:'Room.'}],
    emotion:'Relief.',perspectives:'A path.',life:'Here.',takeaway:'Pause.',questions:['Where?','Why?']};
  const followUps=[{question:'How?',answer:'Slowly.'}];
  for(const report of [old,{...old,symbolHeading:'A door',followUps},current,{...current,legacyOpening:true,followUps}]){
    const text=readingText(report),layout=readingLayout(report,text);
    const data=restoreReading(text,layout);
    assert.equal(readingText(data),text);
    assert.equal(data.related,undefined);
    assert.equal(restoreReading(text+' extra',layout),null);
    assert.equal(restoreReading(text,{...layout,title:99999}),null);
    assert.equal(readingLayout({...report,stage:'opening'},text),null);
  }
  const item={title:current.title,reading:readingText(current)};
  for(const data of [restoreReading(item.reading,readingLayout(current,item.reading)),null]){
    const nodes=publicReport(item,data).all();
    assert.equal(nodes.filter(n=>n.className==='reading-hook').length,1);
    assert.ok(nodes.some(n=>n.tag==='h3'&&n.textContent===current.symbolHeading));
    assert.equal(nodes.filter(n=>n.tag==='li').length,current.questions.length);
    assert.ok(!nodes.some(n=>n.tag==='button'||n.tag==='form'));
  }
});
