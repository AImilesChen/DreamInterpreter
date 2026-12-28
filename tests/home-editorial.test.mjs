import assert from 'node:assert/strict';
import test from 'node:test';
import {load} from 'cheerio';
import design from '../generated/design.json' with {type:'json'};
import {localeCodes,localePath,locales} from '../public/frontend/locale.js';
import {localizedPage,chineseIndexPages,languageAlternates} from '../lib/chinese-site.mjs';
import {brand,homeSchema,aboutSchema} from '../lib/home-seo.mjs';
import {homeCopy} from '../content/home-copy.mjs';
import {aboutCopy} from '../content/about.mjs';

for(const locale of localeCodes){
  test('Home, offer, attribution and about links in '+locale,()=>{
    const home=load(localizedPage(design.screens.home.html,{locale,path:'/'}));
    const about=load(localizedPage(design.screens.privacy.html,{locale,path:'/about'}));
    const copy=homeCopy[locale];
    const path=localePath('/about',locale);
    assert.equal(home('.home-hero .subtitle').text(),copy.subtitle);
    assert.equal(home('.home-faq details[data-question]').length,5);
    assert.equal(home('.home-faq [data-question=compare] a').attr('href'),localePath('/dream-dictionary',locale));
    assert.equal(home('.home-faq [data-question=free] summary').text(),copy.free);
    assert.equal(home('.home-map img').attr('alt'),copy.mapAlt);
    assert.equal(home('footer a[href="'+path+'"]').text(),aboutCopy[locale].label);
    assert.equal(about('h1').text(),aboutCopy[locale].title);
    assert.equal(about('article h2').length,5);
    assert.equal(about('article a[href="'+localePath('/contact',locale)+'"]').length,1);
    assert.equal(about('article a[href="'+localePath('/privacy-policy',locale)+'"]').length,1);
    for(const link of about('aside a'))assert.equal(about(about(link).attr('href')).length,1);
    assert(chineseIndexPages.includes('/about'));
    assert.equal(about('.language-picker a').length,localeCodes.length);
    assert.equal(languageAlternates('/about')[locales[locale].lang],'https://dreaminterpretation.online'+path);
    const [site,page,app,author]=JSON.parse(homeSchema(locale))['@graph'];
    assert.equal(site.name,brand);
    assert.equal(app.name,brand);
    assert.equal(page.name,copy.title);
    assert.equal(page.description,copy.description);
    assert.equal(app.offers.price,0);
    assert.equal(app.offers.name,copy.offer);
    assert(!app.aggregateRating && !app.review);
    assert.equal(author['@type'],'Person');
    assert(about('article').text().includes(author.name));
    const profile=JSON.parse(aboutSchema(locale))['@graph'][1];
    assert.equal(profile.publisher['@id'],author['@id']);
    assert.equal(profile.url,'https://dreaminterpretation.online'+path);
    if(locale==='en'){
      assert.doesNotMatch(page.description+' '+app.offers.name,/with Google sign-in/i);
      assert.match(home('[data-question=free] p').text(),/without signing in/);
      assert.match(home('.reading-method h2').text(),/AI dream interpreter/i);
    }
  });
}
