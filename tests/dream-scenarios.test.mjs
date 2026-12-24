import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {load} from 'cheerio';
import {scenarios} from '../content/dream-scenarios.mjs';
import {reports} from '../content/dream-reports.mjs';
import {bySlug} from '../backend/dictionary.mjs';
import {scenarioByPath,scenarioPage,scenarioSchema,symbolFocus} from '../lib/dream-scenarios.mjs';
import {themeByPath,themePage} from '../lib/dictionary-themes.mjs';
import {dictionaryPage,symbolPage,symbolDescription} from '../lib/dictionary-pages.mjs';
import {origin} from '../lib/routes.mjs';

const shell={html:'<main></main>'};
const images=Object.fromEntries(Object.keys(reports).map(id=>[id,{src:id+'.webp',thumb:id+'-small.webp'}]));
const screens={snake:shell,dictionary:shell,story:{images}};
const article=slug=>load(symbolPage(screens,bySlug.get(slug)));

test('ten scenario intents have unique destinations, complete readings and return paths',()=>{
  const hub=load(dictionaryPage(screens));
  const links=hub('#dream-scenarios a').toArray().map(el=>el.attribs.href);
  assert.equal(hub('#dream-scenarios > div > a').length,6);
  assert.deepEqual(links,scenarios.map(s=>s.path));
  assert.equal(new Set(links).size,10);
  assert.equal(scenarioByPath.size,7);
  assert.equal(symbolFocus.size,3);
  const readings=new Set();
  for(const s of scenarios){
    const themePath='/dream-themes/'+s.theme;
    const theme=load(themePage(screens,themeByPath.get(themePath)));
    assert.ok(theme('main a[href="'+s.path+'"]').length,s.path);
    const $=s.symbol?article(s.slug):load(scenarioPage(screens,s));
    assert.equal($('h1').length,1);
    assert.doesNotMatch($('main').text(),/undefined|null|\$\{/);
    assert.equal($('.topic-grid h3').length,6);
    assert.equal($('.scenario-jumps a').length,6);
    for(const a of $('.scenario-jumps a').toArray()){
      const part=$(a.attribs.href);
      assert.equal(part.length,1);
      const text=part.find('p').text();
      assert.ok(text.split(/\s+/).length>=50,s.slug+' '+a.attribs.href);
      readings.add(text);
    }
    assert.ok($('#questions details').length>=4);
    assert.equal($('img[fetchpriority=high]').length,1);
    assert.ok($('img[fetchpriority=high]').attr('alt'));
    assert.equal($('.scene-example,.topic-example,#dreams').length,1);
    if(s.symbol){
      assert.equal(symbolDescription(bySlug.get(s.slug)),s.description);
      assert.equal($('.scenario-more .flight-scenes h3').length,6);
      continue;
    }
    assert.equal($('.scene-compare tbody tr').length,3);
    assert.equal($('.dictionary-cta a[href="/#interpret"]').length,1);
    assert.equal($('#related a[href="'+themePath+'"]').length,1);
    if(s.compare){
      const path='/dream-scenarios/'+s.compare[0];
      assert.equal(scenarioByPath.get(path)?.compare?.[0],s.slug);
      assert.equal($('#related a[href="'+path+'"]').length,1);
    }
    for(const slug of s.terms){
      assert.equal($('#related a[href="/dream-dictionary/'+slug+'"]').length,1);
      assert.equal(article(slug)('#related a[href="'+s.path+'"]').length,1,s.slug+' from '+slug);
    }
    const src=$('.topic-cover').attr('src');
    for(const name of [src,src.replace('.webp','-480.webp')])assert.ok(existsSync('public'+name),name);
    const [page,trail]=JSON.parse(scenarioSchema(s))['@graph'];
    assert.equal(page.image,origin+src);
    assert.equal(page.url,origin+s.path);
    assert.equal(trail.itemListElement.at(-1).item,page.url);
    if(s.story)assert.equal($('.topic-example a').attr('href'),'/dream-art/'+s.story[0]);
  }
  assert.equal(readings.size,60);
});

test('the six original chase and fall section bookmarks remain addressable',()=>{
  for(const [slug,ids] of Object.entries({
    'being-chased':['who-or-what-was-behind-you-','where-did-you-try-to-go-','what-ended-the-chase-'],
    falling:['slipping-or-losing-your-grip','stepping-or-jumping-on-purpose','landing-or-waking-up-mid-fall']
  })){
    const $=load(scenarioPage(screens,scenarioByPath.get('/dream-scenarios/'+slug)));
    for(const id of ids)assert.equal($('#'+id).length,1,id);
  }
});
