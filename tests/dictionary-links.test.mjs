import {scenarioByPath} from '../lib/dream-scenarios.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {load} from 'cheerio';
import {entries,bySlug} from '../backend/dictionary.mjs';
import {articles} from '../content/dictionary-articles.mjs';
import prompts from '../content/dictionary-prompts.json' with {type:'json'};
import {dictionaryPage,symbolPage} from '../lib/dictionary-pages.mjs';
import {defaults} from '../lib/routes.mjs';
import {themeByPath} from '../lib/dictionary-themes.mjs';

const screens={snake:{html:'<main></main>'},dictionary:{html:'<main></main>'},story:{images:{}}};
const base='/dream-dictionary/';
const targets=anchors=>anchors.toArray().map(a=>a.attribs.href.slice(base.length));

test('dictionary cross-links are unique, contextual and reachable without using filters',()=>{
  const incoming=new Map(entries.map(e=>[e.slug,new Set()]));
  const graph=new Map();
  const questions=new Set();
  assert.deepEqual(Object.keys(prompts).sort(),[...incoming.keys()].sort());
  for(const entry of entries){
    const {slug}=entry;
    const $=load(symbolPage(screens,entry));
    const question=$('#scenes .scene-question');
    assert.equal(question.length,1,slug);
    assert.equal(question.find('a').length,3,slug);
    assert.doesNotMatch(question.text(),/@|undefined|\s[,.?]/,slug);
    assert.ok(!questions.has(question.text()),slug);
    questions.add(question.text());
    const more=$('#related a[href^="/dream-dictionary/"]');
    assert.ok(more.length>=4 && more.length<=6,slug);
    const links=$('article a[href^="/dream-dictionary/"]');
    const outgoing=targets(links);
    assert.equal(new Set(outgoing).size,outgoing.length,slug);
    for(const target of outgoing){
      assert.ok(bySlug.has(target) && target!==slug,slug+' to '+target);
      incoming.get(target).add(slug);
    }
    for(const a of question.find('a').toArray()){
      const target=bySlug.get(a.attribs.href.slice(base.length));
      assert.equal($(a).text(),target.slug==='knife'?'knife':target.title.toLowerCase(),slug);
    }
    for(const old of articles.get(slug).related??entry.related)assert.ok(outgoing.includes(old),slug+' lost '+old);
    for(const a of $('#related a').toArray()){
      const href=a.attribs.href;
      assert.ok(href.startsWith(base)||Object.hasOwn(defaults,href)||themeByPath.has(href)||scenarioByPath.has(href),href);
    }
    graph.set(slug,outgoing);
  }
  for(const [slug,sources] of incoming)assert.ok(sources.size>=2,slug+' needs more incoming links');
  const home=load(dictionaryPage(screens));
  const reachable=new Set(targets(home('main a[href^="/dream-dictionary/"]')));
  // A Set iterator also visits newly added items, following the graph to closure.
  for(const source of reachable)for(const target of graph.get(source))reachable.add(target);
  assert.deepEqual([...reachable].sort(),[...incoming.keys()].sort());
});
