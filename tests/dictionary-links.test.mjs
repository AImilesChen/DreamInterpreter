import {existsSync,readFileSync} from 'node:fs';
import {previewCatalog} from '../lib/dictionary-previews.mjs';
import {cardBody,resultCount} from '../public/frontend/dictionary-results.js';
import {scenarioByPath} from '../lib/dream-scenarios.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {localizedPage,chineseMetadata} from '../lib/chinese-site.mjs';
import {catalogSites} from '../lib/locale-sites.mjs';
import {guides} from '../lib/dictionary-guide.mjs';
import {dictionaryMetadata} from '../lib/dictionary-pages.mjs';
import {localeCodes,localePath} from '../public/frontend/locale.js';
import {railwayExamplePath,railwayStationPath,railwayExampleId} from '../content/railway-station-example.mjs';
import {entries,bySlug,browse} from '../backend/dictionary.mjs';
import {articles} from '../content/dictionary-articles.mjs';
import prompts from '../content/dictionary-prompts.json' with {type:'json'};
import {dictionaryPage,symbolPage} from '../lib/dictionary-pages.mjs';
import {defaults} from '../lib/routes.mjs';
import {themeByPath} from '../lib/dictionary-themes.mjs';

const screens={snake:{html:'<main></main>'},dictionary:{html:'<main></main>'},story:{images:{}}};
const base='/dream-dictionary/';
const targets=anchors=>anchors.toArray().map(a=>a.attribs.href.split('#')[0].slice(base.length));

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
  // Direct links from the landing page are one click away. Count only
  // ordinary article links, without relying on search or filtered listings.
  let frontier=[...reachable];
  for(let depth=2;depth<=4;depth++){
    const next=[];
    for(const source of frontier)for(const target of graph.get(source)){
      if(reachable.has(target))continue;
      reachable.add(target);
      next.push(target);
    }
    frontier=next;
  }
  assert.deepEqual([...incoming.keys()].filter(slug=>!reachable.has(slug)),[],'More than four clicks from the dictionary');
});

test('Each dictionary landing page has a localized search, directory and complete guide without client JS',()=>{
  const path='/dream-dictionary';
  assert.deepEqual(Object.keys(guides).sort(),[...localeCodes].sort());
  for(const locale of localeCodes){
    const g=guides[locale],local=url=>localePath(url,locale);
    const $=load(localizedPage(dictionaryPage(design.screens),{path,locale}));
    const meta=locale==='en'?dictionaryMetadata:locale==='zh'?chineseMetadata(path):catalogSites[locale].metadata(path);
    for(const key of ['title','description'])assert.equal(meta[key],g[key].replace('{count}',entries.length));
    assert.ok(meta.title.includes(String(entries.length)));
    assert.equal($('main h1').length,1);
    assert.equal($('#lookup #symbol[type="search"]').attr('placeholder'),g.placeholder);
    assert.equal($('.dictionary-browse [data-cat]').length,10);
    assert.equal($('.dictionary-card').length,6);
    assert.equal($('.topic-tiles a').length,10);
    assert.equal($('.dictionary-scenes a').length,10);
    assert.equal($('.dict-meanings h3 a').length,5);
    assert.equal($('.dict-method li').length,5);
    assert.equal($('.dict-faq details summary + p').length,8);
    assert.equal($('.dictionary-cta a').attr('href'),local('/#interpret'));
    assert.deepEqual(Object.keys(g).sort(),Object.keys(guides.en).sort());
    const text=$('main').text().replace(/\s+/g,' ');
    for(const [key,value] of Object.entries(g)){
      if(['title','description','placeholder'].includes(key))continue;
      for(const item of [value].flat())assert.ok(item.trim()&&text.includes(item.replace('{count}',entries.length).replace(/[\[\]]/g,'')),locale+' '+key);
      if(locale!=='en' && typeof value==='string' && guides.en[key].length>24)
        assert.ok(!text.includes(guides.en[key].replace(/[\[\]]/g,'')),locale+' leaked '+key);
    }
    const links=$('.dict-groups a').toArray();
    assert.equal(new Set(links.map(e=>e.attribs.href)).size,40);
    for(const link of links){
      const id=link.attribs.href.split('/').at(-1);
      assert.ok(bySlug.has(id) && !bySlug.get(id).noindex && $(link).text().trim());
      assert.equal(link.attribs.href,local(base+id));
    }
    for(const link of $('main a[href^="#"]').toArray())assert.equal($(link.attribs.href).length,1);
    assert.equal($('.dict-case a').attr('href'),local(railwayExamplePath));
    const entry=bySlug.get('railway-station');
    const station=load(localizedPage(symbolPage(design.screens,entry),{path:railwayStationPath,locale,entry}));
    assert.equal(station('#'+railwayExampleId+' section').length,4);
    const selection=browse({category:'Animals'},locale);
    const filtered=load(localizedPage(dictionaryPage(design.screens,selection),{path,locale,selection}));
    assert.ok(filtered('#matches .result-grid a').length);
    assert.equal(filtered('.dictionary-help,.dictionary-featured,#common-symbols').length,0);
  }
});

test('Directory results use translated, illustrated cards with the same summaries as live lookup',()=>{
  const path='/dream-dictionary',previewCatalogEnglish=previewCatalog('en');
  for(const locale of localeCodes){
    const localized=previewCatalog(locale);
    const saved=JSON.parse(readFileSync('public/ui/dict/'+locale+'.json','utf8'));
    assert.deepEqual(saved,localized);
    for(const {slug} of entries){
      const {image,name,category,summary}=saved[slug];
      assert.ok(image && name && category && summary && existsSync('public'+image),locale+' '+slug);
      if(locale!=='en')assert.notEqual(summary,previewCatalogEnglish[slug].summary,locale+' '+slug);
    }
    for(const filter of [{letter:locale==='ja'?'K':'D'},{category:'Animals'},{category:'Animals',page:'2'},{category:'Animals',group:'Wild animals'}]){
      const selection=browse(filter,locale);
      const $=load(localizedPage(dictionaryPage(design.screens,selection),{path,locale,selection,query:filter}));
      assert.equal($('#browse-symbols ~ #matches').length,1);
      assert.equal($('#matches .result-count').text(),resultCount(locale,selection.total));
      assert.equal($('#matches .result-card').length,Math.min(24,selection.total-(selection.page-1)*24));
      assert.equal($('#matches .result-heading .clear-symbol').attr('href'),localePath(path,locale));
      assert.equal($('#matches .symbol-pages').length,selection.total>24?1:0);
      assert.equal($('#browse-symbols a[aria-current]').length,1);
      $('#matches .result-card').each((i,item)=>{
        const {slug}=selection.items[i],card=saved[slug];
        assert.equal($(item).attr('href'),localePath(path+'/'+slug,locale));
        assert.equal($(item).find('strong').text(),card.name);
        assert.equal($(item).find('small').text(),card.category);
        assert.equal($(item).find('.result-summary').text(),card.summary);
        assert.equal($(item).find('img').attr('src'),card.image);
      });
    }
  }
  assert.equal(browse({letter:'G'}).pages,1);
  assert.equal(browse({letter:'S'}).pages,3);
  const unsafe=cardBody({image:'/x',category:'a',name:'<b>test</b>',summary:'<img src=x onerror=alert(1)>'});
  assert.equal(load(unsafe)('img').length,1);
});
