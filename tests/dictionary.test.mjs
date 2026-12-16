import test from 'node:test';
import assert from 'node:assert/strict';
import {aliasRedirects,aliases,browse,bySlug,categories,dictionaryAPI,directory,entries,matchSymbols} from '../backend/dictionary.mjs';
import {lookup} from '../public/frontend/symbol-search.js';
import {canMeasure} from '../public/frontend/analytics.js';
import {readingContext} from '../cloudflare/reading-context.mjs';
import {compile} from '../scripts/dictionary-release.mjs';

test('dictionary release has complete articles, one path per intent and valid related links',()=>{
  assert.equal(entries.length,503);
  assert.equal(bySlug.size,entries.length);
  assert.equal(categories.size,10);
  const batch=entries.filter(e=>e.group!=='Featured');
  assert.equal(batch.length,500);
  assert.equal(new Set(batch.map(r=>r.group)).size,20);
  for(const prop of [e=>e.meaning,e=>e.seo.title,e=>e.seo.description,e=>e.question]){
    assert.equal(new Set(entries.map(prop)).size,entries.length);
  }
  for(const e of entries){
    assert.match(e.slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(e.scenes.length>=2 && e.scenes.every(Boolean) && e.question.endsWith('?'),e.slug);
    assert.ok(e.related.length>=2 && e.related.every(k=>k!==e.slug && bySlug.has(k)),e.slug);
    assert.equal(new Set(e.related).size,e.related.length);
    assert.deepEqual(Object.keys(e).filter(k=>k!=='noindex').sort(),['aliases','category','group','meaning','question','related','scenes','seo','slug','title']);
    for(const term of [e.title,...e.aliases])assert.equal(lookup(directory,term)[0]?.slug,e.slug,term);
  }
  for(const {source,destination,statusCode} of aliasRedirects()){
    assert.equal(statusCode,301);
    assert.equal(bySlug.has(source.split('/').pop()),false);
    assert.ok(bySlug.has(destination.split('/').pop()));
  }
  assert.equal(aliases.get('grandpa'),'grandfather');
  assert.equal(lookup(directory,'Dream about a lion')[0].slug,'lion');
  assert.equal(lookup(directory,'TEETH FALLING OUT')[0].slug,'teeth');
  assert.deepEqual(lookup(directory,'<zzzz>'),[]);
});

test('private review metadata and unpublished changes cannot leak into a release',()=>{
  const records=entries.map(entry=>({entry,status:'staged',source:'test',review:'reviewed',ai:'project',license:'test',attribution:'project'}));
  records.push({entry:{slug:'draft-test'},status:'draft'},{entry:{slug:'pending-test'},status:'needs_review'});
  records[0].status='noindex';
  const out=compile(records);
  assert.equal(out.length,503);
  assert.equal(out[0].noindex,true);
  assert.ok(out.every(e=>!e.source&&!e.review&&!e.attribution&&!e.ai));
  assert.throws(()=>compile([...records,records[0]]),/duplicate slug/);
  assert.throws(()=>compile([{...records[0],review:'pending'}]),/Review required/);
  assert.throws(()=>compile(records.filter(r=>r.entry.slug!=='lion')),/Broken link/);
});

test('every entry reachable by initial and category with consistent paging',()=>{
  for(const [key,values] of [['category',categories],['letter','ABCDEFGHIJKLMNOPQRSTUVWXYZ']]){
    const found=[];
    for(const value of values){
      const first=browse({[key]:value});
      for(let i=1;i<=first.pages;i++){
        const body=browse({[key]:value,page:String(i)});
        assert.ok(body.items.length>=1 && body.items.length<=12);
        found.push(...body.items.map(x=>x.slug));
      }
    }
    assert.deepEqual(found.sort(),[...bySlug.keys()].sort());
  }
  assert.equal(browse({category:'Animals',group:'Wild animals'}).total,25);
  assert.equal(browse({letter:'X'}).total,0);
  for(const invalid of [{letter:'x'},{page:'99'},{letter:'A',category:'Animals'},{category:'Body',group:'Birds'},{page:['1','2']}])
    assert.equal(browse(invalid),false);
});

test('public API exposes a compact index and accepts only known filter fields',async()=>{
  const call=(path='',method='GET')=>dictionaryAPI(new Request('https://example.org/api/dictionary'+path,{method}));
  const r=call();
  assert.equal(r.headers.get('x-robots-tag'),'noindex');
  assert.deepEqual((await r.json()).items,directory);
  assert.ok(directory.every(r=>!r.meaning&&!r.source_ids&&!r.review));
  assert.equal((await call('/grandpa').json()).slug,'grandfather');
  assert.equal((await call('?letter=A').json()).page,1);
  for(const path of ['?q=dream','?letter=Z&letter=B','?letter=<b>','?page=0','/dog?q=cat'])assert.equal(call(path).status,400);
  assert.equal(call('/made-up').status,404);
  assert.equal(call('','POST').status,405);
  assert.equal(await call('/dog','HEAD').text(),'');
});

test('private readings match public editorial text without echoing the input',()=>{
  const text='My grandpa gave me an old key to a door by the water, secret-notes.';
  assert.deepEqual(matchSymbols(text).map(e=>e.slug),['grandfather','key','door','water']);
  assert.doesNotMatch(readingContext(text),/secret-notes/);
  assert.deepEqual(matchSymbols('Someone was chasing me.'),[]);
  assert.deepEqual(matchSymbols('A catalog of dogmas'),[]);
  const location=new URL('https://dreaminterpretation.online/dream-dictionary/lion');
  const measure=slug=>canMeasure('G-ABC1234','allow',location,slug);
  assert.equal(measure('lion'),true);
  assert.equal(measure('dog'),false);
  location.search='?letter=L';
  assert.equal(measure('lion'),false);
});
