import {preview} from '../lib/dictionary-previews.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {bySlug,entries} from '../backend/dictionary.mjs';
import {localizedPage,chineseMetadata} from '../lib/chinese-site.mjs';
import {catalogSites} from '../lib/locale-sites.mjs';
import {symbolPage,symbolDescription,symbolSchema} from '../lib/dictionary-pages.mjs';
import {localePath,locales} from '../public/frontend/locale.js';

function page(locale,slug){
  const entry=bySlug.get(slug);
  const path='/dream-dictionary/'+slug;
  return load(localizedPage(symbolPage(design.screens,entry),{entry,path,locale}));
}

test('Special entries retain the six focused readings, native anchors and secondary scenarios',()=>{
  for(const slug of ['exam','teeth','former-partner']){
    const en=page('en',slug);
    for(const locale of Object.keys(locales)){
      const $=page(locale,slug);
      const key=locale+'/'+slug;
      const focus=$('.scenario-focus');
      assert.equal(focus.find('h2#dream-scenario').length,1,key);
      assert.equal(focus.find('.topic-grid>div').length,6,key);
      assert.equal(focus.find('.scenario-jumps a').length,6,key);
      assert.equal($('.scenario-more .flight-scenes h3').length,6,key);
      assert.notEqual(focus.children('p').first().text(),$('.reading-overview p').first().text(),key);
      if(slug!=='teeth')assert.equal(focus.find('.scene-example p').length,2,key);
      if(locale!=='en'){
        assert.notEqual(focus.find('h2').first().text(),en('.scenario-focus h2').first().text(),key);
        assert.doesNotMatch(focus.text(),/\b(the|you|your|dream|Imagine)\b/i,key);
        assert.doesNotMatch($('.scenario-more summary').text(),/\bchips\b|チップ|pérdida de la vista/i,key);
      }
      for(const a of $('main a[href^="#"]').toArray())assert.equal($($(a).attr('href')).length,1,key);
      for(const el of $('main [aria-labelledby]').toArray())assert.equal($('#'+$(el).attr('aria-labelledby')).length,1,key);
    }
  }
});

test('Navigation, contextual links and comparison labels are present in every locale',()=>{
  for(const locale of Object.keys(locales)){
    for(const slug of ['spaceship','garage','snake']){
      const $=page(locale,slug);
      const key=locale+'/'+slug;
      assert.equal($('.reading-jumps a').length,6,key);
      assert.ok($('.scene-question a').length,key);
      for(const a of $('.scene-question a').toArray()){
        assert.ok($(a).attr('href').startsWith(localePath('/dream-dictionary/',locale)),key);
        assert.ok(bySlug.has($(a).attr('href').split('/').pop()),key);
      }
      assert.ok($('#details tbody tr').length>=2,key);
      for(const td of $('#details td').toArray())assert.ok($(td).attr('data-label'),key);
      if(locale==='de'&&slug==='garage')assert.doesNotMatch($('main').text(),/Badezimmer/);
    }
  }
});

test('All term graphs and snippets identify the localized canonical entry',()=>{
  for(const [locale,{lang}] of Object.entries(locales)){
    const descriptions=new Set();
    for(const entry of entries){
      const path='/dream-dictionary/'+entry.slug;
      const description=locale==='en'?symbolDescription(entry):locale==='zh'?chineseMetadata(path).description:
        catalogSites[locale].metadata(path,{entry}).description;
      assert.ok(description.trim() && !descriptions.has(description),locale+path);
      descriptions.add(description);
      const [term,crumbs]=JSON.parse(symbolSchema(entry,locale,description))['@graph'];
      assert.equal(term.inLanguage,lang);
      assert.equal(term.description,description);
      assert.equal(term.url,'https://dreaminterpretation.online'+localePath(path,locale));
      assert.equal(crumbs.itemListElement[1].item,term.url);
      assert.equal(crumbs.itemListElement[0].item,term.inDefinedTermSet.url);
    }
  }
});

test('Editorial search snippets never turn lookup cards into title-only questions',()=>{
  for(const locale of Object.keys(catalogSites)){
    for(const slug of ['adoption','garage','exam','teeth','former-partner']){
      const entry=bySlug.get(slug);
      const {title}=catalogSites[locale].metadata('/dream-dictionary/'+slug,{entry});
      const {summary}=preview(entry,locale);
      assert.notEqual(summary,title);
      assert.ok(summary.length>12);
    }
  }
});
