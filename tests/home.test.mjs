import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {prepareHome} from '../scripts/home.mjs';
import {preparePublicScreen} from '../scripts/public-screens.mjs';
import {bySlug} from '../backend/dictionary.mjs';

function home(enabled=true){
  const $=load(readFileSync(new URL('../docs/design/screens/home.html',import.meta.url),'utf8'));
  $('a[href*=".html"]').each((_,el)=>$(el).attr('data-target',$(el).attr('href').split('.')[0]));
  const routes={home:{path:'/'},result:{url:'/dream-interpretation?view=result'}};
  preparePublicScreen($,'home',routes,{
    DREAM_AI_ENABLED:'1',DREAM_GOOGLE_ENABLED:'1',DREAM_ART_ENABLED:'1',DREAM_CHECKOUT_ENABLED:enabled?'1':'0'
  });
  prepareHome($,routes,{map:enabled,checkout:enabled});
  return $;
}

test('Home explains the free preview before the form and keeps affirmative consent',()=>{
  const $=home();
  assert.equal($('#interpret').prev().find('.notice').length,1);
  assert.match($('.notice').text(),/Google sign-in/);
  assert.match($('.dream-privacy').text(),/unless you share/);
  assert.equal($('#deepseek-consent[required]:not([checked])').length,1);
  assert.match($('.ai-consent').text(),/18\+.*DeepSeek in China/);
  assert.equal($('#interpret [type=submit]').text(),'Preview my reading');
  assert.equal($('.home-sample a').attr('href'),'/dream-interpretation?view=result&example=train');
});

test('Public lookup is separate from interpretation and leads to published articles',()=>{
  const $=home();
  assert.equal($('#interpret #symbol, #lookup #dream, #lookup input[name]').length,0);
  assert.equal($('#lookup #symbol').length,1);
  assert.equal($('#matches .symbol-links a').length,12);
  for(const a of $('.symbol-links a')) assert.ok(bySlug.has($(a).attr('href').split('/').at(-1)));
  assert.equal($('.home-content > section img.home-painting[loading=lazy]').length,3);
  assert.equal($('.home-map a[href="/dream-map"]').length,1);
  assert.equal($('.home-content details a[href="/subscription"]').length,1);
  const limited=home(false);
  assert.equal(limited('.home-map,.home-content a[href="/subscription"]').length,0);
});
