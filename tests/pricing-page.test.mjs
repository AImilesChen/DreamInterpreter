import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {pricingCopy} from '../content/pricing.mjs';
import {localeCodes,localePath} from '../public/frontend/locale.js';
import {pricingPage} from '../lib/pricing-page.mjs';
import {languageAlternates} from '../lib/chinese-site.mjs';

const shell='<main class="wide"><h1></h1><p class="lead"></p><div class="tiers">'+
  '<section><a data-target="home">Start</a></section>'+
  ['monthly','annual'].map(plan=>'<section><h2>'+plan+'</h2><div class="amount"></div><p></p>'+
    '<button disabled data-target="'+plan+'"></button></section>').join('')+
  '</div><p id="plan-terms">Terms</p></main>';

test('Only the public plan comparison advertises translated alternatives',()=>{
  const alternates=languageAlternates('/subscription');
  assert.equal(Object.keys(alternates).length,localeCodes.length+1);
  for(const suffix of ['?view=monthly','?view=annual','?checkout=retry']){
    assert.equal(languageAlternates('/subscription'+suffix),undefined);
  }
  assert.equal(languageAlternates('/account'),undefined);
});

for(const locale of localeCodes)test('Pricing guide keeps checkout controls and localized reading links in '+locale,()=>{
  const $=load(pricingPage(shell,locale,'/boat.webp'));
  const copy=pricingCopy[locale];
  assert.equal($('h1').text(),copy.title);
  assert.equal($('.lead').text(),copy.lead);
  assert.equal($('#plan-terms').text(),'Terms');
  assert.equal($('.tiers section').length,3);
  assert.equal($('.tiers section.year .amount + p').length,1);
  assert.deepEqual($('button:disabled').toArray().map(el=>$(el).attr('data-target')),['monthly','annual']);
  assert.equal($('.sample p,.band:not(.questions) p').length,19);
  assert.equal($('.faq details').length,5);
  assert.equal($('.faq details[open]').length,1);
  assert.equal($('.sample img[alt][loading=lazy]').length,2);
  for(const path of ['/#interpret','/dream-dictionary','/dream-art','/dream-dictionary/railway-station#waiting-for-a-train-example']){
    assert.equal($('a[href="'+localePath(path,locale)+'"]').length,1);
  }
  assert.doesNotMatch($('main').text(),/undefined|\[object Object\]|\[.*?\]/);
  assert.equal($('[data-demo],dialog').length,0);
});
