import {test} from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {symbolPage} from '../lib/dictionary-pages.mjs';
import {bySlug} from '../backend/dictionary.mjs';

import {collection} from '../scripts/art-collection.mjs';
import {findStory,storyPage} from '../lib/art-story.mjs';

const ids=[...collection.map(work=>work.id),'stranded','orbit-town'];
const images=Object.fromEntries(ids.map(id=>[id,{src:id+'.webp',thumb:id+'-small.webp',height:1100,symbol:collection.find(item=>item.id===id)?.symbol||'spaceship'}]));
const screens={snake:{html:'<main></main>'},story:{images}};

test('Spaceship keeps its lookup content and links three covers to three separate pages',()=>{
  const entry=bySlug.get('spaceship');
  const $=load(symbolPage(screens,entry));
  assert.equal($('h1').text(),entry.seo.title);
  for(const text of [entry.meaning,...entry.scenes,entry.question])assert.ok($('article').text().includes(text));
  for(const symbol of entry.related)assert.equal($('#related a[href="/dream-dictionary/'+symbol+'"]').length,1);
  assert.equal($('.flight-case,.dream-text,.dream-reading').length,0);
  assert.equal($('.flight-art').attr('href'),'/dream-art/spaceship');
  const cards=$('.flight-cards a').toArray();
  assert.equal(cards.length,3);
  assert.equal(new Set(cards.map(a=>$(a).attr('href'))).size,3);
  for(const card of cards){
    const dream=findStory($(card).attr('href').split('/').pop(),images);
    assert.equal($(card).find('img').attr('src'),dream.image.thumb);
    assert.ok($(card).text().includes(dream.title));
    assert.equal(dream.image.symbol,'spaceship');
  }
  assert.equal($('a[href="/?symbol=spaceship#interpret"]').length,2);
  for(const anchor of $('a[href^="#"]').toArray())assert.equal($($(anchor).attr('href')).length,1);
});

test('Every artwork has one self-contained story and one reading',()=>{
  const bodies=new Set(), readings=new Set(), actions=new Set();
  for(const id of ids){
    const item=findStory(id,images);
    const $=load(storyPage('<main></main>',item));
    assert.equal($('h1').text(),item.title);
    assert.equal($('article').length,1);
    assert.equal($('.dream-reading h2').text(),'Dream interpretation');
    assert.equal($('.dream-picture img').attr('src'),id+'.webp');
    assert.equal($('.dream-text').length,1);
    assert.equal($('.dream-reading').length,1);
    assert.ok($('.dream-text p').length>=2 && $('.dream-reading p').length>=2,id);
    assert.doesNotMatch($('main').text(),/Our interpretation|DreamViews|submitted by|Example/i);
    assert.equal($('dialog,details,aside,.studio-nav').length,0);
    assert.match($('.dream-credit').text(),/Anonymized dream account/);
    assert.doesNotMatch($('article').text(),/\$\{|undefined|reddit\.com/i);
    const reading=$('.dream-reading');
    assert.ok(reading.find('h2 + p').text().length>40,id);
    assert.ok(reading.find('h3 + p').length>=4,id);
    assert.ok(reading.text().split(/\s+/).length>=360,id);
    assert.match(reading.text(),/\?/,id);
    readings.add(reading.text());
    actions.add(reading.find('.dream-reflect p').text());
    bodies.add($('.dream-text').text());
  }
  for(const set of [bodies,readings,actions])assert.equal(set.size,ids.length);
  for(const key of ['constructor','__proto__','not-a-case','../spaceship'])assert.equal(findStory(key,images),undefined);
});

test('The Spaceship sample does not appear in the separate Alien reading',()=>{
  const $=load(symbolPage(screens,bySlug.get('alien')));
  assert.equal($('h1').text(),'Alien Dream Meaning');
  assert.equal($('.flight-cover img').attr('src'),'/dictionary-symbols/hero/alien.webp');
  assert.equal($('.flight-scenes h3').length,6);
  assert.equal($('.flight-art,.flight-cards').length,0);
  assert.equal($('#related a[href="/dream-dictionary/spaceship"]').length,1);
});
