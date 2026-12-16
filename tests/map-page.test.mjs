import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {mapPage} from '../scripts/map-page.mjs';
import {collection,themes} from '../scripts/art-collection.mjs';
import {reports} from '../content/dream-reports.mjs';
import {bySlug} from '../backend/dictionary.mjs';
import {defaults} from '../lib/routes.mjs';

// The asset pipeline sets src at build time. No model or network requests.
for(const item of collection)item.src='/ui/assets/collection/'+item.id+'.webp';
const $=load(mapPage(readFileSync(new URL('../scripts/dream-map.html',import.meta.url),'utf8')));

test('The globe starts without invented counts or editorial map markers',()=>{
  assert.equal($('h1').text(),'Dream Map');
  assert.equal($('.dm-stats[hidden],.dm-tabs[hidden],.dm-key[hidden]').length,3);
  assert.equal($('#dm-marks').children().length,0);
  assert.equal($('.dm-panel a[href^="/dream-art/"]').length,0);
  assert.equal($('.dm-stories a').length,6);
  const ids=$('.dm-stories a').toArray().map(a=>$(a).attr('href').split('/').at(-1));
  assert.equal(new Set(ids).size,6);
  assert.equal($('.dm-stories img[alt][loading="lazy"]').length,6);
  for(const id of ids)assert.ok(reports[id].reading.length);
});

test('Map includes readable sections, complete answers and working internal destinations without JS',()=>{
  assert.equal($('.dm-themes a').length,6);
  assert.equal($('.dm-feature h3').length,4);
  assert.equal($('.dm-steps li').length,3);
  assert.equal($('.dm-faq details summary + p').length,8);
  assert.equal($('.dm-cta a[href="/#interpret"]').length,1);
  for(const a of $('a').toArray()){
    const href=$(a).attr('href');
    if(href.startsWith('#'))assert.equal($(href).length,1,href);
    else if(href.startsWith('/dream-art#theme-')){
      const theme=href.split('#theme-')[1];
      assert.ok(themes.some(t=>t.toLowerCase()===theme),href);
      assert.ok(collection.some(c=>c.tags.some(t=>t.toLowerCase()===theme)),href);
    }else if(href.startsWith('/dream-art/'))assert.ok(reports[href.slice(11)],href);
    else if(href.startsWith('/dream-dictionary/'))assert.ok(bySlug.has(href.split('/').at(-1)),href);
    else if(href.startsWith('/')&&href!=='/dream-art')assert.ok(defaults[href.split('#')[0]],href);
  }
});
