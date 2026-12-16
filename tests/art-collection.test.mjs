import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {bySlug} from '../backend/dictionary.mjs';
import {reports} from '../content/dream-reports.mjs';
import {collection,featured,themes} from '../scripts/art-collection.mjs';
import {artPage} from '../scripts/art-page.mjs';
import {illustrationAction} from '../public/frontend/art-collection.js';

test('Editorial dream illustrations have complete theme, reading and dictionary data',()=>{
  assert.equal(collection.length,24);
  for(const key of ['id','title','asset'])assert.equal(new Set(collection.map(item=>item[key])).size,collection.length);
  assert.deepEqual(new Set(collection.flatMap(item=>item.tags)),new Set(themes));
  for(const id of featured)assert.ok(collection.some(item=>item.id===id));
  for(const item of collection){
    assert.ok(bySlug.has(item.symbol),item.symbol);
    assert.ok(item.tags.length);
    assert.equal(item.title,reports[item.id].title);
    assert.ok(reports[item.id].story.join(' ').length>45);
  }
});

test('Official examples are separate from community, private and billing actions',()=>{
  for(const work of collection){
    work.src='/ui/assets/collection/'+work.id+'.webp';
    work.thumb='/ui/assets/collection/'+work.id+'-small.webp';
  }
  const $=load(artPage());
  assert.equal($('.studio-collection .print-open img[loading=lazy]').length,24);
  assert.equal($('.studio-viewer,.print-text').length,0);
  for (const item of collection){
    assert.equal($('.print[data-art-id="'+item.id+'"] a').attr('href'),'/dream-art/'+item.id);
  }
  assert.equal($('#gallery-body .print,.studio-collection .art-tile').length,0);
  assert.equal($('.studio-collection a[href^="/dreams/"],.studio-collection a[href^="/api/"]').length,0);
  assert.equal($('.studio-themes button').length,8);
  assert.equal($('.feature-open').attr('href'),'/dream-art/'+featured[0]);
  assert.ok($('.studio-welcome [data-illustrate][href="/#interpret"]').length);
});

test('Art creation takes the shortest available route and respects exhausted allowances',()=>{
  const guest={services:{stripe:true}};
  const signed={...guest,account:{},imageAllowance:{tier:'free',remaining:1}};
  const used={...signed,imageAllowance:{tier:'free',remaining:0}};
  const paid={...signed,imageAllowance:{tier:'member',remaining:8,limit:30}};
  assert.equal(illustrationAction(guest,false)[0],'/#interpret');
  assert.equal(illustrationAction(guest,true)[0],'/dream-interpretation?view=result');
  assert.equal(illustrationAction(signed,false)[0],'/dream-art?tab=create');
  assert.equal(illustrationAction(used,true)[0],'/subscription');
  assert.match(illustrationAction(paid,true)[2],/8 of 30/);
  paid.imageAllowance.remaining=0;
  assert.equal(illustrationAction(paid,false)[0],'/dream-art?tab=mine');
});
