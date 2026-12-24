import {scenarioByPath} from '../lib/dream-scenarios.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {load} from 'cheerio';
import {bySlug} from '../backend/dictionary.mjs';
import {reports} from '../content/dream-reports.mjs';
import {dictionaryPage,symbolPage} from '../lib/dictionary-pages.mjs';
import {themeByPath,themePage,themeSchema} from '../lib/dictionary-themes.mjs';
import {defaults,origin} from '../lib/routes.mjs';

const images=Object.fromEntries(Object.keys(reports).map(id=>[id,{src:id+'.webp',thumb:id+'-thumb.webp'}]));
const shell={html:'<main></main>'};
const screens={dictionary:shell,snake:shell,story:{images}};
test('dictionary themes are distinct, linked, illustrated and have navigable public destinations',()=>{
  const home=load(dictionaryPage(screens));
  const nav=home('#themes a').toArray().map(a=>a.attribs.href);
  assert.equal(nav.length,10);
  assert.deepEqual(nav,[...themeByPath.keys()]);
  const titles=new Set(),descriptions=new Set(),scenes=new Set(),questions=new Set();
  for(const [path,t] of themeByPath){
    const $=load(themePage(screens,t));
    assert.equal($('h1').length,1);
    assert.equal($('h1').text(),t.name);
    titles.add(t.title);
    descriptions.add(t.description);
    assert.doesNotMatch($('main').text(),/@[a-z]|undefined|null/);
    assert.equal($('.topic-grid h3').length,6);
    for(const p of $('.topic-grid p').toArray()){
      assert.ok($(p).text().split(/\s+/).length>=50,path);
      scenes.add($(p).text());
    }
    assert.equal($('main details').length,5);
    for(const a of $('main details').toArray()){
      questions.add($(a).find('summary').text());
      assert.ok($(a).find('p').text().length>=110,path);
    }
    assert.equal($('.topic-example a').attr('href'),'/dream-art/'+t.story[0]);
    assert.equal($('.topic-picks img').length,6);
    assert.ok(!t.symbols.split(' ').includes(t.hero),path+' repeats the hero among the symbol cards');
    assert.equal(new Set($('.topic-picks img').toArray().map(n=>n.attribs.src)).size,6,path);
    assert.ok($('.topic-cover').attr('alt'));
    for(const img of $('main img').toArray()){
      const src=img.attribs.src;
      assert.ok(src&&!src.includes('undefined'));
      if(src.startsWith('/dictionary-symbols/'))assert.ok(existsSync('public'+src),src);
    }
    for(const suffix of ['.webp','-480.webp'])assert.ok(existsSync('public/dictionary-symbols/hero/'+t.hero+suffix));
    for(const el of $('main a').toArray()){
      const href=el.attribs.href;
      if(href.startsWith('#'))assert.equal($(href).length,1);
      else if(href.startsWith('/dream-dictionary/'))assert.ok(bySlug.has(href.split('/')[2]),href);
      else if(href.startsWith('/dream-art/'))assert.ok(reports[href.split('/')[2]],href);
      else assert.ok(themeByPath.has(href)||scenarioByPath.has(href)||Object.hasOwn(defaults,href.split('#')[0]),href);
    }
    const [collection,trail]=JSON.parse(themeSchema(t))['@graph'];
    assert.equal(collection.url,origin+path);
    assert.equal(trail.itemListElement.at(-1).item,collection.url);
    assert.deepEqual(collection.mainEntity.itemListElement.map(i=>i.url),$('.topic-picks a').toArray().map(a=>origin+a.attribs.href));
    for(const slug of t.symbols.split(' ')){
      const symbol=load(symbolPage(screens,bySlug.get(slug)));
      assert.equal(symbol('#related a[href="'+path+'"]').length,1,slug);
    }
  }
  assert.deepEqual([titles.size,descriptions.size,scenes.size,questions.size],[10,10,60,50]);
});
test('recurring dreams retains its original three anchor destinations',()=>{
  const $=load(themePage(screens,themeByPath.get('/dream-themes/recurring-dreams')));
  for(const id of ['start-with-three-notes','give-changes-their-own-line','try-one-question-at-a-time'])assert.equal($('#'+id).length,1);
});
