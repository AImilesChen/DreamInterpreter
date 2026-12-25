import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {bySlug} from '../backend/dictionary.mjs';
import {reports} from '../content/dream-reports.mjs';
import {collection,featured,themes} from '../scripts/art-collection.mjs';
import {artSchema,storyRoute,findStory} from '../lib/art-story.mjs';
import {artPage} from '../scripts/art-page.mjs';
import {illustrationAction} from '../public/frontend/art-collection.js';

test('Editorial dream illustrations have complete theme, reading and dictionary data',()=>{
  assert.equal(collection.length,43);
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

test('Every story ships its own square WebP and full title',async()=>{
  const artwork=new Set();
  for(const [id,report] of Object.entries(reports)){
    const bytes=await readFile(new URL('../content/artwork/'+id+'.webp',import.meta.url));
    const {format,width,height}=await sharp(bytes).metadata();
    assert.deepEqual([format,width,height],['webp',410,410],id);
    assert.ok(report.title.trim().includes(' '),id);
    artwork.add(bytes.toString('base64'));
  }
  assert.equal(artwork.size,Object.keys(reports).length);
});

test('Official examples are separate from community, private and billing actions',()=>{
  for(const work of collection){
    work.src='/ui/assets/collection/'+work.id+'.webp';
    work.thumb='/ui/assets/collection/'+work.id+'-small.webp';
  }
  const $=load(artPage());
  assert.equal($('.studio-collection .print-open img[loading=lazy]').length,collection.length);
  assert.equal($('.studio-viewer,.print-text').length,0);
  for (const item of collection){
    assert.equal($('.print[data-art-id="'+item.id+'"] a').attr('href'),'/dream-art/'+item.id);
  }
  assert.equal($('#gallery-body .print,.studio-collection .art-tile').length,0);
  assert.equal($('.studio-collection a[href^="/dreams/"],.studio-collection a[href^="/api/"]').length,0);
  assert.equal($('.studio-credit,.studio-private').length,0);
  assert.equal($('.studio-themes button').length,8);
  assert.equal($('.feature-open').attr('href'),'/dream-art/'+featured[0]);
  assert.ok($('.studio-welcome [data-illustrate][href="/#interpret"]').length);
});

test('Gallery links resolve and illustrations have distinct captions and descriptions',()=>{
  const $=load(artPage());
  assert.equal($('h1').text(),'AI Dream Art Generator');
  assert.equal($('.studio-symbols div a').length,8);
  for(const link of $('.studio-symbols div a').toArray()){
    const slug=$(link).attr('href').split('/').pop();
    assert.ok(bySlug.has(slug),slug);
  }
  assert.equal($('.studio-faq details').length,8);
  assert.equal($('.print-caption small').length,collection.length);
  assert.equal($('.print img[alt=""]').length,0);
  assert.equal($('.feature-open img').attr('alt'),reports[featured[0]].alt);
  assert.equal($('.studio-line a[hidden],#gallery-body[hidden]').length,2);
});

test('Only curated stories supply indexable metadata and public schema',()=>{
  const ids=Object.keys(reports);
  assert.equal(ids.length,collection.length+2);
  const images=Object.fromEntries(ids.map(id=>[id,{src:'/ui/'+id+'.webp'}]));
  const parse=(...args)=>JSON.parse(artSchema(...args))['@graph'];
  const [page]=parse({path:'/dream-art'},null,images);
  assert.equal(page['@type'],'CollectionPage');
  assert.equal(page.mainEntity.itemListElement.length,collection.length);
  for(const key of ['alt','description'])assert.equal(new Set(ids.map(id=>reports[id][key])).size,ids.length);
  for(const id of ids){
    const story=findStory(id,images),route=storyRoute('/dream-art/'+id,story);
    assert.equal(route.seo,'index');
    assert.ok(route.title.includes(story.topic) && route.title.includes(story.title));
    assert.ok(route.description.length>70 && story.alt.length>30);
    const [article,trail]=parse(route,story,images);
    assert.equal(article['@type'],'Article');
    assert.ok(article.image.contentUrl.endsWith(images[id].src));
    assert.equal(trail.itemListElement[1].item,article.url);
  }
  assert.equal(findStory('private',{private:{src:'/private.webp'}}),undefined);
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
  assert.deepEqual(illustrationAction(paid,true),['/dream-interpretation?view=result','Open my reading']);
  paid.imageAllowance.remaining=0;
  assert.equal(illustrationAction(paid,false)[0],'/dream-art?tab=mine');
});
